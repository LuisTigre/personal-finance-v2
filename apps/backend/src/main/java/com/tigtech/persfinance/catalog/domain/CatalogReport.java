package com.tigtech.persfinance.catalog.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * A user's report that a bank or store in the shared catalogue looks wrong. It keeps the
 * merchant text the bank sent, not the transaction: admins fix the catalogue without
 * seeing anyone's payments.
 */
@Entity
@Table(name = "catalog_reports")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CatalogReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 10)
    private CatalogTargetType targetType;

    @Column(name = "target_id", nullable = false)
    private UUID targetId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CatalogReportReason reason;

    @Column(length = 500)
    private String comment;

    /** Logo the user thinks is right, if they gave one. */
    @Column(name = "suggested_logo_url", length = 512)
    private String suggestedLogoUrl;

    /** Merchant as the bank or receipt gave it on the reported payment, e.g. "ZABKA Z7180 K.1". */
    @Column(name = "merchant_raw", length = 255)
    private String merchantRaw;

    @Column(name = "reported_by", nullable = false)
    private UUID reportedBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Builder.Default
    private CatalogReportStatus status = CatalogReportStatus.OPEN;

    @Column(name = "resolved_by")
    private UUID resolvedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
        if (status == null) status = CatalogReportStatus.OPEN;
    }
}
