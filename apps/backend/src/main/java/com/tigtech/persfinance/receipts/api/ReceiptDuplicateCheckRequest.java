package com.tigtech.persfinance.receipts.api;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class ReceiptDuplicateCheckRequest {

    @NotBlank
    private String merchant;

    @NotBlank
    private String receiptDate;

    private BigDecimal totalAmount;
}
