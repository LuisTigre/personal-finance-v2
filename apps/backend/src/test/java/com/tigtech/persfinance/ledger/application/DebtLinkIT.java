package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.LinkDebtRequest;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.support.TestDatabase;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import javax.sql.DataSource;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Linking a transaction to a debt: an expense pays it back, an income borrowed
 * makes it grow. The bank balance stays as the bank shows it; only the debt moves,
 * and the transaction stops counting as spending or income.
 */
@SpringBootTest
@ActiveProfiles("test")
class DebtLinkIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private Environment environment;
    private Account checking;
    private Account laura;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder()
                .displayName("Debt Owner")
                .email("debt-link@example.com")
                .authId("debt-link-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        checking = newAccount(environment, "Checking", "PLN");
        laura = newDebt("Laura's debt", "-7000.00");
    }

    @Test
    void an_expense_pays_the_debt_and_the_bank_keeps_its_balance() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        assertThat(balance(checking)).isEqualByComparingTo("500.00");

        TransactionResponse linked = link(tx, laura);

        assertThat(linked.getType()).isEqualTo(TransactionType.TRANSFER);
        assertThat(linked.getAccountId()).isEqualTo(checking.getId());
        assertThat(linked.getFromAccountId()).isEqualTo(checking.getId());
        assertThat(linked.getToAccountId()).isEqualTo(laura.getId());
        assertThat(balance(checking)).isEqualByComparingTo("500.00");
        assertThat(balance(laura)).isEqualByComparingTo("-6500.00");
    }

    @Test
    void an_income_borrowed_makes_the_debt_grow() {
        TransactionResponse tx = create(TransactionType.INCOME, "1000.00");

        TransactionResponse linked = link(tx, laura);

        assertThat(linked.getFromAccountId()).isEqualTo(laura.getId());
        assertThat(linked.getToAccountId()).isEqualTo(checking.getId());
        assertThat(balance(checking)).isEqualByComparingTo("2000.00");
        assertThat(balance(laura)).isEqualByComparingTo("-8000.00");
    }

    @Test
    void an_income_can_start_a_new_debt() {
        TransactionResponse tx = create(TransactionType.INCOME, "1000.00");
        LinkDebtRequest request = new LinkDebtRequest();
        request.setNewDebtName("  Maria  ");

        TransactionResponse linked = transactionService.linkDebt(environment.getId(), tx.getId(), user, request);

        Account maria = accountRepository.findById(linked.getFromAccountId()).orElseThrow();
        assertThat(maria.getName()).isEqualTo("Maria");
        assertThat(maria.getCategory()).isEqualTo(AccountCategory.LOANS);
        assertThat(maria.getAccountType()).isEqualTo(AccountType.LOAN);
        assertThat(maria.getBalance()).isEqualByComparingTo("-1000.00");
        assertThat(balance(checking)).isEqualByComparingTo("2000.00");
    }

    @Test
    void unlinking_puts_everything_back() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        link(tx, laura);

        TransactionResponse unlinked = transactionService.unlinkDebt(environment.getId(), tx.getId(), user);

        assertThat(unlinked.getType()).isEqualTo(TransactionType.EXPENSE);
        assertThat(unlinked.getFromAccountId()).isNull();
        assertThat(unlinked.getToAccountId()).isNull();
        assertThat(balance(checking)).isEqualByComparingTo("500.00");
        assertThat(balance(laura)).isEqualByComparingTo("-7000.00");
    }

    @Test
    void linking_to_another_debt_moves_the_payment() {
        Account bank = newDebt("Car loan", "-20000.00");
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        link(tx, laura);

        link(tx, bank);

        assertThat(balance(laura)).isEqualByComparingTo("-7000.00");
        assertThat(balance(bank)).isEqualByComparingTo("-19500.00");
        assertThat(balance(checking)).isEqualByComparingTo("500.00");
    }

    @Test
    void editing_the_amount_of_a_linked_payment_moves_both_sides() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        link(tx, laura);

        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setAmount(new BigDecimal("600.00"));
        transactionService.updateTransactionDetails(environment.getId(), tx.getId(), user, request);

        assertThat(balance(checking)).isEqualByComparingTo("400.00");
        assertThat(balance(laura)).isEqualByComparingTo("-6400.00");
    }

    @Test
    void the_same_notification_sent_again_is_not_a_new_transaction() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        link(tx, laura);

        TransactionResponse again = create(TransactionType.EXPENSE, "500.00");

        assertThat(again.getId()).isEqualTo(tx.getId());
        assertThat(balance(checking)).isEqualByComparingTo("500.00");
        assertThat(balance(laura)).isEqualByComparingTo("-6500.00");
    }

    @Test
    void only_a_debt_can_be_linked() {
        Account savings = newAccount(environment, "Savings", "PLN");
        TransactionResponse tx = create(TransactionType.EXPENSE, "500.00");
        assertStatus(() -> link(tx, savings), 400);
        assertStatus(() -> transactionService.unlinkDebt(environment.getId(), tx.getId(), user), 400);
        assertThat(balance(checking)).isEqualByComparingTo("500.00");
    }

    @Test
    void lending_money_starts_money_owed_to_you_and_being_paid_back_lowers_it() {
        TransactionResponse lent = create(TransactionType.EXPENSE, "500.00");
        LinkDebtRequest request = new LinkDebtRequest();
        request.setNewDebtName("Laura owes me");
        request.setOwedToMe(true);

        TransactionResponse linked = transactionService.linkDebt(environment.getId(), lent.getId(), user, request);

        Account owed = accountRepository.findById(linked.getToAccountId()).orElseThrow();
        assertThat(owed.getCategory()).isEqualTo(AccountCategory.RECEIVABLES);
        assertThat(owed.getAccountType()).isEqualTo(AccountType.RECEIVABLE);
        assertThat(owed.getBalance()).isEqualByComparingTo("500.00");
        assertThat(balance(checking)).isEqualByComparingTo("500.00");

        CreateTransactionRequest back = new CreateTransactionRequest();
        back.setType(TransactionType.INCOME);
        back.setAmount(new BigDecimal("200.00"));
        back.setTransactionDate(Instant.parse("2026-12-12T10:00:00Z"));
        back.setAccountId(checking.getId());
        back.setMerchant("Laura");
        TransactionResponse repaid = transactionService.createTransaction(environment.getId(), user, back);
        link(repaid, owed);

        assertThat(balance(owed)).isEqualByComparingTo("300.00");
        assertThat(balance(checking)).isEqualByComparingTo("700.00");
    }

    private TransactionResponse create(TransactionType type, String amount) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(type);
        request.setAmount(new BigDecimal(amount));
        request.setTransactionDate(Instant.parse("2026-12-10T10:00:00Z"));
        request.setAccountId(checking.getId());
        request.setMerchant("Laura");
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private TransactionResponse link(TransactionResponse tx, Account debt) {
        LinkDebtRequest request = new LinkDebtRequest();
        request.setDebtAccountId(debt.getId());
        return transactionService.linkDebt(environment.getId(), tx.getId(), user, request);
    }

    private Account newDebt(String name, String balance) {
        return accountRepository.save(Account.builder()
                .name(name)
                .currency("PLN")
                .balance(new BigDecimal(balance))
                .accountType(AccountType.LOAN)
                .category(AccountCategory.LOANS)
                .environment(environment)
                .build());
    }

    private BigDecimal balance(Account account) {
        return accountRepository.findById(account.getId()).orElseThrow().getBalance();
    }

    private static void assertStatus(Runnable call, int status) {
        assertThatThrownBy(call::run)
                .isInstanceOf(ResponseStatusException.class)
                .satisfies(e -> assertThat(((ResponseStatusException) e).getStatusCode().value()).isEqualTo(status));
    }

    private Environment newEnvironment(String name) {
        Environment env = environmentRepository.save(Environment.builder()
                .name(name)
                .type(EnvironmentType.PERSONAL)
                .baseCurrency("PLN")
                .owner(user)
                .build());
        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(env)
                .user(user)
                .role(EnvironmentRole.ADMIN)
                .build());
        return env;
    }

    private Account newAccount(Environment env, String name, String currency) {
        return accountRepository.save(Account.builder()
                .name(name)
                .currency(currency)
                .balance(new BigDecimal("1000.00"))
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(env)
                .build());
    }
}
