package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, UUID> {

    /** How many receipt lines each catalogue item has: [catalogItemId, count]. Counts only. */
    @org.springframework.data.jpa.repository.Query(
            "select i.catalogItem.id, count(i) from InvoiceItem i where i.catalogItem is not null group by i.catalogItem.id")
    java.util.List<Object[]> countByCatalogItem();

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("delete from InvoiceItem i where i.invoice.id = :invoiceId")
    void deleteAllByInvoiceId(@org.springframework.data.repository.query.Param("invoiceId") UUID invoiceId);

    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query(
            "delete from InvoiceItem i where i.catalogItem.id = :itemId and i.transactionId in :lineIds")
    int deleteLinks(@org.springframework.data.repository.query.Param("itemId") UUID itemId,
                    @org.springframework.data.repository.query.Param("lineIds") java.util.Collection<UUID> lineIds);
}
