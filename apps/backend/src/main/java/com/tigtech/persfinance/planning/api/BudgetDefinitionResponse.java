package com.tigtech.persfinance.planning.api;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Data
@Builder
public class BudgetDefinitionResponse {
    private UUID id;
    private String name;
    private UUID categoryId;
    private String categoryName;
    private String categoryEmoji;
    private String categoryColor;
    private String currency;
    private BudgetPeriodType periodType;
    private BigDecimal limitAmount;
    private LocalDate customStartDate;
    private LocalDate customEndDate;
    private boolean active;
}
