package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.Invoice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface InvoiceRepository extends JpaRepository<Invoice, UUID> {
    Optional<Invoice> findFirstByTransactionId(UUID transactionId);

    /** How many payments each store is linked to: [storeId, count]. Counts only, no payment data. */
    @org.springframework.data.jpa.repository.Query(
            "select i.store.id, count(i) from Invoice i where i.store is not null group by i.store.id")
    java.util.List<Object[]> countByStore();
}
