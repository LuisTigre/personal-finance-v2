package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Inserts a parent expense/income in a nested transaction so a unique-index conflict
 * can be caught by the caller without marking the outer transaction rollback-only.
 */
@Component
@RequiredArgsConstructor
public class IdempotentParentWriter {

    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Transaction insertPostedParentAndAdjustBalance(Transaction built) {
        if (built.getAmount() != null) {
            built.setAmount(built.getAmount().setScale(2, RoundingMode.HALF_UP));
        }
        if (built.getMerchant() != null) {
            built.setMerchant(built.getMerchant().trim());
        }
        Transaction saved = transactionRepository.saveAndFlush(built);
        adjustBalance(saved);
        return saved;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Transaction insertPostedParentOnly(Transaction built) {
        if (built.getAmount() != null) {
            built.setAmount(built.getAmount().setScale(2, RoundingMode.HALF_UP));
        }
        if (built.getMerchant() != null) {
            built.setMerchant(built.getMerchant().trim());
        }
        return transactionRepository.saveAndFlush(built);
    }

    private void adjustBalance(Transaction saved) {
        if (saved.getAccount() == null || saved.getAmount() == null) {
            return;
        }
        if (saved.getType() != TransactionType.EXPENSE && saved.getType() != TransactionType.INCOME) {
            return;
        }
        Account account = accountRepository.findById(saved.getAccount().getId())
                .orElseThrow();
        BigDecimal current = account.getBalance() != null ? account.getBalance() : BigDecimal.ZERO;
        if (saved.getType() == TransactionType.EXPENSE) {
            account.setBalance(current.subtract(saved.getAmount()));
        } else {
            account.setBalance(current.add(saved.getAmount()));
        }
        accountRepository.saveAndFlush(account);
    }
}
