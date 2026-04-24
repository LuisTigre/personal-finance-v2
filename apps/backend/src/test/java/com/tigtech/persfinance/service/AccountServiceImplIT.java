package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.Account;
import com.tigtech.persfinance.domain.AccountCategory;
import com.tigtech.persfinance.domain.AccountType;
import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.EnvironmentMember;
import com.tigtech.persfinance.domain.EnvironmentRole;
import com.tigtech.persfinance.domain.EnvironmentType;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.domain.UserStatus;
import com.tigtech.persfinance.repository.AccountRepository;
import com.tigtech.persfinance.repository.BudgetDefinitionRepository;
import com.tigtech.persfinance.repository.CategoryRepository;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.TransactionItemRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import com.tigtech.persfinance.repository.UserRepository;
import com.tigtech.persfinance.web.dto.CreateAccountRequest;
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

    @Autowired
    private TransactionItemRepository transactionItemRepository;

    private User user;
    private Environment personalEnvironment;

    @BeforeEach
    void setup() {
        transactionItemRepository.deleteAll();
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
                .keycloakSub("account-owner-sub")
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
        assertThat(categoryRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(21);
        assertThat(budgetDefinitionRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(21);
    }
}