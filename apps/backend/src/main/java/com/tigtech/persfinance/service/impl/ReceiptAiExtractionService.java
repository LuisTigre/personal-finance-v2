package com.tigtech.persfinance.service.impl;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.repository.CategoryRepository;
import com.tigtech.persfinance.web.dto.ReceiptAiDraftResponse;
import com.tigtech.persfinance.web.dto.ReceiptDraftItem;
import lombok.Data;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Calls the Python AI receipt-extraction microservice (Ollama-backed)
 * to turn an uploaded receipt image / PDF into structured items.
 *
 * This is the only receipt extraction backend; there is no local OCR.
 */
@Service
@Slf4j
public class ReceiptAiExtractionService {

    private final RestTemplate restTemplate;
    private final CategoryRepository categoryRepository;

    @Value("${app.receipts.ai.enabled:true}")
    private boolean aiEnabled;

    @Value("${app.receipts.ai.base-url:http://localhost:8000}")
    private String aiBaseUrl;

    @Value("${app.receipts.ai.timeout-ms:120000}")
    private long timeoutMs;

    @Value("${app.receipts.ai.poll-interval-ms:1500}")
    private long pollIntervalMs;

    public ReceiptAiExtractionService(
            RestTemplate restTemplate,
            CategoryRepository categoryRepository
    ) {
        this.restTemplate = restTemplate;
        this.categoryRepository = categoryRepository;
    }

    public ReceiptAiDraftResponse extract(UUID environmentId, MultipartFile file) throws IOException {
        if (!aiEnabled) {
            throw new IllegalStateException("AI receipt service is disabled by configuration.");
        }

        int receiptId = submitJob(environmentId, file);
        ReceiptAiStatusResponse status = waitForResult(receiptId);
        List<ReceiptAiItemResponse> aiItems = fetchItems(receiptId);

        List<ReceiptDraftItem> items = new ArrayList<>();
        for (ReceiptAiItemResponse item : aiItems) {
            BigDecimal quantity = toBigDecimal(item.quantity);
            BigDecimal unitPrice = toBigDecimal(item.unitPrice);
            BigDecimal amount = toBigDecimal(item.finalTotal);
            if (amount == null) {
                amount = toBigDecimal(item.total);
            }
            if (amount == null && quantity != null && unitPrice != null) {
                amount = quantity.multiply(unitPrice);
            }
            if (amount == null) {
                amount = BigDecimal.ZERO;
            }

            String name = firstNonBlank(item.productEn, item.productPl, "Uncategorized item");

            items.add(ReceiptDraftItem.builder()
                    .name(name)
                    .amount(amount)
                    .category(item.category)
                    .subcategory(item.subcategory)
                    .quantity(quantity)
                    .unitPrice(unitPrice)
                    .categoryConfidence(item.categoryConfidence)
                    .categoryReason(item.categoryReason)
                    .categoryAlt(item.categoryAlt)
                    .subcategoryAlt(item.subcategoryAlt)
                    .categoryEmoji(item.categoryEmoji)
                    .categoryColor(item.categoryColor)
                    .categoryAltEmoji(item.categoryAltEmoji)
                    .categoryAltColor(item.categoryAltColor)
                    .subcategoryEmoji(item.subcategoryEmoji)
                    .subcategoryAltEmoji(item.subcategoryAltEmoji)
                    .build());
        }

        BigDecimal detectedTotal = toBigDecimal(status.totalPaid);
        BigDecimal computedTotal = items.stream()
                .map(ReceiptDraftItem::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal totalAmount = detectedTotal != null ? detectedTotal : computedTotal;
        BigDecimal diff = detectedTotal == null ? BigDecimal.ZERO : detectedTotal.subtract(computedTotal);
        boolean needsReview = detectedTotal != null && diff.abs().compareTo(new BigDecimal("0.01")) > 0;

        List<String> warnings = new ArrayList<>();
        if (needsReview) {
            warnings.add("Calculated total differs from detected total. Please review line items.");
        }
        if (items.isEmpty()) {
            warnings.add("No items were extracted from the receipt.");
        }

        String fileType = isPdf(file) ? "PDF" : "IMAGE";

        return ReceiptAiDraftResponse.builder()
                .merchant(status.retailer)
                .merchantType(status.merchantType)
            .receiptDate(status.receiptDate)
                .totalAmount(totalAmount)
                .computedTotal(computedTotal)
                .detectedTotal(detectedTotal)
                .diffTotal(diff)
                .needsReview(needsReview)
                .currency("PLN")
                .items(items)
                .warnings(warnings)
                .fileType(fileType)
                .pdfPageCount(isPdf(file) ? 1 : null)
                .status("SUCCESS")
                .build();
    }

    private int submitJob(UUID environmentId, MultipartFile file) throws IOException {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.MULTIPART_FORM_DATA);

        ByteArrayResource fileResource = new ByteArrayResource(file.getBytes()) {
            @Override
            public String getFilename() {
                return file.getOriginalFilename();
            }
        };

        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("file", fileResource);
        body.add("taxonomy", buildTaxonomyJson(environmentId));
        body.add("environment_id", environmentId.toString());

        HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);
        ResponseEntity<ReceiptAiJobResponse> response = restTemplate.exchange(
                aiBaseUrl + "/receipts",
                HttpMethod.POST,
                requestEntity,
                ReceiptAiJobResponse.class
        );

