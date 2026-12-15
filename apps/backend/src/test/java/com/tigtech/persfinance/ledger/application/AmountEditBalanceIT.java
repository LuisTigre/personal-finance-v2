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
 * Changing a transaction's amount moves its account balance by the difference,
 * like the web app's edit form expects. A receipt item edit changes the receipt
 * total, so the balance follows it too.
 */
@SpringBootTest
@ActiveProfiles("test")
class AmountEditBalanceIT {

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

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder()
                .displayName("Amount Owner")
                .email("amount@example.com")
                .authId("amount-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        checking = newAccount(environment, "Checking", "PLN");
    }

    @Test
    void lowering_an_expense_gives_the_difference_back() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "100.00", checking, null, null);
        assertThat(balance(checking)).isEqualByComparingTo("900.00");

        TransactionResponse edited = editAmount(tx, "80.00");

        assertThat(edited.getAmount()).isEqualByComparingTo("80.00");
        assertThat(balance(checking)).isEqualByComparingTo("920.00");
    }

    @Test
    void raising_an_income_adds_the_difference() {
        TransactionResponse tx = create(TransactionType.INCOME, "200.00", checking, null, null);
        editAmount(tx, "250.00");
        assertThat(balance(checking)).isEqualByComparingTo("1250.00");
    }

    @Test
    void editing_a_transfer_moves_both_accounts() {
        Account savings = newAccount(environment, "Savings", "PLN");
        TransactionResponse tx = create(TransactionType.TRANSFER, "100.00", null, checking, savings);

        editAmount(tx, "150.00");

        assertThat(balance(checking)).isEqualByComparingTo("850.00");
        assertThat(balance(savings)).isEqualByComparingTo("1150.00");
    }

    @Test
    void editing_a_receipt_item_moves_the_balance_with_the_receipt_total() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "30.00", checking, null, null);
        ReplaceTransactionItemsRequest items = new ReplaceTransactionItemsRequest();
        items.setItems(List.of(item("Bread", "10.00"), item("Cheese", "20.00")));
        transactionService.replaceTransactionItems(environment.getId(), tx.getId(), items);
        Transaction cheese = transactionRepository.findAllByParentId(tx.getId()).stream()
                .filter(child -> child.getAmount().compareTo(new BigDecimal("20.00")) == 0)
                .findFirst().orElseThrow();

        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setAmount(new BigDecimal("25.00"));
        transactionService.updateTransactionDetails(environment.getId(), cheese.getId(), user, request);

        assertThat(transactionRepository.findById(tx.getId()).orElseThrow().getAmount()).isEqualByComparingTo("35.00");
        assertThat(balance(checking)).isEqualByComparingTo("965.00");
    }

    @Test
    void a_deleted_transaction_no_longer_moves_the_balance() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "100.00", checking, null, null);
        transactionService.softDeleteTransaction(environment.getId(), tx.getId());
        assertThat(balance(checking)).isEqualByComparingTo("1000.00");

        editAmount(tx, "60.00");

        assertThat(balance(checking)).isEqualByComparingTo("1000.00");
    }

    @Test
    void renaming_without_an_amount_keeps_the_balance() {
        TransactionResponse tx = create(TransactionType.EXPENSE, "100.00", checking, null, null);
        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setDescription("Groceries");
        transactionService.updateTransactionDetails(environment.getId(), tx.getId(), user, request);
        assertThat(balance(checking)).isEqualByComparingTo("900.00");
    }

    private TransactionResponse create(TransactionType type, String amount, Account account, Account from, Account to) {
        CreateTransactionRequest request = new CreateTransactionRequest();
        request.setType(type);
        request.setAmount(new BigDecimal(amount));
        request.setTransactionDate(Instant.parse("2026-12-10T10:00:00Z"));
        request.setAccountId(account == null ? null : account.getId());
        request.setFromAccountId(from == null ? null : from.getId());
        request.setToAccountId(to == null ? null : to.getId());
        request.setDescription(type + " " + amount);
        return transactionService.createTransaction(environment.getId(), user, request);
    }

    private TransactionResponse editAmount(TransactionResponse tx, String amount) {
        UpdateTransactionDetailsRequest request = new UpdateTransactionDetailsRequest();
        request.setAmount(new BigDecimal(amount));
        return transactionService.updateTransactionDetails(environment.getId(), tx.getId(), user, request);
    }

    private static ReplaceTransactionItemsRequest.ItemRequest item(String name, String amount) {
        ReplaceTransactionItemsRequest.ItemRequest item = new ReplaceTransactionItemsRequest.ItemRequest();
        item.setName(name);
        item.setAmount(new BigDecimal(amount));
        return item;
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
