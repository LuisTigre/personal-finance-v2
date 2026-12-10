package com.tigtech.persfinance.analytics.api;

import com.tigtech.persfinance.ledger.api.TransactionType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
public class CategoryResponse {

    private UUID id;

    private String name;

    private TransactionType type;

    private String emoji;

    private String colorClass;

    private boolean recurring;

    private boolean active;

    private UUID parentCategoryId;

    private BigDecimal budget;

    private Set<CategoryResponse> subcategories;
}
