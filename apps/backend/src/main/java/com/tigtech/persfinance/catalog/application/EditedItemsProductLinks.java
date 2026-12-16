package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.shared.events.TransactionItemsChangedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * When someone edits a payment's items by hand, its product links follow: a line renamed to a
 * text the store's catalogue knows is linked, a removed line no longer counts as a purchase.
 * So the price comparison stays true to what the person kept.
 */
@Component
@RequiredArgsConstructor
public class EditedItemsProductLinks {

    private final ReceiptProductLinker linker;

    @EventListener
    public void on(TransactionItemsChangedEvent event) {
        linker.relinkAfterEdit(event.transactionId());
    }
}
