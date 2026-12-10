package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;

class AccountSpendingTest {

    @Test
    void pastExpenseStillCountsOnASavingsAccount() {
        Transaction tx = expense(AccountType.SAVINGS, AccountSpending.RULE_START.minusSeconds(1));
        assertThat(AccountSpending.countsAsExpense(tx)).isTrue();
    }

    @Test
    void newSavingsMovementDoesNotCount() {
        Transaction tx = expense(AccountType.SAVINGS, AccountSpending.RULE_START.plusSeconds(1));
        assertThat(AccountSpending.countsAsExpense(tx)).isFalse();
    }

    @Test
    void newCreditCardChargeDoesNotCount() {
        Transaction tx = expense(AccountType.CREDIT_CARD, AccountSpending.RULE_START.plusSeconds(1));
        assertThat(AccountSpending.countsAsExpense(tx)).isFalse();
    }

    @Test
    void newCheckingPurchaseCounts() {
        Transaction tx = expense(AccountType.CHECKING, AccountSpending.RULE_START.plusSeconds(1));
        assertThat(AccountSpending.countsAsExpense(tx)).isTrue();
    }

    @Test
    void newInvestmentExpenseStillCounts() {
        Transaction tx = expense(AccountType.INVESTMENT, AccountSpending.RULE_START.plusSeconds(1));
        assertThat(AccountSpending.countsAsExpense(tx)).isTrue();
    }

    @Test
    void transferNeverCounts() {
        Transaction tx = expense(AccountType.CHECKING, AccountSpending.RULE_START.plusSeconds(1));
        tx.setType(TransactionType.TRANSFER);
        assertThat(AccountSpending.countsAsExpense(tx)).isFalse();
    }

    private static Transaction expense(AccountType accountType, Instant createdAt) {
        Account account = Account.builder().accountType(accountType).build();
        return Transaction.builder()
                .type(TransactionType.EXPENSE)
                .account(account)
                .createdAt(createdAt)
                .build();
    }
}