        ReceiptAiJobResponse job = response.getBody();
        if (job == null || job.receiptId == null) {
            throw new IllegalStateException("AI receipt service returned an invalid job response.");
        }

        return job.receiptId;
    }

    private String buildTaxonomyJson(UUID environmentId) {
        List<Category> allCategories = categoryRepository.findAllByEnvironmentId(environmentId);

        Map<UUID, TaxonomyItem> roots = new HashMap<>();
        for (Category category : allCategories) {
            if (!category.isActive() || category.getParentCategory() != null) {
                continue;
            }
            roots.put(category.getId(), new TaxonomyItem(category.getName(), new ArrayList<>()));
        }

        for (Category category : allCategories) {
            if (!category.isActive() || category.getParentCategory() == null) {
                continue;
            }

            UUID parentId = category.getParentCategory().getId();
            TaxonomyItem parent = roots.get(parentId);
            if (parent != null) {
                parent.subcategories().add(category.getName());
            }
        }

        List<TaxonomyItem> taxonomy = roots.values().stream()
                .peek(item -> item.subcategories().sort(String::compareToIgnoreCase))
                .sorted(Comparator.comparing(TaxonomyItem::name, String.CASE_INSENSITIVE_ORDER))
                .toList();

        return toTaxonomyJson(taxonomy);
    }

    private static String toTaxonomyJson(List<TaxonomyItem> taxonomy) {
        StringBuilder json = new StringBuilder("[");
        for (int i = 0; i < taxonomy.size(); i++) {
            TaxonomyItem item = taxonomy.get(i);
            if (i > 0) {
                json.append(',');
            }
            json.append("{\"name\":\"")
                    .append(escapeJson(item.name()))
                    .append("\",\"subcategories\":[");

            List<String> subcategories = item.subcategories();
            for (int j = 0; j < subcategories.size(); j++) {
                if (j > 0) {
                    json.append(',');
                }
                json.append('"').append(escapeJson(subcategories.get(j))).append('"');
            }

            json.append("]}");
        }
        json.append(']');
        return json.toString();
    }

    private static String escapeJson(String value) {
        if (value == null) {
            return "";
        }

        StringBuilder escaped = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            switch (c) {
                case '"' -> escaped.append("\\\"");
                case '\\' -> escaped.append("\\\\");
                case '\b' -> escaped.append("\\b");
                case '\f' -> escaped.append("\\f");
                case '\n' -> escaped.append("\\n");
                case '\r' -> escaped.append("\\r");
                case '\t' -> escaped.append("\\t");
                default -> {
                    if (c < 0x20) {
                        escaped.append(String.format("\\u%04x", (int) c));
                    } else {
                        escaped.append(c);
                    }
                }
            }
        }
        return escaped.toString();
    }

    private ReceiptAiStatusResponse waitForResult(int receiptId) {
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < deadline) {
            ResponseEntity<ReceiptAiStatusResponse> response = restTemplate.exchange(
                    aiBaseUrl + "/receipts/" + receiptId,
                    HttpMethod.GET,
                    null,
                    ReceiptAiStatusResponse.class
            );

            ReceiptAiStatusResponse status = response.getBody();
            if (status == null) {
                throw new IllegalStateException("AI receipt service returned an empty status response.");
            }

            String normalizedStatus = status.status == null
                    ? ""
                    : status.status.trim().toLowerCase(Locale.ROOT);

            if ("done".equals(normalizedStatus)) {
                return status;
            }
            if ("error".equals(normalizedStatus) || "failed".equals(normalizedStatus)) {
                throw new IllegalStateException(firstNonBlank(status.errorMessage, "AI receipt service failed."));
            }

            sleepSafely(Duration.ofMillis(pollIntervalMs));
        }

        throw new IllegalStateException("AI receipt service timed out while processing the receipt.");
    }

    private List<ReceiptAiItemResponse> fetchItems(int receiptId) {
        ResponseEntity<ReceiptAiItemResponse[]> response = restTemplate.exchange(
                aiBaseUrl + "/receipts/" + receiptId + "/items",
                HttpMethod.GET,
                null,
                ReceiptAiItemResponse[].class
        );

        ReceiptAiItemResponse[] body = response.getBody();
        if (body == null) {
            return List.of();
        }
        return List.of(body);
    }

    private static void sleepSafely(Duration duration) {
        try {
            Thread.sleep(duration.toMillis());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while waiting for AI receipt response.", ex);
        }
    }

    private static BigDecimal toBigDecimal(Number value) {
        if (value == null) {
            return null;
        }
        return new BigDecimal(String.valueOf(value));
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

    @Data
    private static class ReceiptAiJobResponse {
        @JsonProperty("receipt_id")
        private Integer receiptId;
        private String status;
    }

    @Data
    private static class ReceiptAiStatusResponse {
        private Integer id;
        private String status;
        private String retailer;
        @JsonProperty("receipt_date")
        private String receiptDate;
        @JsonProperty("merchant_type")
        private String merchantType;
        @JsonProperty("total_paid")
        private Number totalPaid;
        @JsonProperty("error_message")
        private String errorMessage;
    }

    @Data
    private static class ReceiptAiItemResponse {
        @JsonProperty("product_pl")
        private String productPl;
        @JsonProperty("product_en")
        private String productEn;
        private Number quantity;
        @JsonProperty("unit_price")
        private Number unitPrice;
        private Number total;
        @JsonProperty("final_total")
        private Number finalTotal;
        private String category;
        @JsonProperty("subcategory")
        private String subcategory;
        @JsonProperty("category_confidence")
        private Integer categoryConfidence;
        @JsonProperty("category_reason")
        private String categoryReason;
        @JsonProperty("category_alt")
        private String categoryAlt;
        @JsonProperty("subcategory_alt")
        private String subcategoryAlt;
        @JsonProperty("category_emoji")
        private String categoryEmoji;
        @JsonProperty("category_color")
        private String categoryColor;
        @JsonProperty("category_alt_emoji")
        private String categoryAltEmoji;
        @JsonProperty("category_alt_color")
        private String categoryAltColor;
        @JsonProperty("subcategory_emoji")
        private String subcategoryEmoji;
        @JsonProperty("subcategory_alt_emoji")
        private String subcategoryAltEmoji;
    }

    private record TaxonomyItem(String name, List<String> subcategories) {}
}
