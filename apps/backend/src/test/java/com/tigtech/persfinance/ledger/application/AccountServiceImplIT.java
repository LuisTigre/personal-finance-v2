package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.application.AccountService;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import com.tigtech.persfinance.ledger.api.CreateAccountRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class AccountServiceImplIT {

    @Autowired
    private AccountService accountService;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private BudgetDefinitionRepository budgetDefinitionRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private EnvironmentMemberRepository environmentMemberRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    private User user;
    private Environment personalEnvironment;

    @BeforeEach
    void setup() {
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        accountRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        user = userRepository.save(User.builder()
                .displayName("Account Owner")
                .email("account-owner@example.com")
                .authId("account-owner-sub")
                .status(UserStatus.ACTIVE)
                .build());

        personalEnvironment = environmentRepository.save(Environment.builder()
                .name("Personal Board")
                .type(EnvironmentType.PERSONAL)
                .owner(user)
                .baseCurrency("PLN")
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(user)
                .environment(personalEnvironment)
                .role(EnvironmentRole.ADMIN)
                .build());
    }

    @Test
    void createAccount_bootstrapsMissingWorkspaceData_evenWhenAnAccountAlreadyExists() {
        accountRepository.save(Account.builder()
                .name("Existing account")
                .currency("PLN")
                .balance(BigDecimal.TEN)
                .accountType(AccountType.CHECKING)
                .category(AccountCategory.DEPOSITORY)
                .environment(personalEnvironment)
                .build());

        CreateAccountRequest request = new CreateAccountRequest();
        request.setName("EUR account");
        request.setCurrency("EUR");
        request.setInitialBalance(new BigDecimal("100.00"));
        request.setAccountType(AccountType.CHECKING);
        request.setCategory(AccountCategory.DEPOSITORY);

        accountService.createAccount(personalEnvironment.getId(), user, request);

        Environment reloadedEnvironment = environmentRepository.findById(personalEnvironment.getId()).orElseThrow();
        assertThat(reloadedEnvironment.getBaseCurrency()).isEqualTo("EUR");
        assertThat(categoryRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(22);
        assertThat(budgetDefinitionRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(22);
    }
}