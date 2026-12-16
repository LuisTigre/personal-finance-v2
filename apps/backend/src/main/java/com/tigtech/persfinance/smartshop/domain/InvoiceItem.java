package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "invoice_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvoiceItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "invoice_id", nullable = false)
    private Invoice invoice;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "catalog_item_id")
    private CatalogItem catalogItem;

    @Column(name = "paid_price", nullable = false, precision = 38, scale = 2)
    private BigDecimal paidPrice;

    /** The receipt line (a child transaction) this purchase came from. */
    @Column(name = "transaction_id")
    private UUID transactionId;

    @Column(precision = 38, scale = 3)
    private BigDecimal quantity;
}
