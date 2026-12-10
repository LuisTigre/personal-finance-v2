package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.ledger.domain.Category;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What category management in the ledger needs from budgets.
 * Owned by the ledger and implemented by the planning module, so the
 * ledger never depends on planning. Calls run in the caller's transaction.
 */
public interface CategoryBudgetPort {

    /**
     * Limit of each active budget in the environment, keyed by category id.
     */
    Map<UUID, BigDecimal> activeLimitsByCategory(UUID environmentId);

    /**
     * Creates or updates the monthly budget of a category with the given limit.
     * A null limit leaves the budget as it is.
     */
    void upsertMonthlyLimit(Environment environment, Category category, BigDecimal limit);

    /**
     * Creates a monthly budget with a zero limit when the category has no active one.
     */
    void ensureZeroMonthlyBudget(Environment environment, Category category);

    /**
     * Deletes the budgets of these categories, with their periods.
     */
    void deleteForCategories(Set<UUID> categoryIds);
}
