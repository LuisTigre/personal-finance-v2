package com.tigtech.persfinance.receipts.infrastructure;

import com.tigtech.persfinance.receipts.domain.PendingReceiptItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface PendingReceiptItemRepository extends JpaRepository<PendingReceiptItem, UUID> {
}
