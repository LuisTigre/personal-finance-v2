package com.tigtech.persfinance.repository;

import com.tigtech.persfinance.domain.PendingReceiptItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface PendingReceiptItemRepository extends JpaRepository<PendingReceiptItem, UUID> {
}
