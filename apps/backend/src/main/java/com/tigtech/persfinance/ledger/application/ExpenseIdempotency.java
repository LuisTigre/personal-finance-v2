package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Parent expense/income identity is type + merchant + amount + account + exact invoice timestamp.
 * Used by Vita/expense upload ({@code POST /transactions}) and receipt confirm so a
 * pre-registered payment is reused instead of inserting a second parent.
 * The timestamp is an Instant, so 22:05:45.579+01:00 and 21:05:45.579Z are the same key.
 * A different account, type, or a shifted invoice time is a different transaction. Deleted rows
 * stay in the lookup so a replay does not insert a new posted copy.
 * <p>
 * The mobile app also sends a {@code clientRef}: its own key for the payment. That key wins over
 * the field match, because it is the same on every resend whatever the account or time says.
 */
@Component
@RequiredArgsConstructor
public class ExpenseIdempotency {

    private final TransactionRepository transactionRepository;

    /**
     * Finds the parent for a request that may carry the mobile app's {@code clientRef}.
     * A transaction already holding that key is returned first. Otherwise the field match runs,
     * and a matched row that has no key yet takes this one, so later requests find it by key.
     * A row that already holds a different key is still returned: the field match index
     * (V16) would refuse a second insert anyway.
     */
    public Transaction findExistingParent(
            UUID environmentId,
            UUID clientRef,
            UUID accountId,
            TransactionType type,
            String merchant,
            BigDecimal amount,
            Instant transactionDate) {
        if (environmentId != null && clientRef != null) {
            Transaction byRef = transactionRepository
                    .findByEnvironmentIdAndClientRef(environmentId, clientRef)
                    .orElse(null);
            if (byRef != null) {
                return byRef;
            }
        }
        Transaction matched = findExistingParent(environmentId, accountId, type, merchant, amount, transactionDate);
        if (matched != null && clientRef != null && matched.getClientRef() == null) {
            matched.setClientRef(clientRef);
            matched = transactionRepository.save(matched);
        }
        return matched;
    }

    public Transaction findExistingParent(
            UUID environmentId,
            UUID accountId,
            TransactionType type,
            String merchant,
            BigDecimal amount,
            Instant transactionDate) {
        if (environmentId == null || accountId == null || type == null
                || merchant == null || merchant.isBlank()
                || amount == null || transactionDate == null) {
            return null;
        }
        List<Transaction> matches = transactionRepository.findParentIdempotencyMatches(
                environmentId,
                accountId,
                type,
                merchant.trim(),
                amount.setScale(2, RoundingMode.HALF_UP),
                transactionDate);
        if (matches.isEmpty() && (type == TransactionType.EXPENSE || type == TransactionType.INCOME)) {
            // An expense or income linked to a debt is stored as a transfer that keeps its
            // bank account: the same notification sent again is still that transaction.
            matches = transactionRepository.findParentIdempotencyMatches(
                            environmentId,
                            accountId,
                            TransactionType.TRANSFER,
                            merchant.trim(),
                            amount.setScale(2, RoundingMode.HALF_UP),
                            transactionDate).stream()
                    .filter(tx -> TransactionServiceImpl.linkedDebt(tx) != null)
                    .filter(tx -> (type == TransactionType.EXPENSE) == accountId.equals(tx.getFromAccount().getId()))
                    .toList();
        }
        return select(matches);
    }

    private Transaction select(List<Transaction> matches) {
        if (matches.isEmpty()) {
            return null;
        }
        List<Transaction> visible = matches.stream()
                .filter(tx -> tx.getStatus() != TransactionStatus.DELETED)
                .toList();
        List<Transaction> pool = visible.isEmpty() ? matches : visible;
        return pool.stream().filter(Transaction::isItemized).findFirst().orElse(pool.get(0));
    }
}
