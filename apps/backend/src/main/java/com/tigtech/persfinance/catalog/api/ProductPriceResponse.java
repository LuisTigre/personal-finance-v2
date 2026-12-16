package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * A product the workspace bought, what it paid last, and the price at each store. Other workspaces'
 * purchases only ever appear as a typical price, and only when enough of them bought it there.
 */
@Data
@Builder
public class ProductPriceResponse {
    private UUID itemId;
    private String productName;
    private String brand;
    private String packageSize;
    /** KG, L or UNIT. */
    private String baseUnit;
    private String currency;
    /** How many times this workspace bought it. */
    private int purchases;
    private BigDecimal lastUnitPrice;
    private UUID lastStoreId;
    private String lastStoreName;
    private Instant lastDate;
    private UUID cheapestStoreId;
    private String cheapestStoreName;
    private BigDecimal cheapestUnitPrice;
    /** What it would have saved per unit at the cheapest store; null when the last store was cheapest. */
    private BigDecimal saving;
    /** Stores with a known price, cheapest first. */
    private List<StorePrice> stores;

    @Data
    @Builder
    public static class StorePrice {
        private UUID storeId;
        private String storeName;
        private String acronym;
        private String logoUrl;
        private String primaryColor;
        /** What this workspace paid there last, per unit. */
        private BigDecimal yourUnitPrice;
        private Instant yourLastDate;
        /** Typical price other workspaces paid there in the last 90 days, per unit. */
        private BigDecimal othersUnitPrice;
        /** The lower of the two: this store's price for comparing. */
        private BigDecimal unitPrice;
    }
}
