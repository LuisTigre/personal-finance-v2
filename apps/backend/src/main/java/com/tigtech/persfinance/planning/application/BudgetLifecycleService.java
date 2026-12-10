package com.tigtech.persfinance.planning.application;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;

import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriod;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.identity.domain.Environment;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class BudgetLifecycleService {

    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;

    @Transactional
    public void ensureCurrentPeriodsExist(UUID environmentId) {
        List<BudgetDefinition> definitions = budgetDefinitionRepository.findAllByEnvironmentIdAndActiveTrue(environmentId);
        LocalDate today = LocalDate.now();

        for (BudgetDefinition def : definitions) {
            createPeriodIfNeeded(def, today);
        }
    }

    @Scheduled(cron = "0 0 2 * * ?") // Daily at 2 AM
    @Transactional
    public void ensureAllActivePeriodsExist() {
        log.info("Running scheduled budget period generation...");
        List<BudgetDefinition> definitions = budgetDefinitionRepository.findAll().stream()
                .filter(BudgetDefinition::isActive)
                .toList();
        
        LocalDate today = LocalDate.now();

        for (BudgetDefinition def : definitions) {
            createPeriodIfNeeded(def, today);
        }
        log.info("Finished scheduled budget period generation.");
    }

    private void createPeriodIfNeeded(BudgetDefinition def, LocalDate refDate) {
        LocalDate start;
        LocalDate end;

        if (def.getPeriodType() == BudgetPeriodType.MONTHLY) {
            start = refDate.with(TemporalAdjusters.firstDayOfMonth());
            end = refDate.with(TemporalAdjusters.lastDayOfMonth());
        } else if (def.getPeriodType() == BudgetPeriodType.WEEKLY) {
            start = refDate.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            end = refDate.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        } else if (def.getPeriodType() == BudgetPeriodType.CUSTOM_RANGE) {
            if (def.getCustomStartDate() == null || def.getCustomEndDate() == null) {
                return;
            }
            start = def.getCustomStartDate();
            end = def.getCustomEndDate();
        } else {
            return;
        }

        if (!budgetPeriodRepository.existsByBudgetDefinitionAndPeriodStartAndPeriodEnd(def, start, end)) {
            BudgetPeriod period = BudgetPeriod.builder()
                    .budgetDefinition(def)
                    .periodStart(start)
                    .periodEnd(end)
                    .limitAmount(def.getLimitAmount())
                    .build();
            budgetPeriodRepository.save(period);
            log.info("Created budget period for definition {} [{} - {}]", def.getId(), start, end);
        }
    }
}
