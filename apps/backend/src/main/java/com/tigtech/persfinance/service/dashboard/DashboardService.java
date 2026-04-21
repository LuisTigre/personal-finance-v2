package com.tigtech.persfinance.service.dashboard;

import com.tigtech.persfinance.domain.Transaction;
import com.tigtech.persfinance.domain.TransactionType;
import com.tigtech.persfinance.repository.AccountRepository;
import com.tigtech.persfinance.repository.TransactionItemRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import com.tigtech.persfinance.service.budget.BudgetService;
import com.tigtech.persfinance.web.dto.budget.BudgetPeriodSummaryResponse;
import com.tigtech.persfinance.web.dto.dashboard.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final TransactionRepository transactionRepository;
    private final TransactionItemRepository transactionItemRepository;
    private final AccountRepository accountRepository;
    private final BudgetService budgetService;

    @Transactional(readOnly = true)
    public DashboardOverviewResponse getOverview(UUID environmentId, LocalDate from, LocalDate to) {
        // 1. Balances
        BigDecimal totalBalance = accountRepository.sumTotalBalanceByEnvironment(environmentId);

        java.time.Instant start = from.atStartOfDay(ZoneId.of("UTC")).toInstant();
        java.time.Instant end = to.plusDays(1).atStartOfDay(ZoneId.of("UTC")).toInstant();

        // 2. Cash Flow
        BigDecimal income = transactionRepository.sumTotalByTypeAndDate(environmentId, TransactionType.INCOME, start, end);
        BigDecimal expense = transactionRepository.sumTotalByTypeAndDate(environmentId, TransactionType.EXPENSE, start, end);
        BigDecimal net = (income != null ? income : BigDecimal.ZERO).subtract(expense != null ? expense : BigDecimal.ZERO);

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

        return new DashboardOverviewResponse(totalBalance, income, expense, net, recent, alerts);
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
        List<Object[]> nonItemized = transactionRepository.sumNonItemizedExpensesByCategory(environmentId, start, end);
        mergeIntoMap(spendMap, nonItemized);
        List<Object[]> itemized = transactionItemRepository.sumItemizedExpensesByCategory(environmentId, start, end);
        mergeIntoMap(spendMap, itemized);

        // Income by Category
        Map<String, BigDecimal> incomeMap = new HashMap<>();
        List<Object[]> incomeData = transactionRepository.sumIncomeByCategory(environmentId, start, end);
        mergeIntoMap(incomeMap, incomeData);

        // Trend
        Map<String, BigDecimal> trendMap = new TreeMap<>(); 
        List<Object[]> dailyData = transactionRepository.getDailyExpenseTrendNative(environmentId, start, end);
        for (Object[] row : dailyData) {
            Object dateObj = row[0];
            BigDecimal amount = (BigDecimal) row[1];
            if (dateObj != null && amount != null) {
                trendMap.put(dateObj.toString(), amount);
            }
        }

        // Top Merchants
        Map<String, BigDecimal> topMerchants = new LinkedHashMap<>();
        List<Object[]> merchantsData = transactionRepository.getTopMerchants(environmentId, start, end, PageRequest.of(0, 10));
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
}
