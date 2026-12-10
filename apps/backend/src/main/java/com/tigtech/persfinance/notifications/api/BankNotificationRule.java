package com.tigtech.persfinance.notifications.api;

import java.util.List;

/**
 * Extraction phrases for one bank. The phone matches {@code displayName} or
 * {@code bankCode} in the notification text and then uses that bank's lists.
 */
public record BankNotificationRule(
        String bankCode,
        String displayName,
        List<String> keywordPayment,
        List<String> keywordIncome,
        List<String> keywordDeclined
) {
}
