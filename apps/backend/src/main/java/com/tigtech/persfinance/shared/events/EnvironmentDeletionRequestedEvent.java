package com.tigtech.persfinance.shared.events;

import java.util.UUID;

/**
 * A workspace is about to be deleted. Each module deletes its own data for it
 * before identity deletes the members and the workspace itself.
 * Published inside the deleting transaction; listeners run in this order:
 * {@link #ORDER_TRANSACTIONS}, {@link #ORDER_BUDGETS}, {@link #ORDER_ACCOUNTS_AND_CATEGORIES}.
 */
public record EnvironmentDeletionRequestedEvent(UUID environmentId) {
    public static final int ORDER_TRANSACTIONS = 1;
    public static final int ORDER_BUDGETS = 2;
    public static final int ORDER_ACCOUNTS_AND_CATEGORIES = 3;
}
