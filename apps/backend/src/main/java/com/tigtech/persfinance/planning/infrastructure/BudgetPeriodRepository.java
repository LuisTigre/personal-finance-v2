package com.tigtech.persfinance.planning.infrastructure;

import com.tigtech.persfinance.planning.domain.BudgetPeriod;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import org.springframework.data.jpa.repository.Modifying;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BudgetPeriodRepository extends JpaRepository<BudgetPeriod, UUID> {

    boolean existsByBudgetDefinitionAndPeriodStartAndPeriodEnd(BudgetDefinition budgetDefinition, LocalDate periodStart, LocalDate periodEnd);

    @Query("SELECT bp FROM BudgetPeriod bp WHERE bp.budgetDefinition.environment.id = :envId AND bp.periodStart <= :date AND bp.periodEnd >= :date")
    List<BudgetPeriod> findActiveByEnvironment(@Param("envId") UUID envId, @Param("date") LocalDate date);

    @Query("SELECT bp FROM BudgetPeriod bp WHERE bp.budgetDefinition.environment.id = :envId AND bp.periodStart >= :from AND bp.periodEnd <= :to")
    List<BudgetPeriod> findPeriodsInEnvironmentInRange(@Param("envId") UUID envId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<BudgetPeriod> findAllByBudgetDefinitionIn(List<BudgetDefinition> budgetDefinitions);

    Optional<BudgetPeriod> findTopByBudgetDefinitionOrderByPeriodStartDesc(BudgetDefinition budgetDefinition);

    @Modifying
    void deleteAllByBudgetDefinitionIdIn(Collection<UUID> budgetDefinitionIds);
}
