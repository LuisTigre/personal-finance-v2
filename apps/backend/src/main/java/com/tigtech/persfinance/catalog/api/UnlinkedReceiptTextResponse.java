package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

/** A store's receipt text no admin linked to a product yet. Text and counts only, no purchases. */
@Data
@Builder
public class UnlinkedReceiptTextResponse {
    private UUID id;
    private UUID storeId;
    private String storeName;
    private String storeCountry;
    private String text;
    /** How many receipt lines printed it. */
    private int seen;
    private Instant lastSeenAt;
}
