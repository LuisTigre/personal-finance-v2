package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;

import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.planning.domain.BudgetPeriodType;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.api.CategoryResponse;
import com.tigtech.persfinance.ledger.api.CategorySummaryResponse;
import com.tigtech.persfinance.ledger.api.CreateCategoryRequest;
import com.tigtech.persfinance.ledger.api.DeleteCategoryResponse;
import com.tigtech.persfinance.ledger.api.MerchantSummaryResponse;
import com.tigtech.persfinance.ledger.api.MonthlySpentEntry;
import com.tigtech.persfinance.ledger.api.UpdateCategoryRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class CategoryServiceImpl implements CategoryService {

    private static final String DELETE_OUTCOME_DELETED = "DELETED";
    private static final String DELETE_OUTCOME_DEACTIVATED = "DEACTIVATED";

    private final CategoryRepository categoryRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final TransactionRepository transactionRepository;
    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;

    @Override
    public List<CategoryResponse> listCategories(UUID environmentId, User user) {
        requireReadAccess(environmentId, user.getId());

        ensurePersonalWorkspaceDefaults(environmentId);

        Map<UUID, BigDecimal> budgetByCategoryId = budgetDefinitionRepository.findAllByEnvironmentIdAndActiveTrue(environmentId)
            .stream()
            .collect(Collectors.toMap(
                definition -> definition.getCategory().getId(),
                BudgetDefinition::getLimitAmount,
                (left, right) -> right,
                HashMap::new
            ));

        return categoryRepository.findAllByEnvironmentId(environmentId).stream()
            .filter(Category::isActive)
                .filter(cat -> cat.getParentCategory() == null) // Only top-level categories
            .map(cat -> mapToResponse(cat, budgetByCategoryId))
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategorySummaryResponse> listCategorySummaries(UUID environmentId, Instant from, Instant to, User user) {
        requireReadAccess(environmentId, user.getId());

        ensurePersonalWorkspaceDefaults(environmentId);

        Instant rangeStart = from != null ? from : startOfCurrentMonthUtc();
        Instant rangeEnd = to != null ? to : startOfNextMonthUtc();

        Map<UUID, BigDecimal> budgetByCategoryId = loadBudgetLookup(environmentId);
        List<Category> allCategories = categoryRepository.findAllByEnvironmentId(environmentId).stream()
            .filter(Category::isActive)
            .collect(Collectors.toList());
        Map<UUID, Category> categoryById = allCategories.stream()
            .collect(Collectors.toMap(Category::getId, category -> category, (left, right) -> left, HashMap::new));

        // Start of 36 months ago (history window)
        Instant historyStart = ZonedDateTime.now(ZoneOffset.UTC)
            .withDayOfMonth(1)
            .minusMonths(35)
            .toLocalDate()
            .atStartOfDay(ZoneOffset.UTC)
            .toInstant();

        // Load all valid transactions once, then split into current-period and history
        List<Transaction> allValidTx = transactionRepository.findAllByEnvironmentId(environmentId).stream()
            .filter(tx -> tx.getStatus() == TransactionStatus.POSTED)
            .filter(tx -> tx.getType() != TransactionType.TRANSFER)
            .filter(tx -> tx.getCategory() != null)
            .filter(tx -> !tx.isItemized() || tx.getParent() != null)
            .collect(Collectors.toList());

        // Current-period transactions (for spent / merchants)
        List<Transaction> summaryTransactions = allValidTx.stream()
            .filter(tx -> !tx.getTransactionDate().isBefore(rangeStart) && tx.getTransactionDate().isBefore(rangeEnd))
            .collect(Collectors.toList());

        Map<UUID, BigDecimal> directSpentByCategoryId = new HashMap<>();
        Map<UUID, Map<String, MerchantAccumulator>> directMerchantsByCategoryId = new HashMap<>();

        for (Transaction tx : summaryTransactions) {
            UUID categoryId = tx.getCategory().getId();
            if (!categoryById.containsKey(categoryId)) {
                continue;
            }

            BigDecimal amount = tx.getAmount() == null ? BigDecimal.ZERO : tx.getAmount().abs();
            directSpentByCategoryId.merge(categoryId, amount, BigDecimal::add);

            String merchantLabel = resolveMerchantLabel(tx);
            directMerchantsByCategoryId
                .computeIfAbsent(categoryId, ignored -> new HashMap<>())
                .computeIfAbsent(merchantLabel, ignored -> new MerchantAccumulator())
                .add(amount);
        }

        // 36-month history: categoryId -> YearMonth -> spent
        Map<UUID, Map<YearMonth, BigDecimal>> monthlyHistoryByCategoryId = new HashMap<>();

        for (Transaction tx : allValidTx) {
            if (tx.getTransactionDate().isBefore(historyStart) || !tx.getTransactionDate().isBefore(rangeEnd)) {
                continue;
            }
            UUID categoryId = tx.getCategory().getId();
            if (!categoryById.containsKey(categoryId)) {
                continue;
            }
            ZonedDateTime txDate = tx.getTransactionDate().atZone(ZoneOffset.UTC);
            YearMonth ym = YearMonth.of(txDate.getYear(), txDate.getMonthValue());
            BigDecimal amount = tx.getAmount() == null ? BigDecimal.ZERO : tx.getAmount().abs();
            monthlyHistoryByCategoryId
                .computeIfAbsent(categoryId, ignored -> new HashMap<>())
                .merge(ym, amount, BigDecimal::add);
        }

        return allCategories.stream()
            .filter(category -> category.getParentCategory() == null)
            .map(category -> mapToSummaryResponse(category, budgetByCategoryId, directSpentByCategoryId, directMerchantsByCategoryId, monthlyHistoryByCategoryId))
            .collect(Collectors.toList());
    }

    private void ensurePersonalWorkspaceDefaults(UUID environmentId) {
        if (!categoryRepository.findAllByEnvironmentId(environmentId).isEmpty()) {
            return;
        }

        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        if (environment.getType() != EnvironmentType.PERSONAL) {
            return;
        }

        defaultCategoryBootstrapService.seedDefaults(environment);
    }

    @Override
    @Transactional(readOnly = true)
    public CategoryResponse getCategory(UUID environmentId, UUID categoryId, User user) {
        requireReadAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        return mapToResponse(category, loadBudgetLookup(environmentId));
    }

    @Override
    public CategoryResponse createCategory(UUID environmentId, User user, CreateCategoryRequest request) {
        requireAdminAccess(environmentId, user.getId());

        var environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Category parentCategory = null;
        if (request.getParentCategoryId() != null) {
            parentCategory = categoryRepository.findById(request.getParentCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Parent category not found"));
            
            if (!parentCategory.getEnvironment().getId().equals(environmentId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Parent category does not belong to this environment");
            }
        }

        UUID parentCategoryId = parentCategory != null ? parentCategory.getId() : null;
        Category matchingCategory = categoryRepository.findMatchingCategory(
                        environmentId,
                        request.getName().trim(),
                        request.getType(),
                        parentCategoryId)
                .orElse(null);

        if (matchingCategory != null) {
            if (matchingCategory.isActive()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Category with this name already exists in this environment");
            }

            matchingCategory.setActive(true);
            matchingCategory.setArchivedAt(null);
            matchingCategory.setName(request.getName().trim());
            matchingCategory.setType(request.getType());
            matchingCategory.setEmoji(request.getEmoji());
            matchingCategory.setColorClass(request.getColorClass());
            matchingCategory.setRecurring(Boolean.TRUE.equals(request.getRecurring()));
            matchingCategory.setParentCategory(parentCategory);
            matchingCategory.setCreatedBy(user);
            matchingCategory.setUpdatedBy(user);

            matchingCategory = categoryRepository.save(matchingCategory);
            upsertCategoryBudget(environment, matchingCategory, request.getBudget());
            return mapToResponse(matchingCategory, loadBudgetLookup(environmentId));
        }

        Category category = Category.builder()
                .name(request.getName().trim())
                .type(request.getType())
                .emoji(request.getEmoji())
                .colorClass(request.getColorClass())
                .recurring(Boolean.TRUE.equals(request.getRecurring()))
                .environment(environment)
                .parentCategory(parentCategory)
                .createdBy(user)
                .updatedBy(user)
                .build();

        category = categoryRepository.save(category);
        upsertCategoryBudget(environment, category, request.getBudget());
        return mapToResponse(category, loadBudgetLookup(environmentId));
    }

    @Override
    public CategoryResponse updateCategory(UUID environmentId, UUID categoryId, User user, UpdateCategoryRequest request) {
        requireAdminAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        if (request.getName() != null && !request.getName().isBlank()) {
            category.setName(request.getName().trim());
        }

        if (request.getEmoji() != null) {
            category.setEmoji(request.getEmoji());
        }

        if (request.getColorClass() != null) {
            category.setColorClass(request.getColorClass());
        }

        if (request.getRecurring() != null) {
            category.setRecurring(request.getRecurring());
        }

        if (request.getType() != null) {
            category.setType(request.getType());
        }

        category.setUpdatedBy(user);
        category = categoryRepository.save(category);
        upsertCategoryBudget(category.getEnvironment(), category, request.getBudget());
        return mapToResponse(category, loadBudgetLookup(environmentId));
    }

    @Override
    public DeleteCategoryResponse deleteCategory(UUID environmentId, UUID categoryId, User user) {
        requireAdminAccess(environmentId, user.getId());

        Category category = categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Category does not belong to this environment");
        }

        Set<UUID> categoryIds = new LinkedHashSet<>();
        collectCategoryIds(category, categoryIds);

        boolean hasTransactionReferences = transactionRepository.existsByCategoryIdIn(categoryIds);

        if (hasTransactionReferences) {
            archiveCategoryTree(category, Instant.now());
            categoryRepository.save(category);
            return DeleteCategoryResponse.builder()
                .categoryId(categoryId)
                .outcome(DELETE_OUTCOME_DEACTIVATED)
                .active(false)
                .message("Category was archived because it has related transaction records")
                .build();
        }

        // Budget-only references are configuration data and should not block hard delete.
        // Must delete budget_periods first (FK: budget_periods.budget_definition_id → budget_definitions.id).
        List<UUID> budgetDefinitionIds = budgetDefinitionRepository.findAllByCategoryIdIn(categoryIds)
                .stream().map(bd -> bd.getId()).collect(Collectors.toList());
        if (!budgetDefinitionIds.isEmpty()) {
            budgetPeriodRepository.deleteAllByBudgetDefinitionIdIn(budgetDefinitionIds);
        }
        budgetDefinitionRepository.deleteByCategoryIdIn(categoryIds);

        // Delete cascades to subcategories due to orphanRemoval = true
        categoryRepository.delete(category);
        return DeleteCategoryResponse.builder()
            .categoryId(categoryId)
            .outcome(DELETE_OUTCOME_DELETED)
            .active(false)
            .message("Category was permanently deleted")
            .build();
    }

    private void requireReadAccess(UUID envId, UUID userId) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private void requireAdminAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() != EnvironmentRole.ADMIN) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin role required");
        }
    }

    private CategoryResponse mapToResponse(Category category, Map<UUID, BigDecimal> budgetByCategoryId) {
        return CategoryResponse.builder()
                .id(category.getId())
                .name(category.getName())
                .type(category.getType())
                .emoji(category.getEmoji())
                .colorClass(category.getColorClass())
                .recurring(category.isRecurring())
                .active(category.isActive())
                .parentCategoryId(category.getParentCategory() != null ? category.getParentCategory().getId() : null)
            .budget(budgetByCategoryId.getOrDefault(category.getId(), BigDecimal.ZERO))
                .subcategories(category.getSubcategories() != null 
                        ? category.getSubcategories().stream()
                                .filter(Category::isActive)
                    .map(sub -> mapToResponse(sub, budgetByCategoryId))
                                .collect(Collectors.toSet())
                        : java.util.Collections.emptySet())
                .build();
    }

    private CategorySummaryResponse mapToSummaryResponse(
            Category category,
            Map<UUID, BigDecimal> budgetByCategoryId,
            Map<UUID, BigDecimal> directSpentByCategoryId,
            Map<UUID, Map<String, MerchantAccumulator>> directMerchantsByCategoryId,
            Map<UUID, Map<YearMonth, BigDecimal>> monthlyHistoryByCategoryId) {
        List<CategorySummaryResponse> subcategories = (category.getSubcategories() == null
                ? Set.<Category>of()
                : category.getSubcategories())
            .stream()
            .filter(Category::isActive)
            .map(subcategory -> mapToSummaryResponse(subcategory, budgetByCategoryId, directSpentByCategoryId, directMerchantsByCategoryId, monthlyHistoryByCategoryId))
            .sorted(Comparator.comparing(CategorySummaryResponse::getName, String.CASE_INSENSITIVE_ORDER))
            .collect(Collectors.toList());

        BigDecimal ownSpent = directSpentByCategoryId.getOrDefault(category.getId(), BigDecimal.ZERO);
        BigDecimal totalSpent = ownSpent.add(subcategories.stream()
            .map(CategorySummaryResponse::getSpent)
            .reduce(BigDecimal.ZERO, BigDecimal::add));

        Map<String, MerchantAccumulator> mergedMerchants = new HashMap<>();
        directMerchantsByCategoryId.getOrDefault(category.getId(), Map.of()).forEach((name, accumulator) ->
            mergedMerchants.put(name, accumulator.copy())
        );
        subcategories.forEach(subcategory -> subcategory.getMerchants().forEach(merchant ->
            mergedMerchants
                .computeIfAbsent(merchant.getName(), ignored -> new MerchantAccumulator())
                .add(merchant.getAmount(), merchant.getTransactionCount())
        ));

        List<MerchantSummaryResponse> merchants = mergedMerchants.entrySet().stream()
            .map(entry -> MerchantSummaryResponse.builder()
                .name(entry.getKey())
                .amount(entry.getValue().amount)
                .transactionCount(entry.getValue().transactionCount)
                .build())
            .sorted(Comparator.comparing(MerchantSummaryResponse::getAmount).reversed()
                .thenComparing(MerchantSummaryResponse::getName, String.CASE_INSENSITIVE_ORDER))
            .collect(Collectors.toList());

        BigDecimal budget = budgetByCategoryId.getOrDefault(category.getId(), BigDecimal.ZERO);

        // Aggregate monthly history: own + subcategories
        Map<YearMonth, BigDecimal> ownMonthlyHistory = monthlyHistoryByCategoryId.getOrDefault(category.getId(), Map.of());
        Map<YearMonth, BigDecimal> totalMonthlyHistory = new HashMap<>(ownMonthlyHistory);
        for (CategorySummaryResponse sub : subcategories) {
            if (sub.getMonthlyHistory() != null) {
                for (MonthlySpentEntry entry : sub.getMonthlyHistory()) {
                    YearMonth ym = YearMonth.of(entry.getYear(), entry.getMonth());
                    totalMonthlyHistory.merge(ym, entry.getSpent(), BigDecimal::add);
                }
            }
        }
        List<MonthlySpentEntry> monthlyHistory = totalMonthlyHistory.entrySet().stream()
            .map(e -> MonthlySpentEntry.builder()
                .year(e.getKey().getYear())
                .month(e.getKey().getMonthValue())
                .spent(e.getValue())
                .build())
            .sorted(Comparator.comparingInt(MonthlySpentEntry::getYear).thenComparingInt(MonthlySpentEntry::getMonth))
            .collect(Collectors.toList());

        return CategorySummaryResponse.builder()
            .id(category.getId())
            .name(category.getName())
            .type(category.getType())
            .emoji(category.getEmoji())
            .colorClass(category.getColorClass())
            .recurring(category.isRecurring())
            .active(category.isActive())
            .parentCategoryId(category.getParentCategory() != null ? category.getParentCategory().getId() : null)
            .budget(budget)
            .spent(totalSpent)
            .outcome(determineOutcome(category.getType(), totalSpent, budget))
            .merchants(merchants)
            .subcategories(subcategories)
            .monthlyHistory(monthlyHistory)
            .build();
    }

    private String determineOutcome(TransactionType type, BigDecimal amount, BigDecimal budget) {
        if (budget == null || budget.compareTo(BigDecimal.ZERO) <= 0) {
            return type == TransactionType.INCOME ? "NO_TARGET" : "NO_BUDGET";
        }

        int comparison = amount.compareTo(budget);
        if (type == TransactionType.INCOME) {
            if (comparison > 0) {
                return "ABOVE_TARGET";
            }
            if (comparison == 0) {
                return "AT_TARGET";
            }
            return "ON_TRACK";
        }

        if (comparison > 0) {
            return "OVER_BUDGET";
        }
        if (comparison == 0) {
            return "AT_LIMIT";
        }
        return "ON_TRACK";
    }

    private String resolveMerchantLabel(Transaction transaction) {
        if (transaction.getMerchant() != null && !transaction.getMerchant().isBlank()) {
            return transaction.getMerchant().trim();
        }
        if (transaction.getDescription() != null && !transaction.getDescription().isBlank()) {
            return transaction.getDescription().trim();
        }
        return "Unassigned";
    }

    private Instant startOfCurrentMonthUtc() {
        return ZonedDateTime.now(ZoneOffset.UTC)
            .withDayOfMonth(1)
            .toLocalDate()
            .atStartOfDay(ZoneOffset.UTC)
            .toInstant();
    }

    private Instant startOfNextMonthUtc() {
        return ZonedDateTime.now(ZoneOffset.UTC)
            .withDayOfMonth(1)
            .plusMonths(1)
            .toLocalDate()
            .atStartOfDay(ZoneOffset.UTC)
            .toInstant();
    }

    private static final class MerchantAccumulator {
        private BigDecimal amount = BigDecimal.ZERO;
        private long transactionCount = 0;

        private void add(BigDecimal increment) {
            add(increment, 1);
        }

        private void add(BigDecimal increment, long countIncrement) {
            amount = amount.add(increment == null ? BigDecimal.ZERO : increment);
            transactionCount += countIncrement;
        }

        private MerchantAccumulator copy() {
            MerchantAccumulator copy = new MerchantAccumulator();
            copy.amount = amount;
            copy.transactionCount = transactionCount;
            return copy;
        }
    }

        private Map<UUID, BigDecimal> loadBudgetLookup(UUID environmentId) {
        return budgetDefinitionRepository.findAllByEnvironmentIdAndActiveTrue(environmentId)
            .stream()
            .collect(Collectors.toMap(
                definition -> definition.getCategory().getId(),
                BudgetDefinition::getLimitAmount,
                (left, right) -> right,
                HashMap::new
            ));
        }

        private void upsertCategoryBudget(Environment environment, Category category, BigDecimal budget) {
        if (budget == null) {
            return;
        }

        BigDecimal normalizedBudget = budget.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            String currency = (environment.getBaseCurrency() == null || environment.getBaseCurrency().isBlank())
                ? "PLN"
                : environment.getBaseCurrency();

        BudgetDefinition definition = budgetDefinitionRepository
            .findFirstByEnvironmentIdAndCategoryIdAndActiveTrueOrderByUpdatedAtDesc(environment.getId(), category.getId())
            .orElseGet(() -> BudgetDefinition.builder()
                .environment(environment)
                .category(category)
                .name(category.getName())
                    .currency(currency)
                .periodType(BudgetPeriodType.MONTHLY)
                .active(true)
                .build());

        definition.setName(category.getName());
            definition.setCurrency(currency);
        definition.setLimitAmount(normalizedBudget);
        definition.setActive(true);
        budgetDefinitionRepository.save(definition);
        }

    private void collectCategoryIds(Category category, Set<UUID> categoryIds) {
        categoryIds.add(category.getId());
        if (category.getSubcategories() == null) {
            return;
        }

        for (Category subcategory : category.getSubcategories()) {
            collectCategoryIds(subcategory, categoryIds);
        }
    }

    private void archiveCategoryTree(Category category, Instant archivedAt) {
        category.setActive(false);
        category.setArchivedAt(archivedAt);

        if (category.getSubcategories() == null) {
            return;
        }

        for (Category subcategory : category.getSubcategories()) {
            archiveCategoryTree(subcategory, archivedAt);
        }
    }
}
