package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptResponse;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptRequest;

import com.tigtech.persfinance.identity.domain.User;

import java.util.UUID;

public interface ReceiptConfirmService {
    ConfirmReceiptResponse confirm(UUID environmentId, User user, ConfirmReceiptRequest request);
}
