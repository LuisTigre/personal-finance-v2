package com.tigtech.persfinance.planning.application;
import com.tigtech.persfinance.planning.api.UpdateBudgetDefinitionRequest;
import com.tigtech.persfinance.planning.api.CreateBudgetDefinitionRequest;
import com.tigtech.persfinance.planning.api.BudgetDefinitionResponse;
import com.tigtech.persfinance.planning.domain.BudgetPeriod;
import com.tigtech.persfinance.planning.domain.BudgetDefinition;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.planning.infrastructure.BudgetPeriodRepository;
import com.tigtech.persfinance.planning.infrastructure.BudgetDefinitionRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.domain.Environment;

import com.tigtech.persfinance.planning.api.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class BudgetService {

    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;
    private final CategoryRepository categoryRepository;
    private final EnvironmentRepository environmentRepository;
    private final TransactionRepository transactionRepository;

    public BudgetDefinitionResponse createBudgetDefinition(UUID environmentId, CreateBudgetDefinitionRequest request) {
        Environment env = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));

        if (!category.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category does not belong to this environment");
        }

        String environmentCurrency = resolveEnvironmentCurrency(env);
        validateRequestedCurrency(request.getCurrency(), environmentCurrency);

        BudgetDefinition definition = BudgetDefinition.builder()
                .environment(env)
                .name(request.getName())
                .category(category)
            .currency(environmentCurrency)
                .limitAmount(request.getLimitAmount())
                .periodType(request.getPeriodType())
                .active(true)
                .build();

        definition = budgetDefinitionRepository.save(definition);
        return mapToResponse(definition);
    }

    @Transactional(readOnly = true)
    public List<BudgetDefinitionResponse> listBudgetDefinitions(UUID environmentId) {
        return budgetDefinitionRepository.findAllByEnvironmentIdAndActiveTrue(environmentId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    public BudgetDefinitionResponse updateBudgetDefinition(UUID environmentId, UUID id, UpdateBudgetDefinitionRequest request) {
        BudgetDefinition definition = budgetDefinitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Budget definition not found"));

        if (!definition.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        if (request.getName() != null) definition.setName(request.getName());
        if (request.getLimitAmount() != null) definition.setLimitAmount(request.getLimitAmount());
        if (request.getCategoryId() != null) {
            Category category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
            if (!category.getEnvironment().getId().equals(environmentId)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category does not belong to this environment");
            }
            definition.setCategory(category);
        }
        String environmentCurrency = resolveEnvironmentCurrency(definition.getEnvironment());
        if (request.getCurrency() != null) {
            validateRequestedCurrency(request.getCurrency(), environmentCurrency);
        }
        definition.setCurrency(environmentCurrency);
        if (request.getActive() != null) definition.setActive(request.getActive());

        definition = budgetDefinitionRepository.save(definition);
        return mapToResponse(definition);
    }

    public void deactivateBudgetDefinition(UUID environmentId, UUID id) {
        BudgetDefinition definition = budgetDefinitionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Budget definition not found"));

        if (!definition.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        definition.setActive(false);
        budgetDefinitionRepository.save(definition);
    }

    @Transactional(readOnly = true)
    public List<BudgetPeriodSummaryResponse> getBudgetSummary(UUID environmentId) {
        LocalDate now = LocalDate.now();
        List<BudgetPeriod> activePeriods = budgetPeriodRepository.findActiveByEnvironment(environmentId, now);

        return activePeriods.stream()
                .map(this::mapToSummaryResponse)
                .collect(Collectors.toList());
    }

    private BudgetDefinitionResponse mapToResponse(BudgetDefinition d) {
        return BudgetDefinitionResponse.builder()
                .id(d.getId())
                .name(d.getName())
                .categoryId(d.getCategory().getId())
                .categoryName(d.getCategory().getName())
                .categoryEmoji(d.getCategory().getEmoji())
                .limitAmount(d.getLimitAmount())
                .periodType(d.getPeriodType())
                .active(d.isActive())
                .build();
    }

    private BudgetPeriodSummaryResponse mapToSummaryResponse(BudgetPeriod p) {
        BigDecimal spent = calculateSpent(p);
        BigDecimal limit = p.getBudgetDefinition().getLimitAmount();
        BigDecimal remaining = limit.subtract(spent);
        BigDecimal percent = limit.compareTo(BigDecimal.ZERO) > 0 
                ? spent.multiply(new BigDecimal(100)).divide(limit, 2, RoundingMode.HALF_UP) 
                : BigDecimal.ZERO;

        return BudgetPeriodSummaryResponse.builder()
                .budgetDefinitionId(p.getBudgetDefinition().getId())
                .budgetPeriodId(p.getId())
                .name(p.getBudgetDefinition().getName())
                .categoryId(p.getBudgetDefinition().getCategory().getId())
                .categoryName(p.getBudgetDefinition().getCategory().getName())
                .categoryEmoji(p.getBudgetDefinition().getCategory().getEmoji())
                .limitAmount(limit)
                .spentAmount(spent)
                .remainingAmount(remaining)
                .progressPercent(percent)
                .periodStart(p.getPeriodStart())
                .periodEnd(p.getPeriodEnd())
                .build();
    }

    private BigDecimal calculateSpent(BudgetPeriod period) {
        Instant start = period.getPeriodStart().atStartOfDay(ZoneId.of("UTC")).toInstant();
        Instant end = period.getPeriodEnd().plusDays(1).atStartOfDay(ZoneId.of("UTC")).toInstant();
        UUID categoryId = period.getBudgetDefinition().getCategory().getId();
        UUID envId = period.getBudgetDefinition().getEnvironment().getId();

        BigDecimal nonItemized = transactionRepository.sumNonItemizedExpenses(envId, categoryId, start, end, com.tigtech.persfinance.ledger.application.AccountSpending.RULE_START);
        BigDecimal itemized = transactionRepository.sumChildExpensesByCategoryId(envId, categoryId, start, end, com.tigtech.persfinance.ledger.application.AccountSpending.RULE_START);
        
        if (nonItemized == null) nonItemized = BigDecimal.ZERO;
        if (itemized == null) itemized = BigDecimal.ZERO;

        return nonItemized.add(itemized);
    }

    private String resolveEnvironmentCurrency(Environment environment) {
        if (environment.getBaseCurrency() == null || environment.getBaseCurrency().isBlank()) {
            return "PLN";
        }
        return environment.getBaseCurrency().trim().toUpperCase(java.util.Locale.ROOT);
    }

    private void validateRequestedCurrency(String requestedCurrency, String environmentCurrency) {
        if (requestedCurrency == null || requestedCurrency.isBlank()) {
            return;
        }
        String normalizedRequested = requestedCurrency.trim().toUpperCase(java.util.Locale.ROOT);
        if (!normalizedRequested.equals(environmentCurrency)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Budget currency must match workspace base currency");
        }
    }
}
