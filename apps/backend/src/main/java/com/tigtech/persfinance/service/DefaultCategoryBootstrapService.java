package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.TransactionType;
import com.tigtech.persfinance.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class DefaultCategoryBootstrapService {

    private static final TransactionType DEFAULT_CATEGORY_TYPE = TransactionType.EXPENSE;

    private final CategoryRepository categoryRepository;

    private static final List<DefaultCategorySeed> DEFAULT_CATEGORIES = List.of(
            new DefaultCategorySeed("Donations", "🏆", "#f97316", true, List.of()),
            new DefaultCategorySeed("Food", "🍔", "#eab308", false, List.of(
                new DefaultSubcategorySeed("Restaurants", "🍽️", "#eab308", false),
                new DefaultSubcategorySeed("Groceries", "🛒", "#eab308", false),
                new DefaultSubcategorySeed("Take Away", "🥡", "#eab308", false)
            )),
            new DefaultCategorySeed("Gym", "🏋️", "#22c55e", false, List.of()),
            new DefaultCategorySeed("Dates", "🎆", "#f043ca", false, List.of()),
            new DefaultCategorySeed("Gas & Tolls", "🚗", "#2dd4bf", false, List.of()),
            new DefaultCategorySeed("Subscriptions", "💳", "#22c55e", true, List.of()),
            new DefaultCategorySeed("Fun", "🎋", "#6366f1", false, List.of()),
            new DefaultCategorySeed("Gifts", "🎁", "#ec4899", false, List.of()),
            new DefaultCategorySeed("Hangout", "🎮", "#3b82f6", false, List.of()),
            new DefaultCategorySeed("Miscellaneous", "🕹️", "#4e617d", false, List.of()),
            new DefaultCategorySeed("Personal Care", "✂️", "#4e617d", false, List.of()),
            new DefaultCategorySeed("Work Expenses", "💼", "#4e617d", false, List.of()),
            new DefaultCategorySeed("Insurance", "☂️", "#4e617d", false, List.of()),
            new DefaultCategorySeed("Travel & Vacation", "🏖️", "#4e617d", false, List.of())
    );

    public void seedDefaults(Environment environment) {
        for (DefaultCategorySeed topLevelSeed : DEFAULT_CATEGORIES) {
            Category parent = upsertCategory(environment, topLevelSeed.name(), topLevelSeed.emoji(), topLevelSeed.colorClass(), topLevelSeed.recurring(), null);

            for (DefaultSubcategorySeed subcategorySeed : topLevelSeed.subcategories()) {
                upsertCategory(environment, subcategorySeed.name(), subcategorySeed.emoji(), subcategorySeed.colorClass(), subcategorySeed.recurring(), parent);
            }
        }
    }

    private Category upsertCategory(Environment environment, String name, String emoji, String colorClass, boolean recurring, Category parentCategory) {
        UUID parentCategoryId = parentCategory != null ? parentCategory.getId() : null;

        Category existing = categoryRepository.findMatchingCategory(
                        environment.getId(),
                        name,
                        DEFAULT_CATEGORY_TYPE,
                        parentCategoryId)
                .orElse(null);

        if (existing != null) {
            existing.setName(name);
            existing.setType(DEFAULT_CATEGORY_TYPE);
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
                .type(DEFAULT_CATEGORY_TYPE)
                .emoji(emoji)
                .colorClass(colorClass)
                .recurring(recurring)
                .environment(environment)
                .parentCategory(parentCategory)
                .active(true)
                .build();

        return categoryRepository.save(created);
    }

    private record DefaultCategorySeed(
            String name,
            String emoji,
            String colorClass,
                boolean recurring,
            List<DefaultSubcategorySeed> subcategories
    ) {}

    private record DefaultSubcategorySeed(
            String name,
            String emoji,
            String colorClass,
            boolean recurring
    ) {}
}