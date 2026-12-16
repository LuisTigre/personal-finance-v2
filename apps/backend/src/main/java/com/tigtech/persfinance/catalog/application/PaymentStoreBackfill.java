package com.tigtech.persfinance.catalog.application;

import com.tigtech.persfinance.catalog.api.PaymentStoreBackfillResponse;
import com.tigtech.persfinance.identity.application.PlatformAdmins;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.smartshop.application.StoreMerchantLink;
import com.tigtech.persfinance.smartshop.domain.Store;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/**
 * Links payments that arrived before their store was known to that store, the same way a new
 * payment is linked when it arrives: only a store an admin vouches for (a rule, or a verified
 * store) counts, so a name one user made up never changes anyone else's payments.
 *
 * <p>A linked payment shows the store's name and keeps the bank's text as its original, so a
 * notification sent again still finds it. Payments that already have a store (from a receipt, a
 * person's own choice or an earlier run) are left as they are, and so are categories. If another
 * payment of the same account, amount and time already shows that name, this one is linked but
 * keeps the bank's text, as on arrival. Running it again only picks up what is still unlinked.
 */
@Service
@RequiredArgsConstructor
public class PaymentStoreBackfill {

    private static final int MAX_TEXT = 255;

    private final PlatformAdmins platformAdmins;
    private final StoreMerchantLink storeMerchantLink;
    private final EntityManager entityManager;

    @Transactional
    public PaymentStoreBackfillResponse run(User admin) {
        platformAdmins.requireAdmin(admin);
        List<Transaction> payments = entityManager.createQuery(
                        "select t from Transaction t left join fetch t.account a left join fetch a.bank"
                                + " where t.parent is null and t.type = :expense and t.status <> :deleted"
                                + " and t.merchant is not null and trim(t.merchant) <> ''"
                                + " and not exists (select 1 from Invoice i where i.transactionId = t.id)"
                                + " order by t.transactionDate", Transaction.class)
                .setParameter("expense", TransactionType.EXPENSE)
                .setParameter("deleted", TransactionStatus.DELETED)
                .getResultList();

        // The same bank text in the same country resolves the same way: look each up once.
        Map<String, Optional<Store>> resolved = new HashMap<>();
        Set<UUID> stores = new HashSet<>();
        int linked = 0;
        int renamed = 0;
        for (Transaction payment : payments) {
            String text = bankText(payment);
            String country = country(payment);
            Optional<Store> store = resolved.computeIfAbsent(text.toLowerCase(Locale.ROOT) + "|" + country,
                    key -> storeMerchantLink.trusted(text, country));
            if (store.isEmpty()) {
                continue;
            }
            String label = StoreMerchantLink.labelOf(store.get());
            if (!label.equalsIgnoreCase(payment.getMerchant().trim()) && !nameTaken(payment, label)) {
                if (payment.getMerchantRaw() == null || payment.getMerchantRaw().isBlank()) {
                    payment.setMerchantRaw(clip(payment.getMerchant().trim()));
                }
                payment.setMerchant(label);
                entityManager.flush();
                renamed++;
            }
            storeMerchantLink.link(payment.getEnvironment().getId(), payment.getId(), store.get());
            stores.add(store.get().getId());
            linked++;
        }
        return PaymentStoreBackfillResponse.builder()
                .checked(payments.size())
                .linked(linked)
                .renamed(renamed)
                .stores(stores.size())
                .build();
    }

    /** What the bank sent: the original text when a name was already given, else the merchant. */
    private static String bankText(Transaction payment) {
        String raw = payment.getMerchantRaw();
        return raw != null && !raw.isBlank() ? raw.trim() : payment.getMerchant().trim();
    }

    private static String country(Transaction payment) {
        return payment.getAccount() == null || payment.getAccount().getBank() == null
                ? null : payment.getAccount().getBank().getCountry();
    }

    /** Another payment would then look identical (same account, amount, time and name). */
    private boolean nameTaken(Transaction payment, String label) {
        if (payment.getAccount() == null) {
            return false;
        }
        Long count = entityManager.createQuery(
                        "select count(t) from Transaction t where t.id <> :id and t.parent is null"
                                + " and t.environment.id = :env and t.account.id = :account and t.type = :type"
                                + " and t.amount = :amount and t.transactionDate = :date"
                                + " and lower(trim(t.merchant)) = :label", Long.class)
                .setParameter("id", payment.getId())
                .setParameter("env", payment.getEnvironment().getId())
                .setParameter("account", payment.getAccount().getId())
                .setParameter("type", payment.getType())
                .setParameter("amount", payment.getAmount())
                .setParameter("date", payment.getTransactionDate())
                .setParameter("label", label.trim().toLowerCase(Locale.ROOT))
                .getSingleResult();
        return count > 0;
    }

    private static String clip(String text) {
        return text.length() > MAX_TEXT ? text.substring(0, MAX_TEXT) : text;
    }
}
