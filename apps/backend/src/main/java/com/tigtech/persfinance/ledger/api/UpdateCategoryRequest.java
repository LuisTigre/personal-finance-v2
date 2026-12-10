package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.ledger.domain.TransactionType;
import lombok.Data;

import java.math.BigDecimal;

@Data
public class UpdateCategoryRequest {

    private String name;

    private String emoji;

    private String colorClass;

    private Boolean recurring;

    private TransactionType type;

    private BigDecimal budget;
}
