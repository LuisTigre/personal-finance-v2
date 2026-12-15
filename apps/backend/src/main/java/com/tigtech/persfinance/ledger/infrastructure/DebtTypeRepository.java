package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.DebtType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DebtTypeRepository extends JpaRepository<DebtType, UUID> {

    List<DebtType> findAllByEnvironmentIdOrderBySortOrderAscNameAsc(UUID environmentId);

    Optional<DebtType> findByIdAndEnvironmentId(UUID id, UUID environmentId);

    boolean existsByEnvironmentIdAndNameIgnoreCase(UUID environmentId, String name);

    boolean existsByEnvironmentIdAndNameIgnoreCaseAndIdNot(UUID environmentId, String name, UUID id);

    boolean existsByEnvironmentId(UUID environmentId);

    void deleteAllByEnvironmentId(UUID environmentId);
}
