package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.infrastructure.GeminiServiceImpl;
import com.tigtech.persfinance.receipts.infrastructure.OllamaServiceImpl;
import com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectStorage;
import com.tigtech.persfinance.receipts.infrastructure.AiService;
import com.tigtech.persfinance.ledger.domain.TransactionType;

import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.receipts.api.ReceiptAiDraftResponse;
import com.tigtech.persfinance.receipts.api.ReceiptDraftItem;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Calls the direct Ollama service to turn an uploaded receipt image into structured items.
 * This service replaces the legacy Python microservice dependency.
 */
@Service
@Slf4j
public class ReceiptAiExtractionService {

    private final List<com.tigtech.persfinance.receipts.infrastructure.AiService> aiServices;
    private final com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectStorage receiptObjectStorage;
    private final CategoryRepository categoryRepository;

    @org.springframework.beans.factory.annotation.Value("${ai.provider:ollama}")
    private String aiProvider;

    public ReceiptAiExtractionService(
            List<com.tigtech.persfinance.receipts.infrastructure.AiService> aiServices,
            com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectStorage receiptObjectStorage,
            CategoryRepository categoryRepository
    ) {
        this.aiServices = aiServices;
        this.receiptObjectStorage = receiptObjectStorage;
        this.categoryRepository = categoryRepository;
    }

