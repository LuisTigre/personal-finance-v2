package com.tigtech.persfinance.web.dto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpdateTransactionDetailsRequest {
    private String description;
    private BigDecimal amount;
}
