package com.tigtech.persfinance.identity.infrastructure;

import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EnvironmentMemberRepository extends JpaRepository<EnvironmentMember, UUID> {
    List<EnvironmentMember> findAllByEnvironmentId(UUID environmentId);
    List<EnvironmentMember> findAllByUserId(UUID userId);
    Optional<EnvironmentMember> findByEnvironmentIdAndUserId(UUID environmentId, UUID userId);
    void deleteAllByEnvironmentId(UUID environmentId);
}
