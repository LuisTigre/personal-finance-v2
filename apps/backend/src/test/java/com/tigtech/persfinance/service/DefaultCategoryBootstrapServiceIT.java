package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.EnvironmentType;
import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.domain.UserStatus;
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
    private TransactionItemRepository transactionItemRepository;

    @Autowired
    private BudgetDefinitionRepository budgetDefinitionRepository;

    private Environment environment;

    @BeforeEach
    void setup() {
        transactionItemRepository.deleteAll();
        transactionRepository.deleteAll();
        budgetDefinitionRepository.deleteAll();
        categoryRepository.deleteAll();
        environmentMemberRepository.deleteAll();
        environmentRepository.deleteAll();
        userRepository.deleteAll();

        User owner = User.builder()
                .displayName("Bootstrap Owner")
                .email("bootstrap-owner@example.com")
                .keycloakSub("bootstrap-owner-sub")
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
        assertThat(all).hasSize(17);
        assertThat(all).allMatch(Category::isActive);

        var topLevel = all.stream().filter(category -> category.getParentCategory() == null).toList();
        assertThat(topLevel).hasSize(14);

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
    }

    @Test
    void seedDefaults_is_idempotent_when_called_twice() {
        defaultCategoryBootstrapService.seedDefaults(environment);
        defaultCategoryBootstrapService.seedDefaults(environment);

        var all = categoryRepository.findAllByEnvironmentId(environment.getId());
        assertThat(all).hasSize(17);
    }

    @Test
    void seedDefaults_restores_archived_matching_category() {
        Category archivedTransport = Category.builder()
                .name("Gas & Tolls")
                .type(com.tigtech.persfinance.domain.TransactionType.EXPENSE)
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
        assertThat(all).hasSize(17);

        Category restored = categoryRepository.findById(archivedId).orElseThrow();
        assertThat(restored.isActive()).isTrue();
        assertThat(restored.getArchivedAt()).isNull();
        assertThat(restored.getName()).isEqualTo("Gas & Tolls");
        assertThat(restored.getEmoji()).isEqualTo("🚗");
        assertThat(restored.getColorClass()).isEqualTo("#2dd4bf");
    }
}
