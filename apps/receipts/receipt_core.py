import json
import os
import re
import time
import unicodedata
from pathlib import Path

from ollama import Client

from db import list_categories, list_subcategories

MODEL_NAME = os.environ.get("OLLAMA_MODEL", "gemini-3-flash-preview")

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
- Extract merchant type hints (e.g., \"supermarket\", \"grocery\", \"pharmacy\", \"fuel_station\") - this helps with category suggestions

Return ONLY this JSON structure, no explanation, no markdown:
{
    \"retailer\": \"store name from receipt\",
    \"merchant_type\": \"supermarket|grocery|pharmacy|fuel_station|restaurant|other\",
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

# Canonical reference taxonomy. The AI uses this as a baseline for semantic
# correctness in addition to the user's environment taxonomy. When the user's
# taxonomy lacks a precise match, the AI may suggest a canonical category as
# an alternative so the user can decide whether to adopt it.
# Each category and subcategory has a recommended emoji icon.
CANONICAL_TAXONOMY = {
    "Personal Care": {
        "icon": "🧘",
        "items": [
            {"name": "Supplements & Nutrition", "icon": "🥗"},
            {"name": "Medication & Pharmacy", "icon": "💊"},
            {"name": "Cosmetics & Aesthetics", "icon": "💄"},
            {"name": "Health & Wellness", "icon": "💪"},
            {"name": "Mental Health", "icon": "🧠"},
            {"name": "Grooming & Hygiene", "icon": "🧼"},
        ],
    },
    "Food & Consumption": {
        "icon": "🍽️",
        "items": [
            {"name": "Groceries", "icon": "🛒"},
            {"name": "Dining Out", "icon": "🍴"},
            {"name": "Delivery & Takeout", "icon": "🚚"},
            {"name": "Alcohol & Nightlife", "icon": "🍻"},
        ],
    },
    "Housing": {
        "icon": "🏠",
        "items": [
            {"name": "Rent & Mortgage", "icon": "🏡"},
            {"name": "Utilities", "icon": "💡"},
            {"name": "Home Decor", "icon": "🪑"},
            {"name": "Repairs & Maintenance", "icon": "🔧"},
            {"name": "Household Consumables", "icon": "🧻"},
            {"name": "Cleaning Supplies", "icon": "🧽"},
            {"name": "Storage", "icon": "📦"},
            {"name": "Tools & Hardware", "icon": "🛠️"},
        ],
    },
    "Transport": {
        "icon": "🚗",
        "items": [
            {"name": "Fuel & Tolls", "icon": "⛽"},
            {"name": "Public Transit", "icon": "🚇"},
            {"name": "Ride Sharing", "icon": "🚕"},
            {"name": "Vehicle Maintenance", "icon": "🛠️"},
            {"name": "Parking", "icon": "🅿️"},
            {"name": "Micro-mobility", "icon": "🛴"},
            {"name": "Car Rental", "icon": "🚙"},
        ],
    },
    "Travel": {
        "icon": "✈️",
        "items": [
            {"name": "Travel Transport", "icon": "🧳"},
            {"name": "Accommodation", "icon": "🏨"},
            {"name": "Travel Activities", "icon": "🎡"},
        ],
    },
    "Leisure & Social": {
        "icon": "🎉",
        "items": [
            {"name": "Social Activities", "icon": "👥"},
            {"name": "Romantic Activities", "icon": "❤️"},
            {"name": "Gifts", "icon": "🎁"},
            {"name": "Hobbies & Recreation", "icon": "🎯"},
            {"name": "Events & Memberships", "icon": "🎟️"},
        ],
    },
    "Professional": {
        "icon": "💼",
        "items": [
            {"name": "Work Expenses", "icon": "🏢"},
            {"name": "Business Expenses", "icon": "📊"},
            {"name": "Career Development", "icon": "📈"},
            {"name": "Education & Courses", "icon": "📚"},
            {"name": "Professional Tools", "icon": "🧰"},
        ],
    },
    "Financial": {
        "icon": "💰",
        "items": [
            {"name": "Insurance", "icon": "🛡️"},
            {"name": "Debt Repayment", "icon": "📉"},
            {"name": "Taxes & Government Fees", "icon": "🏛️"},
            {"name": "Investments", "icon": "📈"},
            {"name": "Bank Fees", "icon": "🏦"},
            {"name": "Transfers & P2P", "icon": "🔁"},
            {"name": "Savings", "icon": "💵"},
        ],
    },
    "Logistics": {
        "icon": "📦",
        "items": [
            {"name": "Shipping & Postage", "icon": "📮"},
            {"name": "Packaging", "icon": "📦"},
        ],
    },
    "Personal Identity & Community": {
        "icon": "🧑\u200d🤝\u200d🧑",
        "items": [
            {"name": "Community & Social Groups", "icon": "👫"},
            {"name": "Identity-Based Services", "icon": "🪪"},
            {"name": "Intimate & Adult", "icon": "🔞"},
        ],
    },
    "Miscellaneous": {
        "icon": "🗂️",
        "items": [
            {"name": "Uncategorized", "icon": "❓"},
        ],
    },
}


def _canonical_taxonomy_lines():
    lines = []
    for name, entry in CANONICAL_TAXONOMY.items():
        cat_icon = entry.get("icon", "")
        subs = ", ".join(
            f"{sub['name']} {sub['icon']}".strip() for sub in entry.get("items", [])
        )
        lines.append(f"- {cat_icon} {name}: {subs}".strip())
    return lines


def _canonical_icon_lookup():
    """Build a lookup map keyed by normalized name to recommended emoji.

    Returns a tuple ``(category_icons, subcategory_icons)`` where each is a
    ``dict`` mapping normalized label -> emoji.
    """
    cat_icons = {}
    sub_icons = {}
    for name, entry in CANONICAL_TAXONOMY.items():
        normalized = _normalize_label(name)
        if normalized:
            cat_icons[normalized] = entry.get("icon")
        for sub in entry.get("items", []):
            sub_norm = _normalize_label(sub.get("name", ""))
            if sub_norm:
                sub_icons[sub_norm] = sub.get("icon")
    return cat_icons, sub_icons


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


def _clean_model_label(value: str):
    if value is None:
        return None

    cleaned = str(value).strip().strip('"').strip("'")
    cleaned = re.sub(r"\s+", " ", cleaned)
    return cleaned or None


_HEX_COLOR_RE = re.compile(r"#[0-9a-fA-F]{6}")


def _clean_color(value):
    if not value:
        return None
    match = _HEX_COLOR_RE.search(str(value))
    return match.group(0).lower() if match else None


def _clean_emoji(value):
    if not value:
        return None
    cleaned = str(value).strip().strip('"').strip("'")
    # Strip surrounding whitespace; keep first non-space token (an emoji or short symbol).
    if not cleaned:
        return None
    # Reject if it looks like text (has letters/digits and is long).
    if len(cleaned) > 8 and any(ch.isalnum() for ch in cleaned):
        return None
    return cleaned


def _fallback_category(categories):
    return DEFAULT_FALLBACK_CATEGORY if DEFAULT_FALLBACK_CATEGORY in categories else categories[0]


def _fallback_subcategory(subcategories):
    if not subcategories:
        return None
    if DEFAULT_FALLBACK_SUBCATEGORY in subcategories:
        return DEFAULT_FALLBACK_SUBCATEGORY
    return subcategories[0]


def _build_taxonomy_lines(normalized_taxonomy):
    lines = []
    for entry in normalized_taxonomy:
        # Hide generic 'Other' from the model so it must invent a real category.
        if _normalize_label(entry["name"]) == "other":
            continue
        subcategories = entry["subcategories"]
        if subcategories:
            lines.append(f"- {entry['name']}: {', '.join(subcategories)}")
        else:
            lines.append(f"- {entry['name']}: (none)")
    return lines


def _parse_category_value(value, valid_categories, categories_by_normalized_name):
    if not value:
        return None
    normalized_value = _normalize_label(value)
    if normalized_value in categories_by_normalized_name:
        return categories_by_normalized_name[normalized_value]
    for valid_category in valid_categories:
        valid_normalized = _normalize_label(valid_category)
        if valid_normalized and normalized_value and (valid_normalized == normalized_value or valid_normalized in normalized_value):
            return valid_category
    return value


def _parse_subcategory_value(value, category, normalized_taxonomy):
    if not value:
        return None
    normalized_value = _normalize_label(value)
    for entry in normalized_taxonomy:
        if entry["name"] != category:
            continue
        for valid_subcategory in entry["subcategories"]:
            valid_normalized = _normalize_label(valid_subcategory)
            if valid_normalized and normalized_value and (valid_normalized == normalized_value or valid_normalized in normalized_value):
                return valid_subcategory
        break
    return value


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

    categories_by_normalized_name = {
        _normalize_label(entry["name"]): entry["name"]
        for entry in normalized_taxonomy
        if _normalize_label(entry["name"])
    }

    # Collect uncategorized items
    pending = []
    for item in items:
        if item.get("_item_categorized"):
            continue
        product_name = item.get("product", "").strip()
        product_en = item.get("product_en", "").strip()
        if not product_name and not product_en:
            item["category"] = fallback_category
            item["subcategory"] = fallback_subcategory
            item["category_confidence"] = 25
            item["category_reason"] = "No product name available."
            item["_item_categorized"] = True
        else:
            pending.append(item)

    if pending:
        user_taxonomy_lines = _build_taxonomy_lines(normalized_taxonomy)
        canonical_lines = _canonical_taxonomy_lines()
        items_block = "\n".join(
            f"{i + 1}. {item.get('product_en') or item.get('product')}"
            for i, item in enumerate(pending)
        )

        prompt = (
            f"You are a purchase classifier. For each item, choose the best (category, subcategory) pair.\n\n"
            f"You have two taxonomies:\n"
            f"A) USER taxonomy (the user's existing categories — preferred when a good match exists):\n"
            f"{chr(10).join(user_taxonomy_lines) if user_taxonomy_lines else '- (empty)'}\n\n"
            f"B) CANONICAL reference taxonomy (use as a baseline for semantic accuracy):\n"
            f"{chr(10).join(canonical_lines)}\n\n"
            f"Rules:\n"
            f"- Pick the PRIMARY suggestion from the USER taxonomy when a category fits well.\n"
            f"- If the USER taxonomy has no good match, pick the PRIMARY from the CANONICAL taxonomy.\n"
            f"- 'Other', 'Misc', 'Miscellaneous', 'General', 'Unknown' are FORBIDDEN as a primary category.\n"
            f"- ALTERNATIVE suggestion: if a different (canonical or invented) category would also be a strong fit "
            f"and would help the user organize better, propose it. Otherwise leave alt fields empty.\n"
            f"- Subcategories must come from the chosen taxonomy when possible.\n\n"
            f"Items:\n{items_block}\n\n"
            f"Also propose a single emoji icon and a hex color (#RRGGBB) that visually represent the PRIMARY category, "
            f"a single emoji for the PRIMARY subcategory, and the same trio (cat icon, sub icon, color) for the ALTERNATIVE if you provide one. "
            f"Pick recognizable emojis (e.g. 💊 for medication, 🛒 for groceries) "
            f"and tasteful saturated colors (e.g. #ef4444 red for health, #22c55e green for food, #3b82f6 blue for transport). "
            f"When the chosen category/subcategory matches the CANONICAL taxonomy above, REUSE the icon shown next to it.\n"
            f"Output one line per item, strictly in this pipe-delimited format (13 fields, empty fields allowed but pipes required):\n"
            f"<n>|<category>|<subcategory>|<confidence 0-100>|<reason>|<alt_category>|<alt_subcategory>|<emoji>|<color>|<alt_emoji>|<alt_color>|<sub_emoji>|<alt_sub_emoji>\n"
            f"Example: 1|Personal Care|Medication & Pharmacy|95|Buscopan is an antispasmodic medication.|Health||🧘|#ef4444|❤️|#f43f5e|💊|💖"
        )

        try:
            response = get_ollama_client().chat(
                model=MODEL_NAME,
                messages=[{"role": "user", "content": prompt}],
            )
            raw = response.message.content.strip()

            result_map = {}
            for line in raw.splitlines():
                line = line.strip()
                if not line:
                    continue
                parts = line.split("|")
                if len(parts) < 4:
                    continue
                try:
                    idx = int(parts[0].strip()) - 1
                except ValueError:
                    continue
                if idx < 0 or idx >= len(pending):
                    continue
                cat_raw = _clean_model_label(parts[1]) if len(parts) > 1 else None
                sub_raw = _clean_model_label(parts[2]) if len(parts) > 2 else None
                # Reject forbidden generic categories — keep raw if model disobeyed
                if cat_raw and _normalize_label(cat_raw) in {"other", "misc", "miscellaneous", "general", "unknown", "uncategorized"}:
                    cat_raw = None
                try:
                    conf = max(0, min(100, int(parts[3].strip())))
                except (ValueError, IndexError):
                    conf = 50
                reason = parts[4].strip() if len(parts) > 4 else None
                alt_cat_raw = _clean_model_label(parts[5]) if len(parts) > 5 else None
                alt_sub_raw = _clean_model_label(parts[6]) if len(parts) > 6 else None
                emoji_raw = _clean_model_label(parts[7]) if len(parts) > 7 else None
                color_raw = _clean_model_label(parts[8]) if len(parts) > 8 else None
                alt_emoji_raw = _clean_model_label(parts[9]) if len(parts) > 9 else None
                alt_color_raw = _clean_model_label(parts[10]) if len(parts) > 10 else None
                sub_emoji_raw = _clean_model_label(parts[11]) if len(parts) > 11 else None
                alt_sub_emoji_raw = _clean_model_label(parts[12]) if len(parts) > 12 else None
                if alt_cat_raw and _normalize_label(alt_cat_raw) in {"other", "misc", "miscellaneous", "general", "unknown"}:
                    alt_cat_raw = None
                    alt_emoji_raw = None
                    alt_color_raw = None
                    alt_sub_emoji_raw = None

                cat = _parse_category_value(cat_raw, valid_categories, categories_by_normalized_name) if cat_raw else None
                if not cat:
                    cat = "Uncategorized"
                sub = _parse_subcategory_value(sub_raw, cat, normalized_taxonomy)
                if sub is None and cat in valid_categories:
                    for entry in normalized_taxonomy:
                        if entry["name"] == cat:
                            sub = _fallback_subcategory(entry["subcategories"])
                            break

                # Normalize alternative against user taxonomy first; otherwise keep raw canonical name
                alt_cat = None
                alt_sub = None
                if alt_cat_raw and _normalize_label(alt_cat_raw) != _normalize_label(cat):
                    alt_cat = _parse_category_value(alt_cat_raw, valid_categories, categories_by_normalized_name) or alt_cat_raw
                    if alt_sub_raw:
                        alt_sub = _parse_subcategory_value(alt_sub_raw, alt_cat, normalized_taxonomy) or alt_sub_raw

                cat_icon_lookup, sub_icon_lookup = _canonical_icon_lookup()
                emoji = _clean_emoji(emoji_raw) or cat_icon_lookup.get(_normalize_label(cat or ""))
                color = _clean_color(color_raw)
                alt_emoji = _clean_emoji(alt_emoji_raw) or (cat_icon_lookup.get(_normalize_label(alt_cat or "")) if alt_cat else None)
                alt_color = _clean_color(alt_color_raw)
                sub_emoji = _clean_emoji(sub_emoji_raw) or sub_icon_lookup.get(_normalize_label(sub or ""))
                alt_sub_emoji = _clean_emoji(alt_sub_emoji_raw) or (sub_icon_lookup.get(_normalize_label(alt_sub or "")) if alt_sub else None)

                result_map[idx] = (
                    cat, sub, conf, reason or f"Categorized as {cat}.",
                    alt_cat, alt_sub,
                    emoji, color,
                    alt_emoji, alt_color,
                    sub_emoji, alt_sub_emoji,
                )

            for i, item in enumerate(pending):
                if i in result_map:
                    cat, sub, conf, reason, alt_cat, alt_sub, emoji, color, alt_emoji, alt_color, sub_emoji, alt_sub_emoji = result_map[i]
                else:
                    cat, sub, conf, reason, alt_cat, alt_sub, emoji, color, alt_emoji, alt_color, sub_emoji, alt_sub_emoji = (
                        fallback_category, fallback_subcategory, 25,
                        "Could not parse AI response.", None, None, None, None, None, None, None, None,
                    )
                item["category"] = cat
                item["subcategory"] = sub
                item["category_confidence"] = conf
                item["category_reason"] = reason
                item["category_alt"] = alt_cat
                item["subcategory_alt"] = alt_sub
                item["category_emoji"] = emoji
                item["category_color"] = color
                item["category_alt_emoji"] = alt_emoji
                item["category_alt_color"] = alt_color
                item["subcategory_emoji"] = sub_emoji
                item["subcategory_alt_emoji"] = alt_sub_emoji
                item["_item_categorized"] = True

        except Exception as error:
            print(f"   [ERROR] batch categorization: {error}")
            for item in pending:
                item["category"] = fallback_category
                item["subcategory"] = fallback_subcategory
                item["category_confidence"] = 25
                item["category_reason"] = "Categorization failed."
                item["category_alt"] = None
                item["subcategory_alt"] = None
                item["category_emoji"] = None
                item["category_color"] = None
                item["category_alt_emoji"] = None
                item["category_alt_color"] = None
                item["subcategory_emoji"] = None
                item["subcategory_alt_emoji"] = None
                item["_item_categorized"] = True

    all_done = all(entry.get("_item_categorized") for entry in items)
    data["_categorized"] = "done" if all_done else "in_progress"
    return data


def get_category_and_subcategory(product_name: str, product_en: str, taxonomy=None):
    """Single-item categorization used by recategorize endpoint."""
    result = categorize_receipt_data(
        {"items": [{"product": product_name, "product_en": product_en}]},
        taxonomy=taxonomy,
    )
    item = result["items"][0]
    return item["category"], item.get("subcategory"), item["category_confidence"], item["category_reason"]


def save_receipt_json(data: dict, output_path: Path):
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, "w", encoding="utf-8") as file_handle:
        json.dump(data, file_handle, indent=2, ensure_ascii=False)
