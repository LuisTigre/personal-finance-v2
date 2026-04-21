package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.web.dto.ConfirmReceiptRequest;
import com.tigtech.persfinance.web.dto.ConfirmReceiptResponse;

import java.util.UUID;

public interface ReceiptConfirmService {
    ConfirmReceiptResponse confirm(UUID environmentId, User user, ConfirmReceiptRequest request);
}
