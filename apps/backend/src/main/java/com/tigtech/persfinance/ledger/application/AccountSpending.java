package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;

import java.time.Instant;

/**
 * Spending totals read the account type as well as the transaction type.
 * A checking purchase counts. A savings movement and a credit-card charge do
 * not: savings movement is a transfer, and a credit card is a liability.
 * Investment accounts are left unchanged.
 * <p>
 * Rows already stored as expenses before {@link #RULE_START} keep counting.
 * Their stored type is not rewritten.
 */
public final class AccountSpending {

    public static final Instant RULE_START = Instant.parse("2026-12-10T22:32:00Z");

    /**
     * JPQL fragment. The query must bind {@code :expenseRuleStart}.
     */
    public static final String EXPENSE_PREDICATE = """
             AND (
               t.createdAt < :expenseRuleStart
               OR COALESCE(t.account.accountType, t.parent.account.accountType) IS NULL
               OR COALESCE(t.account.accountType, t.parent.account.accountType) NOT IN (
                 com.tigtech.persfinance.ledger.domain.AccountType.SAVINGS,
                 com.tigtech.persfinance.ledger.domain.AccountType.CREDIT_CARD
               )
             )
            """;

    private AccountSpending() {
    }

    public static boolean countsAsExpense(Transaction transaction) {
        if (transaction == null || transaction.getType() != TransactionType.EXPENSE) {
            return false;
        }
        Instant createdAt = transaction.getCreatedAt();
        if (createdAt == null || createdAt.isBefore(RULE_START)) {
            return true;
        }
        Account account = transaction.getAccount();
        if (account == null && transaction.getParent() != null) {
            account = transaction.getParent().getAccount();
        }
        if (account == null || account.getAccountType() == null) {
            return true;
        }
        AccountType type = account.getAccountType();
        return type != AccountType.SAVINGS && type != AccountType.CREDIT_CARD;
    }
}
