package com.tigtech.persfinance.repository;

import com.tigtech.persfinance.domain.Environment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface EnvironmentRepository extends JpaRepository<Environment, UUID> {
    List<Environment> findAllByOwnerId(UUID ownerId);
}