    private com.tigtech.persfinance.receipts.infrastructure.AiService getActiveService() {
        log.info("aiProvider value: [{}]", aiProvider);
        if ("gemini".equalsIgnoreCase(aiProvider)) {
            return aiServices.stream()
                    .filter(s -> s instanceof GeminiServiceImpl)
                    .findFirst()
                    .orElseThrow(() -> new IllegalStateException("Gemini service requested but not found."));
        }
        return aiServices.stream()
                .filter(s -> s instanceof OllamaServiceImpl)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("Ollama service requested but not found."));
    }

    public ReceiptAiDraftResponse extract(UUID environmentId, MultipartFile file) throws IOException {
        log.info("Processing receipt scan request for file: {} ({} bytes)", 
            file.getOriginalFilename(), file.getSize());

        log.info("Attempting to store receipt file...");
        String objectKey;
        try {
            objectKey = receiptObjectStorage.store(environmentId, file);
            log.info("File stored successfully at: {}", objectKey);
        } catch (Exception e) {
            log.error("Failed to store receipt file: {}", e.getMessage(), e);
            throw new IOException("Failed to store receipt file", e);
        }

        java.nio.file.Path imagePath = null;
        Map<String, Object> data;
        com.tigtech.persfinance.receipts.infrastructure.AiService activeService;
        try {
            activeService = getActiveService();
            log.info("Using AI service: {}", activeService.getClass().getSimpleName());
            imagePath = receiptObjectStorage.materialize(objectKey);
            log.info("Resolved image path: {}", imagePath);
            data = activeService.extractReceiptData(imagePath);
        } catch (Exception e) {
            log.warn("AI receipt scan failed after the file was stored: {}", e.getMessage());
            return storedDraft(objectKey, file, "The receipt file was stored, but AI could not read it.");
        } finally {
            receiptObjectStorage.release(imagePath);
        }
        if (data == null) {
            log.error("Extraction failed: activeService returned null");
            return storedDraft(objectKey, file, "The receipt file was stored, but AI could not read it.");
        }
        log.info("Extraction successful. Received data keys: {}", data.keySet());

        // Categorize items
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> itemsRaw = (List<Map<String, Object>>) data.get("items");
        if (itemsRaw == null) itemsRaw = new ArrayList<>();
        
        String taxonomy = buildTaxonomyString(environmentId);
        List<Map<String, Object>> categorizedItems = activeService.categorizeItems(itemsRaw, taxonomy);

        List<ReceiptDraftItem> items = new ArrayList<>();
        BigDecimal foldedDiscount = BigDecimal.ZERO;
        BigDecimal foldedDeposit = BigDecimal.ZERO;
        BigDecimal foldedTax = BigDecimal.ZERO;
        boolean sawTaxSummary = false;
        boolean sawDepositDetail = false;
        for (Map<String, Object> itemMap : categorizedItems) {
            BigDecimal quantity = toBigDecimal(itemMap.get("quantity"));
            BigDecimal unitPrice = toBigDecimal(itemMap.get("unit_price"));
            BigDecimal amount = toBigDecimal(itemMap.get("final_total"));
            if (amount == null) {
                amount = toBigDecimal(itemMap.get("total"));
            }
            if (amount == null && quantity != null && unitPrice != null) {
                amount = quantity.multiply(unitPrice);
            }
            if (amount == null) {
                amount = BigDecimal.ZERO;
            }

            String printedName = (String) itemMap.get("product_pl");
            String englishName = (String) itemMap.get("product_en");
            String name = firstNonBlank(englishName, printedName, "Uncategorized item");
            if (isSalesBase(name) || isAdvertisement(name)) {
                continue;
            }
            if (isTaxSummary(name)) {
                foldedTax = amount.abs();
                sawTaxSummary = true;
                continue;
            }
            if (isTaxName(name)) {
                if (!sawTaxSummary) {
                    foldedTax = foldedTax.add(amount.abs());
                }
                continue;
            }
            if (isDepositName(name)) {
                if (isSummaryOnly(name)) {
                    if (!sawDepositDetail) {
                        foldedDeposit = amount.abs();
                    }
                } else {
                    if (!sawDepositDetail) {
                        foldedDeposit = BigDecimal.ZERO;
                    }
                    sawDepositDetail = true;
                    foldedDeposit = foldedDeposit.add(amount.abs());
                }
                continue;
            }
            if (isDiscountName(name) || amount.signum() < 0) {
                foldedDiscount = foldedDiscount.add(amount.signum() > 0 ? amount.negate() : amount);
                continue;
            }
            Category matched = matchExpenseCategory(
                    environmentId,
                    (String) itemMap.get("category"),
                    (String) itemMap.get("subcategory"));

            items.add(ReceiptDraftItem.builder()
                    .lineType("item")
                    .name(name)
                    .amount(amount)
                    .category(matched != null ? matched.getName() : null)
                    .subcategory((String) itemMap.get("subcategory"))
                    .categoryId(matched != null ? matched.getId() : null)
                    .quantity(quantity)
                    .unitPrice(unitPrice)
                    .categoryConfidence((Integer) itemMap.get("category_confidence"))
                    .categoryReason((String) itemMap.get("category_reason"))
                    .categoryAlt((String) itemMap.get("category_alt"))
                    .subcategoryAlt((String) itemMap.get("subcategory_alt"))
                    .categoryEmoji((String) itemMap.get("category_emoji"))
                    .categoryColor((String) itemMap.get("category_color"))
                    .categoryAltEmoji((String) itemMap.get("category_alt_emoji"))
                    .categoryAltColor((String) itemMap.get("category_alt_color"))
                    .subcategoryEmoji((String) itemMap.get("subcategory_emoji"))
                    .subcategoryAltEmoji((String) itemMap.get("subcategory_alt_emoji"))
                    .build());
        }

        BigDecimal explicitTax = firstAmount(data.get("tax_included"), data.get("tax_amount"));
        BigDecimal explicitDeposit = toBigDecimal(data.get("deposit_amount"));
        BigDecimal explicitDiscount = toBigDecimal(data.get("discount_amount"));
        BigDecimal taxAmount = explicitTax != null && explicitTax.signum() != 0 ? explicitTax.abs() : foldedTax;
        BigDecimal depositAmount = explicitDeposit != null && explicitDeposit.signum() != 0
                ? explicitDeposit.abs()
                : foldedDeposit;
        BigDecimal discountAmount = explicitDiscount != null && explicitDiscount.signum() != 0
                ? explicitDiscount
                : foldedDiscount;
        if (discountAmount.signum() > 0) {
            discountAmount = discountAmount.negate();
        }
        if (depositAmount.signum() != 0) {
            items.add(ReceiptDraftItem.builder()
                    .lineType("deposit")
                    .name("Bottle deposit")
                    .amount(depositAmount)
                    .quantity(BigDecimal.ONE)
                    .unitPrice(depositAmount)
                    .build());
        }
        if (discountAmount.signum() != 0) {
            items.add(ReceiptDraftItem.builder()
                    .lineType("discount")
                    .name("Discount")
                    .amount(discountAmount)
                    .quantity(BigDecimal.ONE)
                    .unitPrice(discountAmount)
                    .build());
        }

        List<String> warnings = new ArrayList<>();
        BigDecimal goodsTotal = toBigDecimal(data.get("goods_total"));
        dropDuplicateProduct(items, goodsTotal, warnings);

        BigDecimal detectedTotal = toBigDecimal(data.get("total_paid"));
        BigDecimal computedTotal = items.stream()
                .map(ReceiptDraftItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalAmount = resolvePaidTotal(goodsTotal, detectedTotal, depositAmount, discountAmount, computedTotal);
        BigDecimal diff = totalAmount.subtract(computedTotal);
        boolean needsReview = diff.abs().compareTo(new BigDecimal("0.01")) > 0;
        if (needsReview) {
            warnings.add("Calculated total differs from detected total. Please review line items.");
        }
        if (depositAmount.signum() == 0 && goodsTotal != null && detectedTotal != null
                && money(detectedTotal).compareTo(money(goodsTotal)) == 0) {
            warnings.add("SUMA PLN was read as the amount paid. Check the bottle deposit under KAUCJA; DO ZAPLATY is usually higher.");
        }
        if (items.isEmpty()) {
            warnings.add("No items were extracted from the receipt.");
        }

        String fileType = isPdf(file) ? "PDF" : "IMAGE";

        return ReceiptAiDraftResponse.builder()
                .merchant((String) data.get("retailer"))
                .merchantType((String) data.get("merchant_type"))
                .receiptDate((String) data.get("date"))
                .totalAmount(totalAmount)
                .taxIncluded(taxAmount.signum() == 0 ? null : taxAmount)
                .computedTotal(computedTotal)
                .detectedTotal(detectedTotal)
                .diffTotal(diff)
                .needsReview(needsReview)
                .currency("PLN")
                .items(items)
                .warnings(warnings)
                .objectKey(objectKey)
                .fileType(fileType)
                .pdfPageCount(isPdf(file) ? 1 : null)
                .status("SUCCESS")
                .build();
    }

    private ReceiptAiDraftResponse storedDraft(String objectKey, MultipartFile file, String warning) {
        return ReceiptAiDraftResponse.builder()
                .objectKey(objectKey)
                .merchant(file.getOriginalFilename())
                .currency("PLN")
                .items(new ArrayList<>())
                .warnings(List.of(warning))
                .fileType(isPdf(file) ? "PDF" : "IMAGE")
                .status("STORED")
                .needsReview(true)
                .build();
    }

    private String buildTaxonomyString(UUID environmentId) {
        List<Category> categories = expenseCategories(environmentId);
        return categories.stream()
                .filter(c -> c.getParentCategory() == null)
                .map(c -> {
                    String subcats = categories.stream()
                            .filter(sc -> sc.isActive() && sc.getParentCategory() != null && sc.getParentCategory().getId().equals(c.getId()))
                            .map(Category::getName)
                            .collect(java.util.stream.Collectors.joining(", "));
                    return "- " + c.getName() + ": " + subcats;
                })
                .collect(java.util.stream.Collectors.joining("\n"));
    }

    private Category matchExpenseCategory(UUID environmentId, String categoryName, String subcategoryName) {
        List<Category> categories = expenseCategories(environmentId);
        Category subcategory = findByExactName(categories, subcategoryName);
        Category category = findByExactName(categories, categoryName);
        if (subcategory != null && (category == null || subcategory.getParentCategory() == null
                || subcategory.getParentCategory().getId().equals(category.getId()))) {
            return subcategory;
        }
        return category;
    }

    private List<Category> expenseCategories(UUID environmentId) {
        return categoryRepository.findAllByEnvironmentId(environmentId).stream()
                .filter(category -> category.isActive() && category.getType() == com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE)
                .toList();
    }

    private static Category findByExactName(List<Category> categories, String name) {
        if (name == null || name.isBlank()) {
            return null;
        }
        String target = name.trim().toLowerCase(Locale.ROOT);
        for (Category category : categories) {
            if (category.getName() != null && category.getName().trim().toLowerCase(Locale.ROOT).equals(target)) {
                return category;
            }
        }
        return null;
    }

    private static void dropDuplicateProduct(List<ReceiptDraftItem> items, BigDecimal goodsTotal, List<String> warnings) {
        if (goodsTotal == null) {
            return;
        }
        BigDecimal productSum = items.stream()
                .filter(item -> "item".equals(item.getLineType()))
                .map(ReceiptDraftItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal gap = money(productSum.subtract(goodsTotal));
        if (gap.compareTo(new BigDecimal("0.01")) <= 0) {
            return;
        }
        int matches = 0;
        ReceiptDraftItem lastMatch = null;
        for (ReceiptDraftItem item : items) {
            if ("item".equals(item.getLineType()) && money(item.getAmount()).compareTo(gap) == 0) {
                matches++;
                lastMatch = item;
            }
        }
        if (matches >= 2 && lastMatch != null) {
            items.remove(lastMatch);
            warnings.add("Removed a duplicated " + gap.toPlainString() + " line so the products match SUMA PLN. That gap is not a discount.");
        }
    }

    private static BigDecimal resolvePaidTotal(
            BigDecimal goodsTotal,
            BigDecimal paid,
            BigDecimal deposit,
            BigDecimal discount,
            BigDecimal computed
    ) {
        if (paid != null && goodsTotal != null
                && money(paid).compareTo(money(goodsTotal)) == 0
                && deposit.signum() != 0) {
            return money(goodsTotal.add(deposit).add(discount));
        }
        if (paid != null) {
            return money(paid);
        }
        if (goodsTotal != null) {
            return money(goodsTotal.add(deposit).add(discount));
        }
        return money(computed);
    }

    private static BigDecimal money(BigDecimal value) {
        return value.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    private static BigDecimal firstAmount(Object preferred, Object fallback) {
        BigDecimal value = toBigDecimal(preferred);
        return value != null ? value : toBigDecimal(fallback);
    }

    private static boolean isSalesBase(String name) {
        return normalizeAdjustmentName(name).contains("sprzedaz opodatkowana");
    }

    private static boolean isTaxSummary(String name) {
        String normalized = normalizeAdjustmentName(name);
        return normalized.contains("suma ptu") || normalized.contains("suma vat");
    }

    private static boolean isTaxName(String name) {
        String normalized = normalizeAdjustmentName(name);
        return normalized.contains("ptu") || normalized.contains("vat") || normalized.equals("tax");
    }

    private static boolean isDepositName(String name) {
        String normalized = normalizeAdjustmentName(name);
        return normalized.contains("kaucj")
                || normalized.contains("opakowan")
                || normalized.contains("butel")
                || normalized.contains("deposit");
    }

    private static boolean isSummaryOnly(String name) {
        return normalizeAdjustmentName(name).contains("suma");
    }

    private static boolean isAdvertisement(String name) {
        String normalized = normalizeAdjustmentName(name);
        return normalized.contains("jush") || normalized.contains("delio") || normalized.contains("pierwsze zamowienie");
    }

    private static boolean isDiscountName(String name) {
        String normalized = normalizeAdjustmentName(name);
        return normalized.contains("rabat")
                || normalized.contains("discount")
                || normalized.contains("bonifikat");
    }

    private static String normalizeAdjustmentName(String name) {
        if (name == null) {
            return "";
        }
        return name.toLowerCase(Locale.ROOT)
                .replace('ż', 'z')
                .replace('ł', 'l')
                .replace('ó', 'o')
                .replace('ą', 'a')
                .replace('ę', 'e')
                .replace('ś', 's')
                .replace('ć', 'c')
                .replace('ń', 'n');
    }

    private static BigDecimal toBigDecimal(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        if (value instanceof Number number) {
            return new BigDecimal(String.valueOf(number));
        }
        String text = String.valueOf(value).trim().replace(',', '.');
        if (text.isEmpty()) {
            return null;
        }
        try {
            return new BigDecimal(text);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    private static boolean isPdf(MultipartFile file) {
        String filename = file.getOriginalFilename();
        String contentType = file.getContentType();
        boolean byContentType = contentType != null && contentType.equalsIgnoreCase("application/pdf");
        boolean byName = filename != null && filename.toLowerCase(Locale.ROOT).endsWith(".pdf");
        return byContentType || byName;
    }
}
