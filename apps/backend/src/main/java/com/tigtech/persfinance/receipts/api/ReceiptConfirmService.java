package com.tigtech.persfinance.receipts.api;

import com.tigtech.persfinance.identity.domain.User;

import java.util.UUID;

public interface ReceiptConfirmService {
    ConfirmReceiptResponse confirm(UUID environmentId, User user, ConfirmReceiptRequest request);
}
