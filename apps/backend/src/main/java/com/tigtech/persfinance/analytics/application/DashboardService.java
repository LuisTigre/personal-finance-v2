package com.tigtech.persfinance.analytics.application;
import com.tigtech.persfinance.analytics.api.TransactionPreviewDto;
import com.tigtech.persfinance.analytics.api.DashboardOverviewResponse;
import com.tigtech.persfinance.analytics.api.DashboardBudgetsResponse;
import com.tigtech.persfinance.analytics.api.DashboardAnalyticsResponse;
import com.tigtech.persfinance.analytics.api.BudgetGlobalSummary;
import com.tigtech.persfinance.analytics.api.BudgetDetailDto;
import com.tigtech.persfinance.analytics.api.BudgetAlertDto;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.identity.domain.Environment;

import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.application.AccountSpending;
import com.tigtech.persfinance.ledger.application.CurrencyConversionService;
import com.tigtech.persfinance.planning.application.BudgetService;
import com.tigtech.persfinance.planning.application.BudgetPeriodSummaryResponse;
import com.tigtech.persfinance.analytics.api.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;
    private final EnvironmentRepository environmentRepository;
    private final CurrencyConversionService conversionService;
    private final BudgetService budgetService;

    @Transactional(readOnly = true)
    public DashboardOverviewResponse getOverview(UUID environmentId, LocalDate from, LocalDate to) {
        String baseCurrency = resolveBaseCurrency(environmentId);
        LocalDate today = LocalDate.now();

        // 1. Balances — convert each account balance to base currency
        List<Account> accounts = accountRepository.findAllByEnvironmentId(environmentId);
        BigDecimal totalBalance = accounts.stream()
                .map(a -> conversionService.convert(a.getBalance(), a.getCurrency(), baseCurrency, today))
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        java.time.Instant start = from.atStartOfDay(ZoneId.of("UTC")).toInstant();
        java.time.Instant end = to.plusDays(1).atStartOfDay(ZoneId.of("UTC")).toInstant();

        // 2. Cash Flow — convert each transaction amount to base currency
        BigDecimal income  = sumConverted(environmentId, TransactionType.INCOME,  start, end, baseCurrency);
        BigDecimal expense = sumConverted(environmentId, TransactionType.EXPENSE, start, end, baseCurrency);
        BigDecimal net = income.subtract(expense);

        // 3. Recent Transactions
        List<TransactionPreviewDto> recent = transactionRepository.findRecentTransactions(environmentId, PageRequest.of(0, 5))
                .stream()
                .map(this::mapToPreview)
                .toList();

        // 4. Budget Alerts
        List<BudgetPeriodSummaryResponse> allBudgets = budgetService.getBudgetSummary(environmentId);
        List<BudgetAlertDto> alerts = allBudgets.stream()
                .sorted(Comparator.comparing(BudgetPeriodSummaryResponse::getProgressPercent).reversed())
                .limit(5)
                .map(b -> new BudgetAlertDto(
                        b.getBudgetDefinitionId(),
                        b.getName(),
                        b.getLimitAmount(),
                        b.getSpentAmount(),
                        b.getRemainingAmount(),
                        b.getProgressPercent()
                ))
                .toList();

        return new DashboardOverviewResponse(totalBalance, income, expense, net, baseCurrency, recent, alerts);
    }

    @Transactional(readOnly = true)
    public DashboardBudgetsResponse getBudgetsDashboard(UUID environmentId) {
        List<BudgetPeriodSummaryResponse> periods = budgetService.getBudgetSummary(environmentId);

        BigDecimal totalLimit = BigDecimal.ZERO;
        BigDecimal totalSpent = BigDecimal.ZERO;

        List<BudgetDetailDto> details = new ArrayList<>();

        for (BudgetPeriodSummaryResponse p : periods) {
            totalLimit = totalLimit.add(p.getLimitAmount());
            totalSpent = totalSpent.add(p.getSpentAmount());
            
            details.add(new BudgetDetailDto(
                    p.getBudgetPeriodId(),
                    p.getName(),
                    p.getCategoryName(), // Category handles
                    p.getPeriodStart() + " - " + p.getPeriodEnd(),
                    p.getLimitAmount(),
                    p.getSpentAmount(),
                    p.getRemainingAmount(),
                    p.getProgressPercent()
            ));
        }

        BudgetGlobalSummary summary = new BudgetGlobalSummary(
                totalLimit, 
                totalSpent, 
                totalLimit.subtract(totalSpent)
        );

        return new DashboardBudgetsResponse(summary, details);
    }

    @Transactional(readOnly = true)
    public DashboardAnalyticsResponse getAnalytics(UUID environmentId, LocalDate from, LocalDate to) {
        java.time.Instant start = from.atStartOfDay(ZoneId.of("UTC")).toInstant();
        java.time.Instant end = to.plusDays(1).atStartOfDay(ZoneId.of("UTC")).toInstant();

        // Spend by Category
        Map<String, BigDecimal> spendMap = new HashMap<>();
        List<Object[]> nonItemized = transactionRepository.sumNonItemizedExpensesByCategory(environmentId, start, end, AccountSpending.RULE_START);
        mergeIntoMap(spendMap, nonItemized);
        List<Object[]> itemized = transactionRepository.sumChildExpensesByCategory(environmentId, start, end, AccountSpending.RULE_START);
        mergeIntoMap(spendMap, itemized);

        // Income by Category
        Map<String, BigDecimal> incomeMap = new HashMap<>();
        List<Object[]> incomeData = transactionRepository.sumIncomeByCategory(environmentId, start, end);
        mergeIntoMap(incomeMap, incomeData);

        // Trend
        Map<String, BigDecimal> trendMap = new TreeMap<>(); 
        List<Object[]> dailyData = transactionRepository.getDailyExpenseTrendNative(environmentId, start, end, AccountSpending.RULE_START);
        for (Object[] row : dailyData) {
            Object dateObj = row[0];
            BigDecimal amount = (BigDecimal) row[1];
            if (dateObj != null && amount != null) {
                trendMap.put(dateObj.toString(), amount);
            }
        }

        // Top Merchants
        Map<String, BigDecimal> topMerchants = new LinkedHashMap<>();
        List<Object[]> merchantsData = transactionRepository.getTopMerchants(environmentId, start, end, AccountSpending.RULE_START, PageRequest.of(0, 10));
        for (Object[] row : merchantsData) {
            String merchant = (String) row[0];
            BigDecimal amount = (BigDecimal) row[1];
            if (merchant != null && amount != null) {
                topMerchants.put(merchant, amount);
            }
        }

        return new DashboardAnalyticsResponse(spendMap, incomeMap, trendMap, topMerchants);
    }

    private void mergeIntoMap(Map<String, BigDecimal> map, List<Object[]> data) {
        for (Object[] row : data) {
            String cat = (String) row[0];
            BigDecimal amt = (BigDecimal) row[1];
            if (cat != null && amt != null) {
                map.merge(cat, amt, BigDecimal::add);
            }
        }
    }

    private TransactionPreviewDto mapToPreview(Transaction t) {
        return new TransactionPreviewDto(
                t.getId(),
                t.getAmount(),
                t.getCategory() != null ? t.getCategory().getName() : "Uncategorized",
                t.getCurrency(),
                t.getTransactionDate(),
                t.getType().name(),
                t.getDescription()
        );
    }

    // ── helpers ─────────────────────────────────────────────────────────────

    private BigDecimal sumConverted(UUID environmentId, TransactionType type,
                                     java.time.Instant start, java.time.Instant end,
                                     String baseCurrency) {
        List<Transaction> txs = transactionRepository.findPostedByTypeAndDate(environmentId, type, start, end);
        LocalDate today = LocalDate.now();
        return txs.stream()
                .filter(t -> type != TransactionType.EXPENSE || AccountSpending.countsAsExpense(t))
                .map(t -> conversionService.convert(t.getAmount(), t.getCurrency(), baseCurrency, today))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private String resolveBaseCurrency(UUID environmentId) {
        return environmentRepository.findById(environmentId)
                .map(e -> e.getBaseCurrency() != null ? e.getBaseCurrency() : "PLN")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));
    }
}
