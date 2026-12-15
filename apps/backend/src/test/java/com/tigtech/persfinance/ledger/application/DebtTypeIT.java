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
import com.tigtech.persfinance.ledger.api.DebtTypeRequest;
import com.tigtech.persfinance.ledger.api.DebtTypeResponse;
import com.tigtech.persfinance.shared.events.EnvironmentCreatedEvent;
import com.tigtech.persfinance.ledger.infrastructure.DebtTypeRepository;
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
 * Debt types group debt accounts (Personal, Mortgage, ...). Each environment has
 * its own list, seeded with defaults; only debts carry a type; deleting a type
 * keeps its debts.
 */
@SpringBootTest
@ActiveProfiles("test")
class DebtTypeIT {

    @Autowired private AccountService accountService;
    @Autowired private DebtTypeService debtTypeService;
    @Autowired private DebtTypeRepository debtTypeRepository;
    @Autowired private LedgerEnvironmentListener ledgerEnvironmentListener;
    @Autowired private AccountRepository accountRepository;
    @Autowired private EnvironmentRepository environmentRepository;
    @Autowired private EnvironmentMemberRepository environmentMemberRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DataSource dataSource;

    private User user;
    private Environment environment;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        user = userRepository.save(User.builder()
                .displayName("Types Owner")
                .email("types@example.com")
                .authId("types-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environment = newEnvironment("Home");
        debtTypeService.seedDefaults(environment);
    }

    @Test
    void a_new_environment_gets_the_default_types_in_order_once() {
        Environment other = newEnvironment("Shared");
        ledgerEnvironmentListener.onEnvironmentCreated(new EnvironmentCreatedEvent(other.getId(), null));
        ledgerEnvironmentListener.onEnvironmentCreated(new EnvironmentCreatedEvent(other.getId(), null));

        List<DebtTypeResponse> types = debtTypeService.list(other.getId(), user);
        assertThat(types).extracting(DebtTypeResponse::name)
                .containsExactly("Personal", "Bank loan", "Mortgage", "Car loan", "Student loan", "Other");
        assertThat(types.get(0).emoji()).isEqualTo("🤝");
    }

    @Test
    void a_debt_carries_its_type_and_the_type_counts_it() {
        UUID mortgage = typeId("Mortgage");
        AccountResponse house = createAccount("House loan", AccountType.LOAN, AccountCategory.LOANS, mortgage);

        assertThat(house.getDebtTypeId()).isEqualTo(mortgage);
        assertThat(house.getDebtTypeName()).isEqualTo("Mortgage");
        assertThat(house.getDebtTypeEmoji()).isEqualTo("🏠");
        assertThat(type("Mortgage").accountCount()).isEqualTo(1);
    }

    @Test
    void only_debts_have_a_type() {
        AccountResponse card = createAccount("Visa", AccountType.CREDIT_CARD, AccountCategory.CREDIT_CARDS, typeId("Personal"));
        assertThat(card.getDebtTypeId()).isNull();

        AccountResponse loan = createAccount("Debt to Ana", AccountType.LOAN, AccountCategory.LOANS, typeId("Personal"));
        UpdateAccountRequest toChecking = update(loan, AccountType.CHECKING, AccountCategory.DEPOSITORY);
        assertThat(accountService.updateAccount(environment.getId(), loan.getId(), user, toChecking).getDebtTypeId()).isNull();
    }

    @Test
    void a_type_of_another_environment_is_not_found() {
        Environment other = newEnvironment("Other");
        debtTypeService.seedDefaults(other);
        UUID foreign = debtTypeService.list(other.getId(), user).get(0).id();

        assertStatus(() -> createAccount("Debt", AccountType.LOAN, AccountCategory.LOANS, foreign), 404);
    }

    @Test
    void editing_keeps_changes_or_clears_the_type() {
        AccountResponse loan = createAccount("Debt to Ana", AccountType.LOAN, AccountCategory.LOANS, typeId("Personal"));

        UpdateAccountRequest keep = update(loan, AccountType.LOAN, AccountCategory.LOANS);
        assertThat(accountService.updateAccount(environment.getId(), loan.getId(), user, keep).getDebtTypeName()).isEqualTo("Personal");

        UpdateAccountRequest change = update(loan, AccountType.LOAN, AccountCategory.LOANS);
        change.setDebtTypeId(typeId("Car loan"));
        assertThat(accountService.updateAccount(environment.getId(), loan.getId(), user, change).getDebtTypeName()).isEqualTo("Car loan");

        UpdateAccountRequest clear = update(loan, AccountType.LOAN, AccountCategory.LOANS);
        clear.setClearDebtType(true);
        assertThat(accountService.updateAccount(environment.getId(), loan.getId(), user, clear).getDebtTypeId()).isNull();
    }

    @Test
    void deleting_a_type_keeps_its_debts_without_a_type() {
        UUID car = typeId("Car loan");
        AccountResponse loan = createAccount("Car", AccountType.LOAN, AccountCategory.LOANS, car);

        debtTypeService.delete(environment.getId(), car, user);

        assertThat(debtTypeRepository.findById(car)).isEmpty();
        Account kept = accountRepository.findById(loan.getId()).orElseThrow();
        assertThat(kept.isActive()).isTrue();
        assertThat(kept.getDebtType()).isNull();
    }

    @Test
    void names_are_unique_per_environment_ignoring_case() {
        DebtTypeResponse family = debtTypeService.create(environment.getId(), user, new DebtTypeRequest(" Family ", "👪", null));
        assertThat(family.name()).isEqualTo("Family");
        assertThat(family.sortOrder()).isEqualTo(7);

        assertStatus(() -> debtTypeService.create(environment.getId(), user, new DebtTypeRequest("family", null, null)), 409);
        assertStatus(() -> debtTypeService.update(environment.getId(), family.id(), user, new DebtTypeRequest("MORTGAGE", null, null)), 409);

        DebtTypeResponse renamed = debtTypeService.update(environment.getId(), family.id(), user, new DebtTypeRequest("Relatives", "👪", 0));
        assertThat(renamed.name()).isEqualTo("Relatives");
        assertThat(debtTypeService.list(environment.getId(), user).get(0).name()).isEqualTo("Relatives");
    }

    @Test
    void only_admins_change_types() {
        User reader = userRepository.save(User.builder()
                .displayName("Reader")
                .email("reader@example.com")
                .authId("reader-sub")
                .status(UserStatus.ACTIVE)
                .build());
        environmentMemberRepository.save(EnvironmentMember.builder()
                .environment(environment)
                .user(reader)
                .role(EnvironmentRole.READ)
                .build());

        assertThat(debtTypeService.list(environment.getId(), reader)).hasSize(6);
        assertStatus(() -> debtTypeService.create(environment.getId(), reader, new DebtTypeRequest("Mine", null, null)), 403);
    }

    private DebtTypeResponse type(String name) {
        return debtTypeService.list(environment.getId(), user).stream()
                .filter(t -> t.name().equals(name)).findFirst().orElseThrow();
    }

    private UUID typeId(String name) {
        return type(name).id();
    }

    private AccountResponse createAccount(String name, AccountType type, AccountCategory category, UUID debtTypeId) {
        CreateAccountRequest request = new CreateAccountRequest();
        request.setName(name);
        request.setCurrency("PLN");
        request.setInitialBalance(new BigDecimal("-500.00"));
        request.setAccountType(type);
        request.setCategory(category);
        request.setDebtTypeId(debtTypeId);
        return accountService.createAccount(environment.getId(), user, request);
    }

    private UpdateAccountRequest update(AccountResponse account, AccountType type, AccountCategory category) {
        UpdateAccountRequest request = new UpdateAccountRequest();
        request.setName(account.getName());
        request.setCurrency("PLN");
        request.setAccountType(type);
        request.setCategory(category);
        return request;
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
