package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.RecurringItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RecurringItemRepository extends JpaRepository<RecurringItem, UUID> {

    List<RecurringItem> findAllByEnvironmentIdOrderByNextDateAsc(UUID environmentId);

    Optional<RecurringItem> findByIdAndEnvironmentId(UUID id, UUID environmentId);
}
