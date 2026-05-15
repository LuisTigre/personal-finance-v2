package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.BudgetDefinition;
import com.tigtech.persfinance.domain.BudgetPeriodType;
import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.TransactionType;
import com.tigtech.persfinance.repository.BudgetDefinitionRepository;
import com.tigtech.persfinance.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class DefaultCategoryBootstrapService {

    private final CategoryRepository categoryRepository;
    private final BudgetDefinitionRepository budgetDefinitionRepository;

    private static final List<DefaultCategorySeed> DEFAULT_CATEGORIES = List.of(
            new DefaultCategorySeed("Donations", "🏆", "#f97316", true, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Food", "🍔", "#eab308", false, TransactionType.EXPENSE, List.of(
                new DefaultSubcategorySeed("Restaurants", "🍽️", "#eab308", false, TransactionType.EXPENSE),
                new DefaultSubcategorySeed("Groceries", "🛒", "#eab308", false, TransactionType.EXPENSE),
                new DefaultSubcategorySeed("Take Away", "🥡", "#eab308", false, TransactionType.EXPENSE)
            )),
            new DefaultCategorySeed("Gym", "🏋️", "#22c55e", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Dates", "🎆", "#f043ca", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Gas & Tolls", "🚗", "#2dd4bf", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Subscriptions", "💳", "#22c55e", true, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Fun", "🎋", "#6366f1", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Gifts", "🎁", "#ec4899", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Hangout", "🎮", "#3b82f6", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Miscellaneous", "🕹️", "#4e617d", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Personal Care", "✂️", "#4e617d", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Work Expenses", "💼", "#4e617d", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Insurance", "☂️", "#4e617d", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Travel & Vacation", "🏖️", "#4e617d", false, TransactionType.EXPENSE, List.of()),
            new DefaultCategorySeed("Salary", "💼", "#22c55e", false, TransactionType.INCOME, List.of()),
            new DefaultCategorySeed("Freelance", "🧑‍💻", "#2dd4bf", false, TransactionType.INCOME, List.of()),
            new DefaultCategorySeed("Investments", "📈", "#3b82f6", false, TransactionType.INCOME, List.of()),
            new DefaultCategorySeed("Rental Income", "🏠", "#6366f1", false, TransactionType.INCOME, List.of())
    );

    public void seedDefaults(Environment environment) {
        // TEST RULE: Throw exception for specific test user to verify rollback
        if (environment.getOwner() != null && "test-rollback@mail.com".equalsIgnoreCase(environment.getOwner().getEmail())) {
            throw new RuntimeException("SIMULATED FAILURE: Workspace creation failed for testing rollback.");
        }

        for (DefaultCategorySeed topLevelSeed : DEFAULT_CATEGORIES) {
            Category parent = upsertCategory(environment, topLevelSeed.name(), topLevelSeed.emoji(), topLevelSeed.colorClass(), topLevelSeed.recurring(), topLevelSeed.type(), null);
            // Create default budget for parent category (0 budget)
            createDefaultBudget(environment, parent);

            for (DefaultSubcategorySeed subcategorySeed : topLevelSeed.subcategories()) {
                Category subcategory = upsertCategory(environment, subcategorySeed.name(), subcategorySeed.emoji(), subcategorySeed.colorClass(), subcategorySeed.recurring(), subcategorySeed.type(), parent);
                // Create default budget for subcategory (0 budget)
                createDefaultBudget(environment, subcategory);
            }
        }
    }

    public void copyExpenseCategoriesFromEnvironment(Environment sourceEnvironment, Environment targetEnvironment) {
        if (sourceEnvironment == null || targetEnvironment == null) {
            return;
        }

        if (sourceEnvironment.getId().equals(targetEnvironment.getId())) {
            return;
        }

        List<Category> sourceExpenseCategories = categoryRepository.findAllByEnvironmentId(sourceEnvironment.getId()).stream()
                .filter(Category::isActive)
                .filter(category -> category.getType() == TransactionType.EXPENSE)
                .toList();

        Map<UUID, Category> copiedBySourceId = new HashMap<>();

        sourceExpenseCategories.stream()
                .filter(category -> category.getParentCategory() == null)
                .forEach(topLevel -> {
                    Category copied = upsertCategory(
                            targetEnvironment,
                            topLevel.getName(),
                            topLevel.getEmoji(),
                            topLevel.getColorClass(),
                            topLevel.isRecurring(),
                            topLevel.getType(),
                            null
                    );
                    copiedBySourceId.put(topLevel.getId(), copied);
                });

        List<Category> pending = new ArrayList<>(sourceExpenseCategories.stream()
                .filter(category -> category.getParentCategory() != null)
                .toList());

        while (!pending.isEmpty()) {
            int copiedInPass = 0;

            for (int i = pending.size() - 1; i >= 0; i--) {
                Category sourceCategory = pending.get(i);
                Category copiedParent = copiedBySourceId.get(sourceCategory.getParentCategory().getId());
                if (copiedParent == null) {
                    continue;
                }

                Category copied = upsertCategory(
                        targetEnvironment,
                        sourceCategory.getName(),
                        sourceCategory.getEmoji(),
                        sourceCategory.getColorClass(),
                        sourceCategory.isRecurring(),
                        sourceCategory.getType(),
                        copiedParent
                );

                copiedBySourceId.put(sourceCategory.getId(), copied);
                pending.remove(i);
                copiedInPass++;
            }

            if (copiedInPass == 0) {
                break;
            }
        }
    }

    private Category upsertCategory(
            Environment environment,
            String name,
            String emoji,
            String colorClass,
            boolean recurring,
            TransactionType type,
            Category parentCategory
    ) {
        UUID parentCategoryId = parentCategory != null ? parentCategory.getId() : null;

        Category existing = categoryRepository.findMatchingCategory(
                        environment.getId(),
                        name,
                        type,
                        parentCategoryId)
                .orElse(null);

        if (existing != null) {
            existing.setName(name);
            existing.setType(type);
            existing.setEmoji(emoji);
            existing.setColorClass(colorClass);
            existing.setRecurring(recurring);
            existing.setParentCategory(parentCategory);
            existing.setActive(true);
            existing.setArchivedAt(null);
            existing.setEnvironment(environment);
            return categoryRepository.save(existing);
        }

        Category created = Category.builder()
                .name(name)
            .type(type)
                .emoji(emoji)
                .colorClass(colorClass)
                .recurring(recurring)
                .environment(environment)
                .parentCategory(parentCategory)
                .active(true)
                .build();

        return categoryRepository.save(created);
    }

    private void createDefaultBudget(Environment environment, Category category) {
        // Check if budget already exists
        boolean alreadyExists = budgetDefinitionRepository
            .findFirstByEnvironmentIdAndCategoryIdAndActiveTrueOrderByUpdatedAtDesc(environment.getId(), category.getId())
            .isPresent();

        if (alreadyExists) {
            return;
        }

        String currency = (environment.getBaseCurrency() == null || environment.getBaseCurrency().isBlank())
            ? "PLN"
            : environment.getBaseCurrency();

        BudgetDefinition budget = BudgetDefinition.builder()
            .environment(environment)
            .category(category)
            .name(category.getName())
            .currency(currency)
            .limitAmount(BigDecimal.ZERO)
            .periodType(BudgetPeriodType.MONTHLY)
            .active(true)
            .build();

        budgetDefinitionRepository.save(budget);
    }

    private record DefaultCategorySeed(
            String name,
            String emoji,
            String colorClass,
            boolean recurring,
            TransactionType type,
            List<DefaultSubcategorySeed> subcategories
    ) {}

    private record DefaultSubcategorySeed(
            String name,
            String emoji,
            String colorClass,
            boolean recurring,
            TransactionType type
    ) {}
}