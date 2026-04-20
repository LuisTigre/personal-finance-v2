import json
import os
import re
import time
import unicodedata
from pathlib import Path

from ollama import Client

from db import list_categories, list_subcategories

MODEL_NAME = "gemini-3-flash-preview"

EXTRACTION_PROMPT = """You are a precise receipt data extractor.

This is a Polish supermarket receipt image.

Instructions:
- Read EVERY line of the receipt carefully
- Extract EVERY product listed - do not skip any
- For each product read the exact quantity, unit price and total from the receipt
- The quantity column is labeled \"Ilosc\", unit price is \"Cena\", total is \"Wartosc\"
- Some products have a discount line \"Rabat\" below them - subtract it and store as final_total
- The grand total is labeled \"Suma PLN\" - read it exactly
- Translate each product name to English in product_en
- Do NOT invent or hallucinate products - only extract what is visibly printed
- CRITICAL: Find the transaction date and time at the bottom/top of receipt (format is usually DD MM YYYY HH:MM)
- IMPORTANT: Use the FULL 4-digit YEAR (e.g., 2026, NOT 26)
- Convert the timestamp to ISO format YYYY-MM-DDTHH:mm:ss

Return ONLY this JSON structure, no explanation, no markdown:
{
  \"retailer\": \"store name from receipt\",
  \"date\": \"YYYY-MM-DDTHH:mm:ss\",
  \"total_paid\": 0.00,
  \"items\": [
    {
      \"product_pl\": \"exact Polish name from receipt\",
      \"product_en\": \"English translation\",
      \"quantity\": 1.0,
      \"unit_price\": 0.00,
      \"total\": 0.00,
      \"discount\": 0.00,
      \"final_total\": 0.00
    }
  ]
}"""

DEFAULT_FALLBACK_CATEGORY = "Other"
DEFAULT_FALLBACK_SUBCATEGORY = "General"


def get_ollama_client() -> Client:
    api_key = os.environ.get("OLLAMA_API_KEY", "")
    return Client(
        host="https://ollama.com",
        headers={"Authorization": f"Bearer {api_key}"},
    )


def extract_receipt_from_image(image_path: Path, retries: int = 3):
    client = get_ollama_client()

    for attempt in range(retries):
        try:
            print(f"   [ATTEMPT {attempt + 1}/{retries}]", end=" ", flush=True)

            response = client.chat(
                model=MODEL_NAME,
                messages=[
                    {
                        "role": "user",
                        "content": EXTRACTION_PROMPT,
                        "images": [str(image_path)],
                    }
                ],
            )

            content = response.message.content.strip()

            if "```" in content:
                start = content.find("{")
                end = content.rfind("}") + 1
                content = content[start:end]

            result = json.loads(content)
            items = result.get("items", [])
            total = result.get("total_paid", 0)

            if not items:
                print("EMPTY - no items extracted, retrying...")
                time.sleep(2)
                continue

            if total <= 0:
                print("WARN - total_paid is 0, retrying...")
                time.sleep(2)
                continue

            print(f"OK - {len(items)} items, {total} PLN")
            return result

        except json.JSONDecodeError as error:
            print(f"JSON ERROR: {error}")
            time.sleep(2)
        except Exception as error:
            print(f"ERROR: {error}")
            time.sleep(2)

    return None


def _get_available_categories():
    rows = list_categories()
    names = [row["name"] for row in rows]
    return names or [DEFAULT_FALLBACK_CATEGORY]


def _get_available_taxonomy():
    categories = list_categories()
    result = []
    for cat in categories:
        subcats = list_subcategories(cat["name"])
        result.append({"name": cat["name"], "subcategories": [s["name"] for s in subcats]})
    return result or [{"name": DEFAULT_FALLBACK_CATEGORY, "subcategories": [DEFAULT_FALLBACK_SUBCATEGORY]}]


def _normalize_taxonomy(taxonomy):
    normalized = []
    if not taxonomy:
        return normalized

    for category in taxonomy:
        if not isinstance(category, dict):
            continue
        category_name = (category.get("name") or "").strip()
        if not category_name:
            continue

        subcategories = []
        for subcategory in category.get("subcategories") or []:
            if isinstance(subcategory, dict):
                sub_name = (subcategory.get("name") or "").strip()
            else:
                sub_name = (str(subcategory) if subcategory is not None else "").strip()
            if sub_name:
                subcategories.append(sub_name)

        normalized.append({"name": category_name, "subcategories": subcategories})

    return normalized


def _normalize_label(value: str):
    if value is None:
        return None

    normalized = unicodedata.normalize("NFKD", value)
    normalized = "".join(
        character for character in normalized if not unicodedata.combining(character)
    )
    normalized = normalized.replace("&", " and ")
    normalized = "".join(
        character if character.isalnum() or character.isspace() else " "
        for character in normalized
    )
    normalized = re.sub(r"\s+", " ", normalized).strip().lower()
    return normalized or None


def _fallback_category(categories):
    return DEFAULT_FALLBACK_CATEGORY if DEFAULT_FALLBACK_CATEGORY in categories else categories[0]


