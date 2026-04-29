package com.tigtech.persfinance.web.dto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class ReceiptDraftItem {
    private String name;
    private BigDecimal amount;
    private String category;
    private String subcategory;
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
