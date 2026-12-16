package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(
        name = "product_aliases",
        uniqueConstraints = @UniqueConstraint(
                name = "uq_product_aliases_store_text",
                columnNames = {"store_id", "raw_receipt_text"}
        )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProductAlias {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "store_id", nullable = false)
    private Store store;

    @Column(name = "raw_receipt_text", nullable = false, length = 512)
    private String rawReceiptText;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "catalog_item_id")
    private CatalogItem catalogItem;

    @Column(precision = 6, scale = 5)
    private BigDecimal confidence;

    @Column(name = "needs_review", nullable = false)
    @Builder.Default
    private boolean needsReview = false;

    /** How many receipt lines printed this text. Counts only. */
    @Column(name = "seen_count", nullable = false)
    @org.hibernate.annotations.ColumnDefault("0")
    @Builder.Default
    private int seenCount = 0;

    @Column(name = "last_seen_at")
    private java.time.Instant lastSeenAt;
}
