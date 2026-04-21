package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.Account;
import com.tigtech.persfinance.domain.BudgetDefinition;
import com.tigtech.persfinance.domain.BudgetPeriod;
import com.tigtech.persfinance.domain.Category;
import com.tigtech.persfinance.domain.Environment;
import com.tigtech.persfinance.domain.Transaction;
import com.tigtech.persfinance.repository.AccountRepository;
import com.tigtech.persfinance.repository.BudgetDefinitionRepository;
import com.tigtech.persfinance.repository.BudgetPeriodRepository;
import com.tigtech.persfinance.repository.CategoryRepository;
import com.tigtech.persfinance.repository.EnvironmentMemberRepository;
import com.tigtech.persfinance.repository.EnvironmentRepository;
import com.tigtech.persfinance.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class EnvironmentDataService {

    private final TransactionRepository transactionRepository;
    private final BudgetDefinitionRepository budgetDefinitionRepository;
    private final BudgetPeriodRepository budgetPeriodRepository;
    private final AccountRepository accountRepository;
    private final CategoryRepository categoryRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final EnvironmentRepository environmentRepository;

    @Transactional
    public void deleteEnvironmentCompletely(Environment environment) {
        List<Transaction> transactions = transactionRepository.findAllByEnvironmentId(environment.getId());
        if (!transactions.isEmpty()) {
            // Entity deletion ensures transaction items are removed via cascade.
            transactionRepository.deleteAll(transactions);
        }

        List<BudgetDefinition> budgetDefinitions = budgetDefinitionRepository.findAllByEnvironmentId(environment.getId());
        if (!budgetDefinitions.isEmpty()) {
            List<BudgetPeriod> budgetPeriods = budgetPeriodRepository.findAllByBudgetDefinitionIn(budgetDefinitions);
            if (!budgetPeriods.isEmpty()) {
                budgetPeriodRepository.deleteAll(budgetPeriods);
            }
            budgetDefinitionRepository.deleteAll(budgetDefinitions);
        }

        List<Account> accounts = accountRepository.findAllByEnvironmentId(environment.getId());
        if (!accounts.isEmpty()) {
            accountRepository.deleteAll(accounts);
        }

        List<Category> categories = categoryRepository.findAllByEnvironmentId(environment.getId());
        if (!categories.isEmpty()) {
            categoryRepository.deleteAll(categories);
        }

        environmentMemberRepository.deleteAllByEnvironmentId(environment.getId());
        environmentRepository.delete(environment);
    }
}
