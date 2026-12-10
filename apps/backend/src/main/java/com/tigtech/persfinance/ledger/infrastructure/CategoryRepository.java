package com.tigtech.persfinance.ledger.infrastructure;
import com.tigtech.persfinance.ledger.domain.TransactionType;

import com.tigtech.persfinance.ledger.domain.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CategoryRepository extends JpaRepository<Category, UUID> {
    List<Category> findAllByEnvironmentId(UUID environmentId);

        @Query("""
                        SELECT c FROM Category c
                        WHERE c.environment.id = :environmentId
                            AND LOWER(c.name) = LOWER(:name)
                            AND c.type = :type
                            AND (
                                        (:parentCategoryId IS NULL AND c.parentCategory IS NULL)
                                        OR c.parentCategory.id = :parentCategoryId
                                    )
                        """)
        Optional<Category> findMatchingCategory(
                        @Param("environmentId") UUID environmentId,
                        @Param("name") String name,
                        @Param("type") com.tigtech.persfinance.ledger.domain.TransactionType type,
                        @Param("parentCategoryId") UUID parentCategoryId
        );
}
