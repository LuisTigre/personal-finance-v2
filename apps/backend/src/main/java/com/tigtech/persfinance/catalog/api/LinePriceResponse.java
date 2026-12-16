package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.UUID;

/** A receipt line of a known product, and where it is cheaper. */
@Data
@Builder
public class LinePriceResponse {
    /** The receipt line (transaction item) id. */
    private UUID lineId;
    private UUID itemId;
    private String productLabel;
    private BigDecimal paidUnitPrice;
    private UUID cheapestStoreId;
    private String cheapestStoreName;
    private BigDecimal cheapestUnitPrice;
    /** Per unit; null when this store was the cheapest known. */
    private BigDecimal saving;
}
