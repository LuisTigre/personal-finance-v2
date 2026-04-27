package com.tigtech.persfinance.service.impl;

import com.fasterxml.jackson.annotation.JsonProperty;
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
import java.util.List;
import java.util.Locale;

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

    @Value("${app.receipts.ai.enabled:true}")
    private boolean aiEnabled;

    @Value("${app.receipts.ai.base-url:http://localhost:8000}")
    private String aiBaseUrl;

    @Value("${app.receipts.ai.timeout-ms:120000}")
    private long timeoutMs;

    @Value("${app.receipts.ai.poll-interval-ms:1500}")
    private long pollIntervalMs;

    public ReceiptAiExtractionService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    public ReceiptAiDraftResponse extract(MultipartFile file) throws IOException {
        if (!aiEnabled) {
            throw new IllegalStateException("AI receipt service is disabled by configuration.");
        }

        int receiptId = submitJob(file);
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
                    .quantity(quantity)
                    .unitPrice(unitPrice)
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

    private int submitJob(MultipartFile file) throws IOException {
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
    }
}
