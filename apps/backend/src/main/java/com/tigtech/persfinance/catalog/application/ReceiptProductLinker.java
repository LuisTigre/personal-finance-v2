package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import com.tigtech.persfinance.smartshop.domain.Invoice;
import com.tigtech.persfinance.smartshop.domain.InvoiceItem;
import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.ProductAliasRepository;
import jakarta.persistence.EntityManager;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Links receipt lines to the shared product catalogue.
 *
 * <p>A receipt's lines are child transactions of its payment, and the payment's invoice names the
 * store. Each line's text is looked up in that store's receipt texts: a text an admin linked to a
 * product records a purchase of it (invoice_items); a text nobody linked yet is kept, with how often
 * it was seen, for admins to link. Linking a text later also links the purchases already made.
 *
 * <p>Runs after the receipt is saved and in its own transaction, so a problem here never stops a
 * receipt from being saved. Admins only ever see texts and counts, never whose purchase it was.
 */
@Slf4j
@Service
public class ReceiptProductLinker {

    static final int MAX_TEXT = 512;

    private final TransactionRepository transactionRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final ProductAliasRepository aliasRepository;
    private final EntityManager entityManager;
    private final TransactionTemplate ownTransaction;

    public ReceiptProductLinker(TransactionRepository transactionRepository,
                                InvoiceRepository invoiceRepository,
                                InvoiceItemRepository invoiceItemRepository,
                                ProductAliasRepository aliasRepository,
                                EntityManager entityManager,
                                PlatformTransactionManager transactionManager) {
        this.transactionRepository = transactionRepository;
        this.invoiceRepository = invoiceRepository;
        this.invoiceItemRepository = invoiceItemRepository;
        this.aliasRepository = aliasRepository;
        this.entityManager = entityManager;
        this.ownTransaction = new TransactionTemplate(transactionManager);
        this.ownTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Links the receipt's lines once the receipt is saved. */
    public void linkAfterSave(UUID paymentId) {
        if (paymentId == null) {
            return;
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    linkQuietly(paymentId);
                }
            });
        } else {
            linkQuietly(paymentId);
        }
    }

    private void linkQuietly(UUID paymentId) {
        try {
            ownTransaction.executeWithoutResult(status -> link(paymentId));
        } catch (RuntimeException e) {
            log.warn("Could not link receipt lines of payment {} to products: {}", paymentId, e.getMessage());
        }
    }

    /** Replaces the payment's product links with what its lines say now. */
    void link(UUID paymentId) {
        Invoice invoice = invoiceRepository.findFirstByTransactionId(paymentId).orElse(null);
        if (invoice == null || invoice.getStore() == null) {
            return;
        }
        Store store = invoice.getStore();
        invoiceItemRepository.deleteAllByInvoiceId(invoice.getId());
        Instant now = Instant.now();
        for (Transaction line : transactionRepository.findAllByParentId(paymentId)) {
            String text = receiptText(line);
            if (text == null) {
                continue;
            }
            ProductAlias alias = aliasRepository.findFirstByStore_IdAndRawReceiptTextIgnoreCase(store.getId(), text)
                    .orElseGet(() -> ProductAlias.builder()
                            .store(store)
                            .rawReceiptText(text)
                            .needsReview(true)
                            .build());
            alias.setSeenCount(alias.getSeenCount() + 1);
            alias.setLastSeenAt(now);
            alias = aliasRepository.saveAndFlush(alias);
            if (alias.getCatalogItem() != null) {
                invoiceItemRepository.save(purchase(invoice, alias.getCatalogItem(), line));
            }
        }
    }

    /**
     * Links the purchases already made with this store's receipt text to its product.
     *
     * @return how many purchases were linked
     */
    public int linkPast(ProductAlias alias) {
        if (alias.getCatalogItem() == null) {
            return 0;
        }
        List<Object[]> rows = pastLines(alias, true);
        for (Object[] row : rows) {
            invoiceItemRepository.save(purchase((Invoice) row[1], alias.getCatalogItem(), (Transaction) row[0]));
        }
        return rows.size();
    }

    /** Takes back the purchases linked through this receipt text. */
    public void unlinkPast(ProductAlias alias) {
        if (alias.getCatalogItem() == null) {
            return;
        }
        List<UUID> lineIds = pastLines(alias, false).stream().map(row -> ((Transaction) row[0]).getId()).toList();
        if (!lineIds.isEmpty()) {
            invoiceItemRepository.deleteLinks(alias.getCatalogItem().getId(), lineIds);
        }
    }

    /** [line, invoice] for every receipt line of this store that printed this text. */
    @SuppressWarnings("unchecked")
    private List<Object[]> pastLines(ProductAlias alias, boolean onlyUnlinked) {
        String jpql = "select line, inv from Transaction line, Invoice inv"
                + " where inv.transactionId = line.parent.id and inv.store.id = :store"
                + " and upper(trim(line.description)) = :text and line.amount > 0 and line.status <> :deleted"
                + (onlyUnlinked ? " and not exists (select 1 from InvoiceItem ii where ii.transactionId = line.id)" : "");
        return entityManager.createQuery(jpql)
                .setParameter("store", alias.getStore().getId())
                .setParameter("text", normalize(alias.getRawReceiptText()).toUpperCase())
                .setParameter("deleted", TransactionStatus.DELETED)
                .getResultList();
    }

    private static InvoiceItem purchase(Invoice invoice, CatalogItem item, Transaction line) {
        return InvoiceItem.builder()
                .invoice(invoice)
                .catalogItem(item)
                .paidPrice(line.getAmount())
                .quantity(line.getQuantity())
                .transactionId(line.getId())
                .build();
    }

    /** The product text of a receipt line; discounts and blank lines have none. */
    private static String receiptText(Transaction line) {
        if (line.getStatus() == TransactionStatus.DELETED || line.getAmount() == null
                || line.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }
        String text = normalize(line.getDescription());
        return text.isEmpty() ? null : text;
    }

    /** Trimmed, single spaces, at most 512 characters. */
    static String normalize(String raw) {
        if (raw == null) {
            return "";
        }
        String text = raw.trim().replaceAll("\\s+", " ");
        return text.length() > MAX_TEXT ? text.substring(0, MAX_TEXT) : text;
    }
}
