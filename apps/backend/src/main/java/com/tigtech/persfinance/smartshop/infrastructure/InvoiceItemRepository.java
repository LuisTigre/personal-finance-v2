package com.tigtech.persfinance.smartshop.infrastructure;

import com.tigtech.persfinance.smartshop.domain.InvoiceItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface InvoiceItemRepository extends JpaRepository<InvoiceItem, UUID> {

    /** How many receipt lines each catalogue item has: [catalogItemId, count]. Counts only. */
    @org.springframework.data.jpa.repository.Query(
            "select i.catalogItem.id, count(i) from InvoiceItem i where i.catalogItem is not null group by i.catalogItem.id")
    java.util.List<Object[]> countByCatalogItem();
}
