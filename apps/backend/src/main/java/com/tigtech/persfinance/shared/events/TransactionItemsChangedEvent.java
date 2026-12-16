package com.tigtech.persfinance.shared.events;

import java.util.UUID;

/**
 * A person replaced or cleared a payment's items by hand (not by confirming a receipt).
 * Published inside the editing transaction, so listeners that need the new lines should act
 * after it commits.
 */
public record TransactionItemsChangedEvent(UUID transactionId) {
}
