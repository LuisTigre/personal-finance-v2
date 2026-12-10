package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.TagDefinition;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TagDefinitionRepository extends JpaRepository<TagDefinition, String> {
    List<TagDefinition> findAllByEnvironmentIdOrderByLabelAsc(UUID environmentId);

    Optional<TagDefinition> findByEnvironmentIdAndId(UUID environmentId, String id);

    @Query("""
            SELECT t FROM TagDefinition t
            WHERE t.environment.id = :environmentId
              AND LOWER(t.label) = LOWER(:label)
            """)
    Optional<TagDefinition> findByEnvironmentIdAndLabelIgnoreCase(
            @Param("environmentId") UUID environmentId,
            @Param("label") String label
    );
}
