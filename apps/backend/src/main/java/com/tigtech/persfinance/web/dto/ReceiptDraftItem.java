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
    private BigDecimal quantity;
    private BigDecimal unitPrice;
}
