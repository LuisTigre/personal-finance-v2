package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.PendingReceipt;
import com.tigtech.persfinance.repository.PendingReceiptRepository;
import com.tigtech.persfinance.service.PendingReceiptService;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class PendingReceiptServiceImpl implements PendingReceiptService {
    private final PendingReceiptRepository repository;

    public PendingReceiptServiceImpl(PendingReceiptRepository repository) {
        this.repository = repository;
    }

    @Override
    public PendingReceipt createDraft(UUID environmentId, String imageFilename, String retailer) {
        PendingReceipt draft = new PendingReceipt(environmentId, imageFilename, retailer, null, null);
        draft.setStatus("DRAFT");
        draft.setExpiresAt(LocalDateTime.now().plusDays(7));
        return repository.save(draft);
    }

    @Override
    public PendingReceipt updateDraft(UUID id, String retailer, String ocrResult) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setRetailer(retailer);
        draft.setOcrResult(ocrResult);
        draft.setUpdatedAt(LocalDateTime.now());
        return repository.save(draft);
    }

    @Override
    public List<PendingReceipt> listDraftsByEnvironment(UUID environmentId) {
        return repository.findDraftsByEnvironment(environmentId);
    }

    @Override
    public List<PendingReceipt> listAllByEnvironment(UUID environmentId) {
        return repository.findByEnvironment(environmentId);
    }

    @Override
    public PendingReceipt getDraft(UUID id) {
        return repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
    }

    @Override
    public void approveDraft(UUID id) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setStatus("APPROVED");
        draft.setUpdatedAt(LocalDateTime.now());
        repository.save(draft);
    }

    @Override
    public void rejectDraft(UUID id) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setStatus("REJECTED");
        draft.setUpdatedAt(LocalDateTime.now());
        repository.save(draft);
    }

    @Override
    public void purgeExpiredDrafts() {
        List<PendingReceipt> expired = repository.findExpired(LocalDateTime.now());
        if (!expired.isEmpty()) {
            repository.deleteAll(expired);
        }
    }
}
