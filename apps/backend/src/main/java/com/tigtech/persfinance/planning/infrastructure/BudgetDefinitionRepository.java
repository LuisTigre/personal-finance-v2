package com.tigtech.persfinance.planning.infrastructure;

import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BudgetDefinitionRepository extends JpaRepository<BudgetDefinition, UUID> {
    List<BudgetDefinition> findAllByEnvironmentId(UUID environmentId);
    List<BudgetDefinition> findAllByEnvironmentIdAndActiveTrue(UUID environmentId);
    Optional<BudgetDefinition> findFirstByEnvironmentIdAndCategoryIdAndActiveTrueOrderByUpdatedAtDesc(UUID environmentId, UUID categoryId);
    boolean existsByCategoryIdIn(Collection<UUID> categoryIds);
    List<BudgetDefinition> findAllByCategoryIdIn(Collection<UUID> categoryIds);
    void deleteByCategoryIdIn(Collection<UUID> categoryIds);
}
