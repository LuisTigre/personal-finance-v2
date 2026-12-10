package com.tigtech.persfinance.notifications.api;

import java.util.List;

/**
 * Versioned extraction registry. A higher {@code version} means the phone
 * should replace its copy. This document is a server file, not a database table.
 */
public record NotificationRulesDocument(
        int version,
        List<BankNotificationRule> rules
) {
}
