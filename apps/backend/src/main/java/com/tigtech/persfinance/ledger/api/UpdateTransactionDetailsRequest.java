package com.tigtech.persfinance.ledger.api;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpdateTransactionDetailsRequest {
    private String description;
    private BigDecimal amount;
}
