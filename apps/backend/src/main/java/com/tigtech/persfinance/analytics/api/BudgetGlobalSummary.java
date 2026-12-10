package com.tigtech.persfinance.analytics.api;

import java.math.BigDecimal;

public record BudgetGlobalSummary(
    BigDecimal totalLimit,
    BigDecimal totalSpent,
    BigDecimal totalRemaining
) {}
