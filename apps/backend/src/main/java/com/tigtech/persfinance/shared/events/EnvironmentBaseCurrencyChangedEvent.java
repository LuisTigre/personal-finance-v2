package com.tigtech.persfinance.shared.events;

import java.util.UUID;

/**
 * A workspace's base currency was changed. Published inside the updating transaction.
 */
public record EnvironmentBaseCurrencyChangedEvent(UUID environmentId, String newBaseCurrency) {
}
