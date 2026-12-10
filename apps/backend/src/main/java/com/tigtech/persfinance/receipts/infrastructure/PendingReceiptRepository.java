package com.tigtech.persfinance.receipts.infrastructure;

import com.tigtech.persfinance.receipts.domain.PendingReceipt;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Repository
public interface PendingReceiptRepository extends JpaRepository<PendingReceipt, UUID> {
    @Query("SELECT pr FROM PendingReceipt pr WHERE pr.environmentId = :environmentId AND pr.status = 'DRAFT' ORDER BY pr.createdAt DESC")
    List<PendingReceipt> findDraftsByEnvironment(@Param("environmentId") UUID environmentId);

    @Query("SELECT pr FROM PendingReceipt pr WHERE pr.environmentId = :environmentId ORDER BY pr.createdAt DESC")
    List<PendingReceipt> findByEnvironment(@Param("environmentId") UUID environmentId);

    @Query("SELECT pr FROM PendingReceipt pr WHERE pr.expiresAt < :now")
    List<PendingReceipt> findExpired(@Param("now") LocalDateTime now);

    @Query("SELECT pr FROM PendingReceipt pr WHERE pr.status = 'QUEUED' ORDER BY pr.createdAt ASC")
    List<PendingReceipt> findQueuedJobs();
}
