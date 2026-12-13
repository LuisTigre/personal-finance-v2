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
import com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.UpdateTransactionAccountRequest;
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
 * Moving a transaction to another existing account (PUT .../transactions/{id}/account):
 * the account is saved, the amount moves between the two balances, receipt lines follow.
 */
@SpringBootTest
@ActiveProfiles("test")
class TransactionAccountChangeIT {

    @Autowired private TransactionService transactionService;
    @Autowired private TransactionRepository transactionRepository;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private Environment environment;
    private Account erste;
    private Account revolut;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder()
                .displayName("Account Owner")
                .email("account-change@example.com")
                .authId("account-change-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        erste = newAccount(environment, "Erste", "PLN");
        revolut = newAccount(environment, "Revolut", "PLN");
    }

    @Test
    void expense_moves_its_amount_between_balances_and_its_receipt_lines_follow() {
        TransactionResponse spar = create(TransactionType.EXPENSE, erste, "8.99", "SPAR");
        replaceItems(spar.getId(), "5.00", "3.99");
        assertThat(balance(erste)).isEqualByComparingTo("991.01");

        TransactionResponse moved = move(spar.getId(), revolut);

        assertThat(moved.getAccountId()).isEqualTo(revolut.getId());
        assertThat(transactionRepository.findById(spar.getId()).orElseThrow().getAccount().getId()).isEqualTo(revolut.getId());
        assertThat(balance(erste)).isEqualByComparingTo("1000.00");
        assertThat(balance(revolut)).isEqualByComparingTo("991.01");
        List<Transaction> lines = transactionRepository.findAllByParentId(spar.getId());
        assertThat(lines).hasSize(2).allSatisfy(line -> assertThat(line.getAccount().getId()).isEqualTo(revolut.getId()));
    }

    @Test
    void income_moves_its_amount_between_balances() {
        TransactionResponse salary = create(TransactionType.INCOME, erste, "100.00", "Employer");
        assertThat(balance(erste)).isEqualByComparingTo("1100.00");

        move(salary.getId(), revolut);

        assertThat(balance(erste)).isEqualByComparingTo("1000.00");
        assertThat(balance(revolut)).isEqualByComparingTo("1100.00");
    }

    @Test
    void choosing_the_same_account_changes_nothing() {
        TransactionResponse spar = create(TransactionType.EXPENSE, erste, "8.99", "SPAR");

        move(spar.getId(), erste);

        assertThat(balance(erste)).isEqualByComparingTo("991.01");
    }

    @Test
    void refusals_leave_account_and_balances_as_they_were() {
        TransactionResponse spar = create(TransactionType.EXPENSE, erste, "8.99", "SPAR");
        replaceItems(spar.getId(), "5.00", "3.99");
        UUID lineId = transactionRepository.findAllByParentId(spar.getId()).get(0).getId();

        Account euro = newAccount(environment, "Wise EUR", "EUR");
        Account closed = newAccount(environment, "Old card", "PLN");
        closed.setActive(false);
        accountRepository.save(closed);
        Account elsewhere = newAccount(newEnvironment("Other"), "Someone else's", "PLN");

        assertStatus(() -> move(lineId, revolut), 400);              // a receipt line: change the receipt
        assertStatus(() -> move(spar.getId(), euro), 400);           // another currency
        assertStatus(() -> move(spar.getId(), closed), 400);         // closed account
        assertStatus(() -> move(spar.getId(), elsewhere), 404);      // account of another environment
        assertStatus(() -> move(UUID.randomUUID(), revolut), 404);   // no such transaction

        assertThat(transactionRepository.findById(spar.getId()).orElseThrow().getAccount().getId()).isEqualTo(erste.getId());
        assertThat(balance(erste)).isEqualByComparingTo("991.01");
        assertThat(balance(revolut)).isEqualByComparingTo("1000.00");
        assertThat(balance(euro)).isEqualByComparingTo("1000.00");
    }

    @Test
    void transfers_and_deleted_transactions_are_refused() {
        CreateTransactionRequest transfer = new CreateTransactionRequest();
        transfer.setType(TransactionType.TRANSFER);
        transfer.setFromAccountId(erste.getId());
        transfer.setToAccountId(revolut.getId());
        transfer.setAmount(new BigDecimal("50.00"));
        transfer.setCurrency("PLN");
        transfer.setTransactionDate(Instant.parse("2026-12-01T10:00:00Z"));
        TransactionResponse moved = transactionService.createTransaction(environment.getId(), user, transfer);
        Account third = newAccount(environment, "Millennium", "PLN");
        assertStatus(() -> move(moved.getId(), third), 400);

        TransactionResponse spar = create(TransactionType.EXPENSE, erste, "8.99", "SPAR");
        transactionService.softDeleteTransaction(environment.getId(), spar.getId());
        assertStatus(() -> move(spar.getId(), revolut), 409);
        assertThat(balance(revolut)).isEqualByComparingTo("1050.00");
    }

    private TransactionResponse move(UUID transactionId, Account to) {
        UpdateTransactionAccountRequest request = new UpdateTransactionAccountRequest();
        request.setAccountId(to.getId());
        return transactionService.updateTransactionAccount(environment.getId(), transactionId, user, request);
    }

    private TransactionResponse create(TransactionType type, Account account, String amount, String merchant) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(type);
        request.setAccountId(account.getId());
        request.setAmount(new BigDecimal(amount));
        request.setCurrency("PLN");
        request.setTransactionDate(Instant.parse("2026-12-13T10:00:00Z"));
        request.setMerchant(merchant);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private void replaceItems(UUID parentId, String... amounts) {
        ReplaceTransactionItemsRequest request = new ReplaceTransactionItemsRequest();
        request.setItems(java.util.Arrays.stream(amounts).map(amount -> {
            ReplaceTransactionItemsRequest.ItemRequest item = new ReplaceTransactionItemsRequest.ItemRequest();
            item.setName("Line " + amount);
            item.setAmount(new BigDecimal(amount));
            return item;
        }).toList());
        transactionService.replaceTransactionItems(environment.getId(), parentId, request);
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
