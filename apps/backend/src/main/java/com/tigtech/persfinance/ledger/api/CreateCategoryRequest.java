package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.Category;

import com.tigtech.persfinance.ledger.domain.TransactionType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

@Data
public class CreateCategoryRequest {

    @NotBlank(message = "Category name is required")
    private String name;

    @NotNull(message = "Category type is required")
    private TransactionType type;

    private String emoji;

    private String colorClass;

    private Boolean recurring;

    private BigDecimal budget;

    private UUID parentCategoryId; // Optional parent for subcategories
}
