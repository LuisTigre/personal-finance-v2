package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.Transaction;
import com.tigtech.persfinance.domain.TransactionStatus;
import com.tigtech.persfinance.domain.TransactionType;
import com.tigtech.persfinance.repository.TransactionRepository;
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
 */
@Component
@RequiredArgsConstructor
public class ExpenseIdempotency {

    private final TransactionRepository transactionRepository;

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
