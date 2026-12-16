package com.tigtech.persfinance.catalog.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** A country the app serves. Stores and banks keep its two-letter code. */
@Entity
@Table(name = "countries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Country {

    /** ISO 3166 two-letter code, e.g. AO. */
    @Id
    @Column(length = 2)
    private String code;

    @Column(nullable = false, length = 80)
    private String name;

    /** ISO 4217 three-letter code, e.g. AOA. A new bank in this country starts with it. */
    @Column(length = 3)
    private String currency;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
