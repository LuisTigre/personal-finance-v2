package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.infrastructure.PendingReceiptRepository;

import com.tigtech.persfinance.receipts.domain.PendingReceipt;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class ScheduledReceiptProcessor {

    private final PendingReceiptRepository repository;
    private final PendingReceiptServiceImpl receiptService;

    /**
     * Periodically check for stuck QUEUED jobs (e.g. after server restart)
     * and trigger processing. Runs every 5 minutes.
     */
    @Scheduled(fixedDelay = 300000)
    public void processQueuedJobs() {
        List<PendingReceipt> queued = repository.findQueuedJobs();
        if (queued.isEmpty()) return;

        log.info("Found {} queued receipt jobs. Resuming processing...", queued.size());
        for (PendingReceipt receipt : queued) {
            try {
                receiptService.processReceiptAsync(receipt.getId());
            } catch (Exception e) {
                log.error("Failed to trigger processing for receipt: {}", receipt.getId(), e);
            }
        }
    }
}
