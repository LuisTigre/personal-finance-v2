package com.tigtech.persfinance.analytics.api;

import java.math.BigDecimal;
import java.util.List;

public record DashboardBudgetsResponse(
    BudgetGlobalSummary summary,
    List<BudgetDetailDto> budgets
) {}
