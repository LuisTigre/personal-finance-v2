package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "store_catalog_prices")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StoreCatalogPrice {

    @EmbeddedId
    private StoreCatalogPriceId id;

    @Column(name = "shelf_price", nullable = false, precision = 38, scale = 2)
    private BigDecimal shelfPrice;
}
