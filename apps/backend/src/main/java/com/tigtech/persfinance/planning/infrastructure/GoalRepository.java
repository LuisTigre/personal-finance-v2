package com.tigtech.persfinance.planning.infrastructure;

import com.tigtech.persfinance.planning.domain.Goal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GoalRepository extends JpaRepository<Goal, UUID> {
    List<Goal> findAllByEnvironment_Id(UUID environmentId);
}
