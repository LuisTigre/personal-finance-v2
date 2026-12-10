package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.application.DefaultCategoryBootstrapService;

import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.UserStatus;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.identity.infrastructure.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import com.tigtech.persfinance.support.TestDatabase;
import org.springframework.beans.factory.annotation.Autowired;
import javax.sql.DataSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class DefaultCategoryBootstrapServiceIT {

    @Autowired
    private DefaultCategoryBootstrapService defaultCategoryBootstrapService;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private EnvironmentRepository environmentRepository;

    @Autowired
    private EnvironmentMemberRepository environmentMemberRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private TransactionRepository transactionRepository;

    @Autowired
    private BudgetDefinitionRepository budgetDefinitionRepository;

    private Environment environment;

    @Autowired
    private DataSource dataSource;

    @BeforeEach
    void setup() {
        TestDatabase.wipe(dataSource);
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        User owner = User.builder()
                .displayName("Bootstrap Owner")
                .email("bootstrap-owner@example.com")
                .authId("bootstrap-owner-sub")
                .status(UserStatus.ACTIVE)
                .build();
        owner = userRepository.save(owner);

        environment = Environment.builder()
                .name("Bootstrap Env")
                .type(EnvironmentType.PERSONAL)
                .owner(owner)
                .baseCurrency("PLN")
                .build();
        environment = environmentRepository.save(environment);
    }

    @Test
    void seedDefaults_creates_top_level_and_subcategories() {
        defaultCategoryBootstrapService.seedDefaults(environment);

        var all = categoryRepository.findAllByEnvironmentId(environment.getId());
                assertThat(all).hasSize(21);
        assertThat(all).allMatch(Category::isActive);

        var topLevel = all.stream().filter(category -> category.getParentCategory() == null).toList();
                assertThat(topLevel).hasSize(18);

        Category food = topLevel.stream()
                .filter(category -> "Food".equals(category.getName()))
                .findFirst()
                .orElseThrow();

        var foodSubcategories = all.stream()
                .filter(category -> category.getParentCategory() != null)
                .filter(category -> category.getParentCategory().getId().equals(food.getId()))
                .toList();

        assertThat(foodSubcategories).hasSize(3);
        assertThat(foodSubcategories).extracting(Category::getName)
                .containsExactlyInAnyOrder("Restaurants", "Groceries", "Take Away");

        assertThat(topLevel)
                .filteredOn(category -> category.getType() == TransactionType.INCOME)
                .extracting(Category::getName)
                .containsExactlyInAnyOrder("Salary", "Freelance", "Investments", "Rental Income");
    }

    @Test
    void seedDefaults_is_idempotent_when_called_twice() {
        defaultCategoryBootstrapService.seedDefaults(environment);
        defaultCategoryBootstrapService.seedDefaults(environment);

        var all = categoryRepository.findAllByEnvironmentId(environment.getId());
                assertThat(all).hasSize(21);
    }

    @Test
    void seedDefaults_restores_archived_matching_category() {
        Category archivedTransport = Category.builder()
                .name("Gas & Tolls")
                .type(com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE)
                .emoji("🚕")
                .colorClass("#000000")
                .environment(environment)
                .active(false)
                .archivedAt(Instant.now())
                .build();
        archivedTransport = categoryRepository.save(archivedTransport);
        UUID archivedId = archivedTransport.getId();

        defaultCategoryBootstrapService.seedDefaults(environment);

        var all = categoryRepository.findAllByEnvironmentId(environment.getId());
        assertThat(all).hasSize(21);

        Category restored = categoryRepository.findById(archivedId).orElseThrow();
        assertThat(restored.isActive()).isTrue();
        assertThat(restored.getArchivedAt()).isNull();
        assertThat(restored.getName()).isEqualTo("Gas & Tolls");
        assertThat(restored.getEmoji()).isEqualTo("🚗");
        assertThat(restored.getColorClass()).isEqualTo("#2dd4bf");
    }

    @Test
    void copyExpenseCategoriesFromEnvironment_copies_only_expense_categories() {
        User owner = environment.getOwner();

        Environment source = Environment.builder()
                .name("Source Env")
                .type(EnvironmentType.PERSONAL)
                .owner(owner)
                .baseCurrency("PLN")
                .build();
        source = environmentRepository.save(source);

        Environment target = Environment.builder()
                .name("Target Env")
                .type(EnvironmentType.SHARED)
                .owner(owner)
                .baseCurrency("PLN")
                .build();
        target = environmentRepository.save(target);

        Category expenseParent = Category.builder()
                .name("Food")
                .type(TransactionType.EXPENSE)
                .emoji("🍔")
                .colorClass("#eab308")
                .environment(source)
                .active(true)
                .build();
        expenseParent = categoryRepository.save(expenseParent);

        Category expenseChild = Category.builder()
                .name("Groceries")
                .type(TransactionType.EXPENSE)
                .emoji("🛒")
                .colorClass("#eab308")
                .environment(source)
                .parentCategory(expenseParent)
                .active(true)
                .build();
        categoryRepository.save(expenseChild);

        Category incomeTop = Category.builder()
                .name("Salary")
                .type(TransactionType.INCOME)
                .emoji("💼")
                .colorClass("#22c55e")
                .environment(source)
                .active(true)
                .build();
        categoryRepository.save(incomeTop);

        defaultCategoryBootstrapService.copyExpenseCategoriesFromEnvironment(source, target);

        var copied = categoryRepository.findAllByEnvironmentId(target.getId());
        assertThat(copied).hasSize(2);
        assertThat(copied).allMatch(category -> category.getType() == TransactionType.EXPENSE);
        assertThat(copied).extracting(Category::getName)
                .containsExactlyInAnyOrder("Food", "Groceries");
        assertThat(copied).extracting(Category::getName)
                .doesNotContain("Salary");
    }
}
