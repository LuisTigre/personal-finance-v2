package com.tigtech.persfinance.catalog.api;

import lombok.Builder;
import lombok.Data;

/** Counts only: admins never see whose payments were linked. */
@Data
@Builder
public class PaymentStoreBackfillResponse {
    /** Old payments with a merchant and no store yet. */
    private int checked;
    /** Of those, now linked to a store. */
    private int linked;
    /** Of the linked, how many now show the store's name (the bank's text is kept). */
    private int renamed;
    /** How many stores they were linked to. */
    private int stores;
}
