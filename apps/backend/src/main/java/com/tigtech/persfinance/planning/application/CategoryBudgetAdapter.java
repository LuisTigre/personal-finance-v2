package com.tigtech.persfinance.planning.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.ledger.application.CategoryBudgetPort;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Budget side of category management. The code below was moved unchanged
 * from CategoryServiceImpl and DefaultCategoryBootstrapService in the ledger.
 */
@Service
@RequiredArgsConstructor
public class CategoryBudgetAdapter implements CategoryBudgetPort {

    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;

    @Override
    public Map<UUID, BigDecimal> activeLimitsByCategory(UUID environmentId) {
        return budgetDefinitionRepository.findAllByEnvironmentIdAndActiveTrue(environmentId)
            .stream()
            .collect(Collectors.toMap(
                definition -> definition.getCategory().getId(),
                BudgetDefinition::getLimitAmount,
                (left, right) -> right,
                HashMap::new
            ));
    }

    @Override
    public void upsertMonthlyLimit(Environment environment, Category category, BigDecimal budget) {
        if (budget == null) {
            return;
        }

        BigDecimal normalizedBudget = budget.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        String currency = (environment.getBaseCurrency() == null || environment.getBaseCurrency().isBlank())
            ? "PLN"
            : environment.getBaseCurrency();

        BudgetDefinition definition = budgetDefinitionRepository
            .findFirstByEnvironmentIdAndCategoryIdAndActiveTrueOrderByUpdatedAtDesc(environment.getId(), category.getId())
            .orElseGet(() -> BudgetDefinition.builder()
                .environment(environment)
                .category(category)
                .name(category.getName())
                .currency(currency)
                .periodType(BudgetPeriodType.MONTHLY)
                .active(true)
                .build());

        definition.setName(category.getName());
        definition.setCurrency(currency);
        definition.setLimitAmount(normalizedBudget);
        definition.setActive(true);
        budgetDefinitionRepository.save(definition);
    }

    @Override
    public void ensureZeroMonthlyBudget(Environment environment, Category category) {
        // Check if budget already exists
        boolean alreadyExists = budgetDefinitionRepository
            .findFirstByEnvironmentIdAndCategoryIdAndActiveTrueOrderByUpdatedAtDesc(environment.getId(), category.getId())
            .isPresent();

        if (alreadyExists) {
            return;
        }

        String currency = (environment.getBaseCurrency() == null || environment.getBaseCurrency().isBlank())
            ? "PLN"
            : environment.getBaseCurrency();

        BudgetDefinition budget = BudgetDefinition.builder()
            .environment(environment)
            .category(category)
            .name(category.getName())
            .currency(currency)
            .limitAmount(BigDecimal.ZERO)
            .periodType(BudgetPeriodType.MONTHLY)
            .active(true)
            .build();

        budgetDefinitionRepository.save(budget);
    }

    @Override
    public void deleteForCategories(Set<UUID> categoryIds) {
        // Must delete budget_periods first (FK: budget_periods.budget_definition_id → budget_definitions.id).
        List<UUID> budgetDefinitionIds = budgetDefinitionRepository.findAllByCategoryIdIn(categoryIds)
                .stream().map(bd -> bd.getId()).collect(Collectors.toList());
        if (!budgetDefinitionIds.isEmpty()) {
            budgetPeriodRepository.deleteAllByBudgetDefinitionIdIn(budgetDefinitionIds);
        }
        budgetDefinitionRepository.deleteByCategoryIdIn(categoryIds);
    }
}
