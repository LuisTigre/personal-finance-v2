package com.tigtech.persfinance.planning.application;

import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriod;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import com.tigtech.persfinance.shared.events.EnvironmentBaseCurrencyChangedEvent;
import com.tigtech.persfinance.shared.events.EnvironmentDeletionRequestedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Planning work that identity used to call directly. Listeners are synchronous
 * and run inside the publisher's transaction, as the direct calls did.
 */
@Component
@RequiredArgsConstructor
public class PlanningEnvironmentListener {

    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;

    @EventListener
    @Order(EnvironmentDeletionRequestedEvent.ORDER_BUDGETS)
    public void deleteBudgets(EnvironmentDeletionRequestedEvent event) {
        List<BudgetDefinition> budgetDefinitions = budgetDefinitionRepository.findAllByEnvironmentId(event.environmentId());
        if (!budgetDefinitions.isEmpty()) {
            List<BudgetPeriod> budgetPeriods = budgetPeriodRepository.findAllByBudgetDefinitionIn(budgetDefinitions);
            if (!budgetPeriods.isEmpty()) {
                budgetPeriodRepository.deleteAll(budgetPeriods);
            }
            budgetDefinitionRepository.deleteAll(budgetDefinitions);
        }
    }

    @EventListener
    public void onBaseCurrencyChanged(EnvironmentBaseCurrencyChangedEvent event) {
        var definitions = budgetDefinitionRepository.findAllByEnvironmentId(event.environmentId());
        for (var definition : definitions) {
            definition.setCurrency(event.newBaseCurrency());
        }
        budgetDefinitionRepository.saveAll(definitions);
    }
}
