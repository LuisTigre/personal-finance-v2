package com.tigtech.persfinance.ledger.domain;
import com.tigtech.persfinance.identity.domain.Environment;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "tags")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TagDefinition {

    @Id
    @Column(nullable = false, length = 80)
    private String id;

    @Column(nullable = false, length = 120)
    private String label;

    @Column(name = "color_class")
    private String colorClass;

    @Column(name = "dot_color")
    private String dotColor;

    @Column(length = 16)
    private String hex;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    private Environment environment;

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
