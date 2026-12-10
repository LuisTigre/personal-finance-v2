package com.tigtech.persfinance.shared.events;

import java.util.UUID;

/**
 * A user's Personal Board was just created. Listeners seed its default data
 * (categories and their zero budgets). Published inside the creating transaction.
 */
public record PersonalEnvironmentCreatedEvent(UUID environmentId) {
}
