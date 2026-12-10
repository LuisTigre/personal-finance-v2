package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.application.CategoryService;
import com.tigtech.persfinance.ledger.domain.Category;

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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class CategoryServiceImplIT {

    @Autowired
    private CategoryService categoryService;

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
                .displayName("Category Owner")
                .email("category-owner@example.com")
                .authId("category-owner-sub")
                .status(UserStatus.ACTIVE)
                .build());

        personalEnvironment = environmentRepository.save(Environment.builder()
                .name("Personal Board")
                .type(EnvironmentType.PERSONAL)
                .owner(user)
                .baseCurrency("EUR")
                .build());

        environmentMemberRepository.save(EnvironmentMember.builder()
                .user(user)
                .environment(personalEnvironment)
                .role(EnvironmentRole.ADMIN)
                .build());
    }

    @Test
    void listCategories_bootstrapsDefaults_forEmptyPersonalWorkspace() {
        assertThat(categoryRepository.findAllByEnvironmentId(personalEnvironment.getId())).isEmpty();

        var categories = categoryService.listCategories(personalEnvironment.getId(), user);

        assertThat(categories).hasSize(18);
        assertThat(categoryRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(21);
        assertThat(budgetDefinitionRepository.findAllByEnvironmentId(personalEnvironment.getId())).hasSize(21);
        assertThat(budgetDefinitionRepository.findAllByEnvironmentId(personalEnvironment.getId()))
                .allMatch(definition -> "EUR".equals(definition.getCurrency()));
    }
}