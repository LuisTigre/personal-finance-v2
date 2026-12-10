package com.tigtech.persfinance.identity.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "environment_invitations",
        uniqueConstraints = @UniqueConstraint(columnNames = {"environment_id", "invited_email"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EnvironmentInvitation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    private Environment environment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invited_by_user_id", nullable = false)
    private User invitedBy;

    @Column(name = "invited_email", nullable = false)
    private String invitedEmail;

    @Column(name = "token", nullable = false, unique = true)
    @Builder.Default
    private String token = UUID.randomUUID().toString();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private EnvironmentInvitationStatus status = EnvironmentInvitationStatus.PENDING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private EnvironmentRole role = EnvironmentRole.WRITE;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    @Column(name = "expires_at")
    @Builder.Default
    private Instant expiresAt = Instant.now().plusSeconds(7 * 24 * 60 * 60); // 7 days

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
        if (token == null) token = UUID.randomUUID().toString();
        if (status == null) status = EnvironmentInvitationStatus.PENDING;
        if (role == null) role = EnvironmentRole.WRITE;
        if (expiresAt == null) expiresAt = Instant.now().plusSeconds(7 * 24 * 60 * 60);
    }
}
