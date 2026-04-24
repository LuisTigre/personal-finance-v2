package com.tigtech.persfinance.service;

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
                .displayName("Category Owner")
                .email("category-owner@example.com")
                .keycloakSub("category-owner-sub")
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