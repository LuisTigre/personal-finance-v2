package com.tigtech.persfinance.repository;

import com.tigtech.persfinance.domain.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CategoryRepository extends JpaRepository<Category, UUID> {
    List<Category> findAllByEnvironmentId(UUID environmentId);
}
