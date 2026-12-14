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
 * "The real balance is 950": the app records the difference as a Balance adjustment,
 * which moves the balance but is a one-sided transfer, so never spending or income.
 */
@SpringBootTest
@ActiveProfiles("test")
class BalanceAdjustmentIT {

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
                .displayName("Adjust Owner")
                .email("adjust@example.com")
                .authId("adjust-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        erste = newAccount(environment, "Erste", "PLN");
    }

    @Test
    void lower_real_balance_records_an_outgoing_adjustment() {
        TransactionResponse adj = transactionService.adjustBalance(environment.getId(), erste.getId(), user, new BigDecimal("950.00")).orElseThrow();

        assertThat(balance(erste)).isEqualByComparingTo("950.00");
        assertThat(adj.getType()).isEqualTo(TransactionType.TRANSFER);
        assertThat(adj.getAmount()).isEqualByComparingTo("50.00");
        assertThat(adj.getMerchant()).isEqualTo("Balance adjustment");
        Transaction saved = transactionRepository.findById(adj.getId()).orElseThrow();
        assertThat(saved.getFromAccount().getId()).isEqualTo(erste.getId());
        assertThat(saved.getToAccount()).isNull();
        assertThat(saved.getAccount().getId()).isEqualTo(erste.getId());
    }

    @Test
    void higher_real_balance_records_an_incoming_adjustment_and_deleting_it_restores() {
        TransactionResponse adj = transactionService.adjustBalance(environment.getId(), erste.getId(), user, new BigDecimal("1200.50")).orElseThrow();
        assertThat(balance(erste)).isEqualByComparingTo("1200.50");
        Transaction saved = transactionRepository.findById(adj.getId()).orElseThrow();
        assertThat(saved.getToAccount().getId()).isEqualTo(erste.getId());
        assertThat(saved.getFromAccount()).isNull();

        transactionService.softDeleteTransaction(environment.getId(), adj.getId());

        assertThat(balance(erste)).isEqualByComparingTo("1000.00");
    }

    @Test
    void same_balance_records_nothing() {
        assertThat(transactionService.adjustBalance(environment.getId(), erste.getId(), user, new BigDecimal("1000"))).isEmpty();
        assertThat(transactionRepository.count()).isZero();
    }

    @Test
    void account_of_another_environment_is_not_found() {
        Account elsewhere = newAccount(newEnvironment("Other"), "Someone else's", "PLN");
        assertStatus(() -> transactionService.adjustBalance(environment.getId(), elsewhere.getId(), user, BigDecimal.ONE), 404);
        assertThat(balance(elsewhere)).isEqualByComparingTo("1000.00");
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
