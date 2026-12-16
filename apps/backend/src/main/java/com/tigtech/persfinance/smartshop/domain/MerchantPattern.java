package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * An admin's rule: a merchant text that starts with or contains these words is this store,
 * e.g. "ZABKA" in PL is Żabka. Plain words, not regular expressions, so a rule can't stall
 * matching. Applies to every user.
 */
@Entity
@Table(name = "merchant_patterns")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MerchantPattern {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    /** Words to find in the merchant text, compared without case or accents. */
    @Column(nullable = false, length = 120)
    private String pattern;

    /** Two-letter country the rule is for. Null: every country. */
    @Column(length = 2)
    private String country;

    /** Higher wins when two rules of the same length match. */
    @Column(nullable = false)
    @org.hibernate.annotations.ColumnDefault("0")
    @Builder.Default
    private int priority = 0;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();
}
