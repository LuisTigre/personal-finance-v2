package com.tigtech.persfinance.ledger.domain;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.User;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * What kind of debt a debt account is (Personal, Mortgage, ...), so debts can be
 * grouped and filtered. Each environment has its own list, seeded with defaults
 * and editable by its admins. A debt account points to at most one type.
 */
@Entity
@Table(name = "debt_types")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebtType {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Environment environment;

    @Column(nullable = false, length = 60)
    private String name;

    @Column(length = 16)
    private String emoji;

    @Column(name = "sort_order", nullable = false)
    @Builder.Default
    private int sortOrder = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_id")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_id")
    private User updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at")
    @Builder.Default
    private Instant updatedAt = Instant.now();

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
        if (updatedAt == null) updatedAt = Instant.now();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = Instant.now();
    }
}
