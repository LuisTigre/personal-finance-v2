package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

/**
 * Draft response returned by the AI receipt extraction pipeline.
 * The receipt scan flow is AI-driven (no local OCR), so the shape
 * intentionally exposes only the structured items + totals the model
 * extracted, plus validation metadata.
 */
@Data
@Builder
public class ReceiptAiDraftResponse {
    private String merchant;
    private String merchantType;  // supermarket, pharmacy, fuel_station, restaurant, etc.
    private String receiptDate;
    private BigDecimal totalAmount;
    /** VAT already included in product prices. Not added to the amount paid. */
    private BigDecimal taxIncluded;
    private String currency;
    private List<ReceiptDraftItem> items;
    private List<String> warnings;

    // Metadata
    private String objectKey;
    private String fileType;
    private Integer pdfPageCount;
    private String status;

    // Validation
    private boolean needsReview;
    private BigDecimal computedTotal;
    private BigDecimal detectedTotal;
    private BigDecimal diffTotal;
}
