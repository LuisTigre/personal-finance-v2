package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.util.List;
import java.util.UUID;

/** A canonical product (e.g. Milk) with its items (brand and size) and receipt texts. */
@Data
@Builder
public class ProductAdminResponse {
    private UUID id;
    private String externalId;
    private String fullName;
    private String acronym;
    private String country;
    /** KG, L or UNIT: what prices are compared by. */
    private String baseUnit;
    /** Everyday need, e.g. milk or bread. */
    private boolean essential;
    private String logoUrl;
    private String primaryColor;
    private List<Item> items;

    @Data
    @Builder
    public static class Item {
        private UUID id;
        private String brand;
        private String packageSize;
        private String acronym;
        private String barcode;
        /** Receipt lines linked to this item. Counts only. */
        private long purchases;
        private List<ReceiptText> receiptTexts;
    }

    /** How a store prints this item on its receipts. */
    @Data
    @Builder
    public static class ReceiptText {
        private UUID id;
        private UUID storeId;
        private String storeName;
        private String text;
        /** How many receipt lines printed it. Counts only. */
        private int seen;
    }
}
