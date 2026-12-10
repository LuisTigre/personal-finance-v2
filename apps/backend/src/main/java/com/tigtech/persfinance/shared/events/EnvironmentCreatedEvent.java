package com.tigtech.persfinance.shared.events;

import java.util.UUID;

/**
 * A workspace was created through the environments API.
 * templateEnvironmentId is the user's first workspace, whose expense categories
 * are copied into the new one; it is null when the user had none.
 * Published inside the creating transaction.
 */
public record EnvironmentCreatedEvent(UUID environmentId, UUID templateEnvironmentId) {
}
