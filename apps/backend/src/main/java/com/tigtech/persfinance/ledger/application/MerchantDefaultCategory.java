package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/**
 * Grocery stores such as Biedronka have no category on the store row.
 * Line items get a scan category; the parent was left blank, so the list
 * showed Uncategorized. Groceries is the default for those merchants.
 */
@Service
@RequiredArgsConstructor
public class MerchantDefaultCategory {

    private final CategoryRepository categoryRepository;

    public Category forMerchant(UUID environmentId, String merchant) {
        if (environmentId == null) {
            return null;
        }
        if (isFinancialInstitutionMerchant(merchant)) {
            return namedExpense(environmentId, "FINANCIAL_INSTITUTION", "Financial Institution");
        }
        if (!isGroceryMerchant(merchant)) {
            return null;
        }
        List<Category> matches = namedExpenses(environmentId, null, "groceries");
        return matches.stream()
                .filter(category -> category.getParentCategory() != null)
                .findFirst()
                .orElse(matches.isEmpty() ? null : matches.get(0));
    }

    /** Prefer a single shared line-item category; otherwise the grocery default. */
    public Category displayCategory(UUID environmentId, String merchant, List<Category> childCategories) {
        Category unanimous = unanimous(childCategories);
        if (unanimous != null) {
            return unanimous;
        }
        return forMerchant(environmentId, merchant);
    }

    static boolean isFinancialInstitutionMerchant(String merchant) {
        if (merchant == null || merchant.isBlank()) {
            return false;
        }
        String folded = Normalizer.normalize(merchant, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
        return folded.contains("bank millennium")
                || folded.contains("ersteforcesim")
                || folded.contains("millenniumforcesim");
    }

    static boolean isGroceryMerchant(String merchant) {
        if (merchant == null || merchant.isBlank()) {
            return false;
        }
        String folded = Normalizer.normalize(merchant, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .toLowerCase(Locale.ROOT);
        return folded.contains("biedronka")
                || folded.contains("lidl")
                || folded.contains("zabka")
                || folded.contains("interspar")
                || folded.contains("spar");
    }

    private Category namedExpense(UUID environmentId, String internalGroup, String name) {
        List<Category> matches = namedExpenses(environmentId, internalGroup, name);
        return matches.stream()
                .filter(category -> category.getParentCategory() == null)
                .findFirst()
                .orElse(matches.isEmpty() ? null : matches.get(0));
    }

    private List<Category> namedExpenses(UUID environmentId, String internalGroup, String name) {
        return categoryRepository.findAllByEnvironmentId(environmentId).stream()
                .filter(Category::isActive)
                .filter(category -> category.getType() == TransactionType.EXPENSE)
                .filter(category -> (internalGroup != null && internalGroup.equalsIgnoreCase(category.getInternalGroup()))
                        || (name != null && name.equalsIgnoreCase(category.getName())))
                .toList();
    }

    private static Category unanimous(List<Category> childCategories) {
        List<UUID> ids = childCategories.stream()
                .filter(category -> category != null)
                .map(Category::getId)
                .distinct()
                .toList();
        if (ids.size() != 1) {
            return null;
        }
        UUID id = ids.get(0);
        return childCategories.stream()
                .filter(category -> category != null && id.equals(category.getId()))
                .findFirst()
                .orElse(null);
    }
}
