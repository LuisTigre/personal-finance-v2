package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "canonical_products")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CanonicalProduct {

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

    @Column(name = "primary_color", length = 7)
    private String primaryColor;

    @Column(name = "secondary_color", length = 7)
    private String secondaryColor;

    @Column(name = "logo_url", length = 512)
    private String logoUrl;

    @Enumerated(EnumType.STRING)
    @Column(name = "base_unit", nullable = false, length = 8)
    private BaseUnit baseUnit;

    @Column(nullable = false)
    @Builder.Default
    private boolean essential = false;
}
