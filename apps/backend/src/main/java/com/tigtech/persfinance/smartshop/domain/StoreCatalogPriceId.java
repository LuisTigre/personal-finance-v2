package com.tigtech.persfinance.smartshop.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.*;

import java.io.Serializable;
import java.util.UUID;

@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@EqualsAndHashCode
public class StoreCatalogPriceId implements Serializable {

    @Column(name = "store_id")
    private UUID storeId;

    @Column(name = "catalog_item_id")
    private UUID catalogItemId;
}