def _fallback_subcategory(subcategories):
    if not subcategories:
        return None
    if DEFAULT_FALLBACK_SUBCATEGORY in subcategories:
        return DEFAULT_FALLBACK_SUBCATEGORY
    return subcategories[0]


def get_category_and_subcategory(product_name: str, product_en: str, taxonomy=None):
    name = product_en if product_en else product_name
    normalized_taxonomy = _normalize_taxonomy(taxonomy) or _get_available_taxonomy()
    valid_categories = [entry["name"] for entry in normalized_taxonomy]
    fallback_category = _fallback_category(valid_categories)
    categories_by_normalized_name = {
        _normalize_label(entry["name"]): entry["name"]
        for entry in normalized_taxonomy
        if _normalize_label(entry["name"])
    }

    taxonomy_lines = []
    for entry in normalized_taxonomy:
        subcategories = entry["subcategories"]
        if subcategories:
            rendered_subcategories = ", ".join(subcategories)
            taxonomy_lines.append(f"- {entry['name']}: {rendered_subcategories}")
        else:
            taxonomy_lines.append(f"- {entry['name']}: (no subcategories)")

    prompt = (
        f"You are a supermarket product categorizer.\\n\\n"
        f"Product: '{name}'\\n\\n"
        f"Choose exactly one category and one subcategory from the taxonomy below.\\n"
        f"If a chosen category has no subcategories, return subcategory as empty.\\n"
        f"Taxonomy:\\n"
        f"{chr(10).join(taxonomy_lines)}\\n\\n"
        f"Reply ONLY in this format:\\n"
        f"category: <category>\\n"
        f"subcategory: <subcategory or empty>"
    )

    try:
        response = get_ollama_client().chat(
            model=MODEL_NAME,
            messages=[{"role": "user", "content": prompt}],
        )
        raw = response.message.content.strip()

        category = fallback_category
        subcategory = None

        for line in raw.splitlines():
            line_text = line.strip()
            line_lower = line_text.lower()

            if line_lower.startswith("category:"):
                value = line_text.split(":", 1)[1].strip()
                normalized_value = _normalize_label(value)
                if normalized_value in categories_by_normalized_name:
                    category = categories_by_normalized_name[normalized_value]
                else:
                    for valid_category in valid_categories:
                        valid_normalized = _normalize_label(valid_category)
                        if not valid_normalized or not normalized_value:
                            continue
                        if valid_normalized == normalized_value or valid_normalized in normalized_value:
                            category = valid_category
                            break

            if line_lower.startswith("subcategory:"):
                value = line_text.split(":", 1)[1].strip()
                normalized_value = _normalize_label(value)
                chosen = None
                for entry in normalized_taxonomy:
                    if entry["name"] != category:
                        continue
                    for valid_subcategory in entry["subcategories"]:
                        valid_normalized = _normalize_label(valid_subcategory)
                        if not valid_normalized or not normalized_value:
                            continue
                        if valid_normalized == normalized_value or valid_normalized in normalized_value:
                            chosen = valid_subcategory
                            break
                    break
                subcategory = chosen

        if subcategory is None:
            for entry in normalized_taxonomy:
                if entry["name"] == category:
                    subcategory = _fallback_subcategory(entry["subcategories"])
                    break

        return category, subcategory

    except Exception as error:
        print(f"   [ERROR] {name}: {error}")
        fallback_subcategory = None
        for entry in normalized_taxonomy:
            if entry["name"] == fallback_category:
                fallback_subcategory = _fallback_subcategory(entry["subcategories"])
                break
        return fallback_category, fallback_subcategory


def categorize_receipt_data(data: dict, taxonomy=None):
    items = data.get("items", [])
    if not items:
        return data

    normalized_taxonomy = _normalize_taxonomy(taxonomy) or _get_available_taxonomy()
    valid_categories = [entry["name"] for entry in normalized_taxonomy]
    fallback_category = _fallback_category(valid_categories)
    fallback_subcategory = None
    for entry in normalized_taxonomy:
        if entry["name"] == fallback_category:
            fallback_subcategory = _fallback_subcategory(entry["subcategories"])
            break

    for item in items:
        if item.get("_item_categorized"):
            continue

        product_name = item.get("product", "").strip()
        product_en = item.get("product_en", "").strip()

        if not product_name and not product_en:
            item["category"] = fallback_category
            item["subcategory"] = fallback_subcategory
            item["_item_categorized"] = True
            continue

        category, subcategory = get_category_and_subcategory(
            product_name,
            product_en,
            taxonomy=normalized_taxonomy,
        )
        item["category"] = category
        item["subcategory"] = subcategory
        item["_item_categorized"] = True

    all_done = all(entry.get("_item_categorized") for entry in items)
    data["_categorized"] = "done" if all_done else "in_progress"
    return data


def save_receipt_json(data: dict, output_path: Path):
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as file_handle:
        json.dump(data, file_handle, indent=2, ensure_ascii=False)
