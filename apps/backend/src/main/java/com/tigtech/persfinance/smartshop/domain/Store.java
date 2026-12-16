package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "stores")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Store {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "external_id", nullable = false, unique = true, length = 64)
    private String externalId;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(length = 32)
    private String acronym;

    @Column(length = 2)
    private String country;

    @Column(name = "tax_id", unique = true, length = 32)
    private String taxId;

    @Column(name = "primary_color", length = 7)
    private String primaryColor;

    @Column(name = "secondary_color", length = 7)
    private String secondaryColor;

    @Column(name = "logo_url", length = 512)
    private String logoUrl;

    /** Checked by an admin. A verified name, badge, colours and logo can only be changed by an admin. */
    @Column(nullable = false)
    @org.hibernate.annotations.ColumnDefault("false")
    @Builder.Default
    private boolean verified = false;

    /** Admin who verified it. */
    @Column(name = "verified_by")
    private UUID verifiedBy;

    @Column(name = "verified_at")
    private java.time.Instant verifiedAt;

    /** When the name, badge, colours or logo last changed. Admins review recent changes first. */
    @Column(name = "updated_at")
    private java.time.Instant updatedAt;
}
