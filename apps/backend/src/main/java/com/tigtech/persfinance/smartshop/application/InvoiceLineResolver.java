package com.tigtech.persfinance.smartshop.application;

import com.tigtech.persfinance.smartshop.domain.CatalogItem;
import com.tigtech.persfinance.smartshop.domain.Invoice;
import com.tigtech.persfinance.smartshop.domain.InvoiceItem;
import com.tigtech.persfinance.smartshop.domain.ProductAlias;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.CatalogItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceItemRepository;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;
import com.tigtech.persfinance.smartshop.infrastructure.ProductAliasRepository;
import com.tigtech.persfinance.smartshop.infrastructure.StoreRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InvoiceLineResolver {

    static final BigDecimal HIGH_CONFIDENCE = new BigDecimal("0.80");
    private static final BigDecimal CURATED_CONFIDENCE = BigDecimal.ONE;

    private final StoreRepository storeRepository;
    private final ProductAliasRepository productAliasRepository;
    private final CatalogItemRepository catalogItemRepository;
    private final InvoiceRepository invoiceRepository;
    private final InvoiceItemRepository invoiceItemRepository;
    private final ProductIdentifier productIdentifier;

    @Transactional
    public InvoiceLineResolution register(UUID environmentId, String storeExternalId, String rawReceiptText, BigDecimal paidPrice) {
        Store store = storeRepository.findByExternalId(storeExternalId)
                .orElseThrow(() -> new IllegalArgumentException("Unknown store: " + storeExternalId));

        Optional<ProductAlias> alias = productAliasRepository.findByStore_IdAndRawReceiptText(store.getId(), rawReceiptText);
        if (alias.isPresent() && isHighConfidence(alias.get())) {
            CatalogItem catalogItem = alias.get().getCatalogItem();
            InvoiceItem line = saveLine(environmentId, store, catalogItem, paidPrice);
            return new InvoiceLineResolution(line.getId(), catalogItem.getId(), confidenceOf(alias.get()), true, false);
        }

        ProductIdentifier.Identification identification = productIdentifier.identify(storeExternalId, rawReceiptText);
        CatalogItem catalogItem = identification.catalogItemId() == null
                ? null
                : catalogItemRepository.findById(identification.catalogItemId()).orElse(null);
        BigDecimal confidence = identification.confidence() == null ? BigDecimal.ZERO : identification.confidence();
        boolean needsReview = confidence.compareTo(HIGH_CONFIDENCE) < 0 || catalogItem == null;
        InvoiceItem line = saveLine(environmentId, store, catalogItem, paidPrice);
        return new InvoiceLineResolution(
                line.getId(),
                catalogItem == null ? null : catalogItem.getId(),
                confidence,
                false,
                needsReview
        );
    }

    private static boolean isHighConfidence(ProductAlias alias) {
        if (alias.isNeedsReview() || alias.getCatalogItem() == null) {
            return false;
        }
        return confidenceOf(alias).compareTo(HIGH_CONFIDENCE) >= 0;
    }

    private static BigDecimal confidenceOf(ProductAlias alias) {
        return alias.getConfidence() == null ? CURATED_CONFIDENCE : alias.getConfidence();
    }

    private InvoiceItem saveLine(UUID environmentId, Store store, CatalogItem catalogItem, BigDecimal paidPrice) {
        Invoice invoice = invoiceRepository.save(Invoice.builder()
                .environmentId(environmentId)
                .store(store)
                .build());
        return invoiceItemRepository.save(InvoiceItem.builder()
                .invoice(invoice)
                .catalogItem(catalogItem)
                .paidPrice(paidPrice)
                .build());
    }
}
