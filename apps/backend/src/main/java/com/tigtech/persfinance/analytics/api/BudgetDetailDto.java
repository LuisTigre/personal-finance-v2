package com.tigtech.persfinance.analytics.api;

import java.math.BigDecimal;
import java.util.UUID;

public record BudgetDetailDto(
    UUID id,
    String name,
    String category,
    String periodLabel,
    BigDecimal limit,
    BigDecimal spent,
    BigDecimal remaining,
    BigDecimal usagePct
) {}
