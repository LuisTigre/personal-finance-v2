package com.tigtech.persfinance.receipts.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

@Data
@Builder
public class ReceiptDraftItem {
    /** item, tax, or discount. Tax and discount may be negative. */
    private String lineType;
    private String name;
    private BigDecimal amount;
    private String category;
    private String subcategory;
    private UUID categoryId;
    private BigDecimal quantity;
    private BigDecimal unitPrice;
    private Integer categoryConfidence;
    private String categoryReason;
    private String categoryAlt;
    private String subcategoryAlt;
    private String categoryEmoji;
    private String categoryColor;
    private String categoryAltEmoji;
    private String categoryAltColor;
    private String subcategoryEmoji;
    private String subcategoryAltEmoji;
}
