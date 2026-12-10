package com.tigtech.persfinance.receipts;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.receipts.api.AiService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class GeminiServiceImpl implements AiService {

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    @Value("${gemini.api.key:}")
    private String apiKey;

    @Value("${gemini.model:gemini-2.0-flash}")
    private String modelName;

    private static final String EXTRACTION_PROMPT = """
        You are a precise receipt data extractor.
        
        This is a Polish supermarket receipt image.
        
        Instructions:
        - Read EVERY line of the receipt carefully
        - Extract EVERY product listed - do not skip any
        - For each product read the exact quantity, unit price and total from the receipt
        - The quantity column is labeled "Ilosc", unit price is "Cena", total is "Wartosc"
        - A product line has a quantity, like "1szt x 4.99 4.99". Those lines sum to "SUMA PLN", which is goods_total
        - Prices already include VAT. "SPRZEDAZ OPODATKOWANA", "PTU" and "SUMA PTU" are a tax breakdown. Do not emit them as items and do not add them to the total. Put SUMA PTU in tax_included
        - "OPAKOWANIA ZWROTNE" / "KAUCJA ZA BUTELKE" is a bottle deposit. Put that amount in deposit_amount. It is added on top of SUMA PLN. Do not emit it as a product
        - "DO ZAPLATY" is total_paid. It equals goods_total + deposit_amount + discount_amount. Never copy SUMA PLN into total_paid when a bottle deposit is printed. Example: goods_total 45.87, deposit_amount 0.50, discount_amount 0, total_paid 46.37
        - "KAUCJA ZA BUT. PLASTIKOWA" and "OPAKOWANIA ZWROTNE SUMA" are the deposit. Read the 0.50 even when the line is abbreviated
        - If the same product price appears twice but only one is printed, do not emit the extra copy and do not hide it as a discount
        - A per-product "Rabat" is subtracted into that product's final_total. A receipt-level Rabat goes in discount_amount as a negative number. Do not invent a discount or a tax line to force the totals to match
        - Ignore advertisements, including "-75 zl" and jush/delio coupons printed under the receipt
        - Put the exact name printed on the receipt in product_pl, then translate it to English in product_en
        - Do NOT invent or hallucinate products - only extract what is visibly printed
        - CRITICAL: Find the transaction date and time at the bottom/top of receipt (format is usually DD MM YYYY HH:MM)
        - IMPORTANT: Use the FULL 4-digit YEAR (e.g., 2026, NOT 26)
        - Convert the timestamp to ISO format YYYY-MM-DDTHH:mm:ss
        - Extract merchant type hints (e.g., "supermarket", "grocery", "pharmacy", "fuel_station") - this helps with category suggestions
        
        Return ONLY this JSON structure, no explanation, no markdown:
        {
            "retailer": "store name from receipt",
            "merchant_type": "supermarket|grocery|pharmacy|fuel_station|restaurant|other",
            "date": "YYYY-MM-DDTHH:mm:ss",
            "goods_total": 0.00,
            "tax_included": 0.00,
            "deposit_amount": 0.00,
            "discount_amount": 0.00,
            "total_paid": 0.00,
            "items": [
                {
                    "product_pl": "exact name printed on the receipt",
                    "product_en": "English translation",
                    "quantity": 1.0,
                    "unit_price": 0.00,
                    "total": 0.00,
                    "discount": 0.00,
                    "final_total": 0.00
                }
            ]
        }""";

    @Override
    public Map<String, Object> extractReceiptData(Path imagePath) {
        log.info("Gemini extractReceiptData called with path: {}", imagePath);
        if (apiKey == null || apiKey.isEmpty()) {
            log.warn("Gemini API key is not configured. Skipping extraction.");
            return null;
        }

        try {
            byte[] imageBytes = Files.readAllBytes(imagePath);
            String base64Image = Base64.getEncoder().encodeToString(imageBytes);
            String contentType = Files.probeContentType(imagePath);
            if (contentType == null) contentType = "image/jpeg";

            // Gemini 1.5/2.0 API structure
            Map<String, Object> request = new HashMap<>();
            List<Map<String, Object>> contents = new ArrayList<>();
            Map<String, Object> content = new HashMap<>();
            content.put("role", "user");
            
            List<Map<String, Object>> parts = new ArrayList<>();
            
            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", EXTRACTION_PROMPT);
            parts.add(textPart);
            
            Map<String, Object> imagePart = new HashMap<>();
            Map<String, Object> inlineData = new HashMap<>();
            inlineData.put("mime_type", contentType);
            inlineData.put("data", base64Image);
            imagePart.put("inline_data", inlineData);
            parts.add(imagePart);
            
            content.put("parts", parts);
            contents.add(content);
            request.put("contents", contents);

            log.info("Request structure prepared, adding generationConfig...");

            // Generation config for JSON output
            Map<String, Object> generationConfig = new HashMap<>();
            generationConfig.put("response_mime_type", "application/json");
            request.put("generation_config", generationConfig);

            String url = String.format("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", modelName, apiKey);

            log.info("Sending request to URL: {}", url.replaceAll("key=.*", "key=REDACTED"));

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(request, headers);

            log.info("Sending extraction request to Gemini ({}) for file: {}", modelName, imagePath.getFileName());
            
            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> response = restTemplate.postForEntity(url, entity, (Class<Map<String, Object>>)(Class<?>)Map.class);

            Map<String, Object> responseBody = response.getBody();
            if (responseBody == null || !responseBody.containsKey("candidates")) {
                throw new RuntimeException("Gemini response invalid: " + responseBody);
            }

            List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseBody.get("candidates");
            Map<String, Object> firstCandidate = (Map<String, Object>) candidates.get(0);
            Map<String, Object> contentResp = (Map<String, Object>) firstCandidate.get("content");
            List<Map<String, Object>> partsResp = (List<Map<String, Object>>) contentResp.get("parts");
            String text = (String) partsResp.get(0).get("text");

            if (text != null) {
                // Clean markdown code blocks if present (though responseMimeType should handle it)
                if (text.contains("```json")) {
                    text = text.substring(text.indexOf("```json") + 7, text.lastIndexOf("```"));
                } else if (text.contains("```")) {
                    text = text.substring(text.indexOf("```") + 3, text.lastIndexOf("```"));
                }
                return objectMapper.readValue(text, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.error("Failed to extract receipt data from Gemini", e);
        }
        return null;
    }

    private static final String CANONICAL_TAXONOMY_BLOCK = """
        - 🧘 Personal Care: Supplements & Nutrition 🥗, Medication & Pharmacy 💊, Cosmetics & Aesthetics 💄, Health & Wellness 💪, Mental Health 🧠, Grooming & Hygiene 🧼
        - 🍽️ Food & Consumption: Groceries 🛒, Dining Out 🍴, Delivery & Takeout 🚚, Alcohol & Nightlife 🍻
        - 🏠 Housing: Rent & Mortgage 🏡, Utilities 💡, Home Decor 🪑, Repairs & Maintenance 🔧, Household Consumables 🧻, Cleaning Supplies 🧽, Storage 📦, Tools & Hardware 🛠️
        - 🚗 Transport: Fuel & Tolls ⛽, Public Transit 🚇, Ride Sharing 🚕, Vehicle Maintenance 🛠️, Parking 🅿️, Micro-mobility 🛴, Car Rental 🚙
        - ✈️ Travel: Travel Transport 🧳, Accommodation 🏨, Travel Activities 🎡
        - 🎉 Leisure & Social: Social Activities 👥, Romantic Activities ❤️, Gifts 🎁, Hobbies & Recreation 🎯, Events & Memberships 🎟️
        - 💼 Professional: Work Expenses 🏢, Business Expenses 📊, Career Development 📈, Education & Courses 📚, Professional Tools 🧰
        - 💰 Financial: Insurance 🛡️, Debt Repayment 📉, Taxes & Government Fees 🏛️, Investments 📈, Bank Fees 🏦, Transfers & P2P 🔁, Savings 💵
        - 📦 Logistics: Shipping & Postage 📮, Packaging 📦
        - 🧑‍🤝‍🧑 Personal Identity & Community: Community & Social Groups 👫, Identity-Based Services 🪪, Intimate & Adult 🔞
        - 🗂️ Miscellaneous: Uncategorized ❓
        """;

    @Override
    public List<Map<String, Object>> categorizeItems(List<Map<String, Object>> items, String userTaxonomy) {
        if (items == null || items.isEmpty() || apiKey == null || apiKey.isEmpty()) return items;

        StringBuilder itemsBlock = new StringBuilder();
        for (int i = 0; i < items.size(); i++) {
            Map<String, Object> item = items.get(i);
            String name = (String) item.getOrDefault("product_en", item.get("product_pl"));
            itemsBlock.append(String.format("%d. %s\n", i + 1, name));
        }

        String prompt = String.format("""
            You are a purchase classifier. For each item, choose the best (category, subcategory) pair.
            
            The only allowed categories are the user's existing expense categories. Copy the names exactly:
            %s
            
            Reference examples, not allowed as saved categories:
            %s
            
            Rules:
            - The category and subcategory must be copied exactly from the user's list.
            - Prefer the matching subcategory when the list has one, such as Groceries under Food.
            - If nothing in the user's list fits, leave the category and subcategory empty.
            - Do not invent a category and do not use the reference list as the saved category.
            - Leave the alternative fields empty.
            
            Items:
            %s
            
            Also propose a single emoji icon and a hex color (#RRGGBB) that visually represent the PRIMARY category, a single emoji for the PRIMARY subcategory, and the same trio (cat icon, sub icon, color) for the ALTERNATIVE if you provide one. Pick recognizable emojis (e.g. 💊 for medication, 🛒 for groceries) and tasteful saturated colors (e.g. #ef4444 red for health, #22c55e green for food, #3b82f6 blue for transport). When the chosen category/subcategory matches the CANONICAL taxonomy above, REUSE the icon shown next to it.
            Output one line per item, strictly in this pipe-delimited format (13 fields, empty fields allowed but pipes required):
            <n>|<category>|<subcategory>|<confidence 0-100>|<reason>|<alt_category>|<alt_subcategory>|<emoji>|<color>|<alt_emoji>|<alt_color>|<sub_emoji>|<alt_sub_emoji>
            Example: 1|Personal Care|Medication & Pharmacy|95|Buscopan is an antispasmodic medication.|Health||🧘|#ef4444|❤️|#f43f5e|💊|💖
            """, userTaxonomy != null ? userTaxonomy : "- (empty)", CANONICAL_TAXONOMY_BLOCK, itemsBlock.toString());

        try {
            Map<String, Object> request = new HashMap<>();
            List<Map<String, Object>> contents = new ArrayList<>();
            Map<String, Object> content = new HashMap<>();
            content.put("role", "user");
            
            List<Map<String, Object>> parts = new ArrayList<>();
            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", prompt);
            parts.add(textPart);
            
            content.put("parts", parts);
            contents.add(content);
            request.put("contents", contents);

            log.info("Sending categorization request to Gemini for {} items", items.size());

            String url = String.format("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent?key=%s", modelName, apiKey);

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(request, headers);

            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> response = restTemplate.postForEntity(url, entity, (Class<Map<String, Object>>)(Class<?>)Map.class);

            Map<String, Object> responseBody = response.getBody();
            if (responseBody != null && responseBody.containsKey("candidates")) {
                List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseBody.get("candidates");
                Map<String, Object> firstCandidate = (Map<String, Object>) candidates.get(0);
                Map<String, Object> contentResp = (Map<String, Object>) firstCandidate.get("content");
                List<Map<String, Object>> partsResp = (List<Map<String, Object>>) contentResp.get("parts");
                String raw = (String) partsResp.get(0).get("text");
                
                String[] lines = raw.split("\n");
                for (String line : lines) {
                    line = line.trim();
                    if (line.isEmpty()) continue;
                    String[] partsLine = line.split("\\|");
                    if (partsLine.length < 4) continue;

                    try {
                        int idx = Integer.parseInt(partsLine[0].trim()) - 1;
                        if (idx < 0 || idx >= items.size()) continue;

                        Map<String, Object> item = items.get(idx);
                        item.put("category", partsLine[1].trim());
                        item.put("subcategory", partsLine[2].trim());
                        item.put("category_confidence", Integer.parseInt(partsLine[3].trim()));
                        if (partsLine.length > 4) item.put("category_reason", partsLine[4].trim());
                        if (partsLine.length > 5) item.put("category_alt", partsLine[5].trim());
                        if (partsLine.length > 6) item.put("subcategory_alt", partsLine[6].trim());
                        if (partsLine.length > 7) item.put("category_emoji", partsLine[7].trim());
                        if (partsLine.length > 8) item.put("category_color", partsLine[8].trim());
                        if (partsLine.length > 9) item.put("category_alt_emoji", partsLine[9].trim());
                        if (partsLine.length > 10) item.put("category_alt_color", partsLine[10].trim());
                        if (partsLine.length > 11) item.put("subcategory_emoji", partsLine[11].trim());
                        if (partsLine.length > 12) item.put("subcategory_alt_emoji", partsLine[12].trim());

                    } catch (Exception e) {
                        log.warn("Failed to parse categorization line: {}", line);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Failed to categorize items using Gemini", e);
        }
        return items;
    }
}
