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
import com.tigtech.persfinance.ledger.api.AccountResponse;
import com.tigtech.persfinance.ledger.api.CreateAccountRequest;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.UpdateAccountRequest;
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
 * A debt to a person: a LOAN account with a negative balance and a monthly plan.
 * Each payment is a transfer from a normal account into it, so the debt shrinks
 * and the payment is never counted as spending.
 */
@SpringBootTest
@ActiveProfiles("test")
class PersonalDebtIT {

    @Autowired private AccountService accountService;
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

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder()
                .displayName("Debt Owner")
                .email("debt@example.com")
                .authId("debt-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        erste = newAccount(environment, "Erste", "PLN");
    }

    @Test
    void a_debt_keeps_its_monthly_plan_and_payments_shrink_it() {
        AccountResponse joao = createDebt("Debt to João", "-500.00", "100.00");
        assertThat(joao.getAccountType()).isEqualTo(AccountType.LOAN);
        assertThat(joao.getMonthlyPayment()).isEqualByComparingTo("100.00");

        CreateTransactionRequest payment = new CreateTransactionRequest();
        payment.setType(TransactionType.TRANSFER);
        payment.setFromAccountId(erste.getId());
        payment.setToAccountId(joao.getId());
        payment.setAmount(new BigDecimal("100.00"));
        payment.setCurrency("PLN");
        payment.setTransactionDate(Instant.parse("2026-12-14T10:00:00Z"));
        transactionService.createTransaction(environment.getId(), user, payment);

        assertThat(accountRepository.findById(joao.getId()).orElseThrow().getBalance()).isEqualByComparingTo("-400.00");
        assertThat(balance(erste)).isEqualByComparingTo("900.00");
    }

    @Test
    void an_expense_paid_into_a_debt_becomes_a_transfer() {
        AccountResponse joao = createDebt("Debt to João", "-500.00", null);
        CreateTransactionRequest payment = new CreateTransactionRequest();
        payment.setType(TransactionType.EXPENSE);
        payment.setAccountId(erste.getId());
        payment.setToAccountId(joao.getId());
        payment.setAmount(new BigDecimal("50.00"));
        payment.setCurrency("PLN");
        payment.setTransactionDate(Instant.parse("2026-12-14T10:00:00Z"));
        TransactionResponse saved = transactionService.createTransaction(environment.getId(), user, payment);

        assertThat(saved.getType()).isEqualTo(TransactionType.TRANSFER);
        assertThat(accountRepository.findById(joao.getId()).orElseThrow().getBalance()).isEqualByComparingTo("-450.00");
    }

    @Test
    void editing_without_a_plan_keeps_it_and_zero_removes_it() {
        AccountResponse joao = createDebt("Debt to João", "-500.00", "100.00");

        AccountResponse kept = accountService.updateAccount(environment.getId(), joao.getId(), user, update(joao, null));
        assertThat(kept.getMonthlyPayment()).isEqualByComparingTo("100.00");

        AccountResponse changed = accountService.updateAccount(environment.getId(), joao.getId(), user, update(joao, "150"));
        assertThat(changed.getMonthlyPayment()).isEqualByComparingTo("150.00");

        AccountResponse cleared = accountService.updateAccount(environment.getId(), joao.getId(), user, update(joao, "0"));
        assertThat(cleared.getMonthlyPayment()).isNull();

        assertStatus(() -> accountService.updateAccount(environment.getId(), joao.getId(), user, update(joao, "-5")), 400);
    }

    private AccountResponse createDebt(String name, String balance, String monthly) {
        CreateAccountRequest request = new CreateAccountRequest();
        request.setName(name);
        request.setCurrency("PLN");
        request.setInitialBalance(new BigDecimal(balance));
        request.setAccountType(AccountType.LOAN);
        request.setCategory(AccountCategory.LOANS);
        request.setMonthlyPayment(monthly == null ? null : new BigDecimal(monthly));
        return accountService.createAccount(environment.getId(), user, request);
    }

    private UpdateAccountRequest update(AccountResponse account, String monthly) {
        UpdateAccountRequest request = new UpdateAccountRequest();
        request.setName(account.getName());
        request.setCurrency("PLN");
        request.setAccountType(AccountType.LOAN);
        request.setCategory(AccountCategory.LOANS);
        request.setMonthlyPayment(monthly == null ? null : new BigDecimal(monthly));
        return request;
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
