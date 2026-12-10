package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.util.UUID;

@Entity
@Table(name = "catalog_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CatalogItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "canonical_product_id", nullable = false)
    private CanonicalProduct canonicalProduct;

    private String brand;

    @Column(length = 32)
    private String acronym;

    @Column(name = "package_size", length = 64)
    private String packageSize;

    @Column(length = 64)
    private String barcode;
}
