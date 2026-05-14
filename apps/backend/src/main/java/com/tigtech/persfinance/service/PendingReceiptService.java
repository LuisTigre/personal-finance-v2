package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.PendingReceipt;
import java.util.List;
import java.util.UUID;

public interface PendingReceiptService {
    PendingReceipt createDraft(UUID environmentId, String imageFilename, String retailer);
    PendingReceipt submitReceipt(UUID environmentId, String imageFilename, String taxonomyJson);
    PendingReceipt updateDraft(UUID id, String retailer, String ocrResult);
    List<PendingReceipt> listDraftsByEnvironment(UUID environmentId);
    List<PendingReceipt> listAllByEnvironment(UUID environmentId);
    PendingReceipt getDraft(UUID id);
    void approveDraft(UUID id);
    void rejectDraft(UUID id);
    void purgeExpiredDrafts();
}
