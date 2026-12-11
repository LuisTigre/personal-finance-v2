package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.ledger.domain.TransactionType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
public class CategorySummaryResponse {

    private UUID id;

    private String name;

    private TransactionType type;

    private String emoji;

    private String colorClass;

    private boolean recurring;

    private boolean active;

    private UUID parentCategoryId;

    private BigDecimal budget;

    private Instant createdAt;

    private BigDecimal spent;

    private String outcome;

    private List<MerchantSummaryResponse> merchants;

    private List<CategorySummaryResponse> subcategories;

    private List<MonthlySpentEntry> monthlyHistory;
}