package com.tigtech.persfinance.repository;

import com.tigtech.persfinance.domain.EnvironmentInvitation;
import com.tigtech.persfinance.domain.EnvironmentInvitationStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EnvironmentInvitationRepository extends JpaRepository<EnvironmentInvitation, UUID> {
    List<EnvironmentInvitation> findAllByEnvironmentIdOrderByCreatedAtDesc(UUID environmentId);
    List<EnvironmentInvitation> findAllByInvitedEmailIgnoreCaseAndStatus(String email, EnvironmentInvitationStatus status);
    Optional<EnvironmentInvitation> findByToken(String token);
    Optional<EnvironmentInvitation> findByEnvironmentIdAndInvitedEmailIgnoreCase(UUID environmentId, String email);
}
