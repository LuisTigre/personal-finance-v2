package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.infrastructure.DebtTypeRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.shared.events.EnvironmentCreatedEvent;
import com.tigtech.persfinance.shared.events.EnvironmentDeletionRequestedEvent;
import com.tigtech.persfinance.shared.events.PersonalEnvironmentCreatedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.UUID;

/**
 * Ledger work that identity used to call directly. Listeners are synchronous
 * and run inside the publisher's transaction, as the direct calls did.
 */
@Component
@RequiredArgsConstructor
public class LedgerEnvironmentListener {

    private final EnvironmentRepository environmentRepository;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;
    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;
    private final CategoryRepository categoryRepository;
    private final DebtTypeService debtTypeService;
    private final DebtTypeRepository debtTypeRepository;

    @EventListener
    public void onPersonalEnvironmentCreated(PersonalEnvironmentCreatedEvent event) {
        // Seed default categories for the new personal workspace
        Environment environment = load(event.environmentId());
        defaultCategoryBootstrapService.seedDefaults(environment);
        debtTypeService.seedDefaults(environment);
    }

    @EventListener
    public void onEnvironmentCreated(EnvironmentCreatedEvent event) {
        debtTypeService.seedDefaults(load(event.environmentId()));
        if (event.templateEnvironmentId() == null) {
            return;
        }
        defaultCategoryBootstrapService.copyExpenseCategoriesFromEnvironment(
                load(event.templateEnvironmentId()), load(event.environmentId()));
    }

    @EventListener
    @Order(EnvironmentDeletionRequestedEvent.ORDER_TRANSACTIONS)
    public void deleteTransactions(EnvironmentDeletionRequestedEvent event) {
        List<Transaction> transactions = transactionRepository.findAllByEnvironmentId(event.environmentId());
        if (!transactions.isEmpty()) {
            // Entity deletion ensures transaction items are removed via cascade.
            transactionRepository.deleteAll(transactions);
        }
    }

    @EventListener
    @Order(EnvironmentDeletionRequestedEvent.ORDER_ACCOUNTS_AND_CATEGORIES)
    public void deleteAccountsAndCategories(EnvironmentDeletionRequestedEvent event) {
        List<Account> accounts = accountRepository.findAllByEnvironmentId(event.environmentId());
        if (!accounts.isEmpty()) {
            accountRepository.deleteAll(accounts);
        }
        // After the accounts that point to them.
        debtTypeRepository.deleteAllByEnvironmentId(event.environmentId());

        List<Category> categories = categoryRepository.findAllByEnvironmentId(event.environmentId());
        if (!categories.isEmpty()) {
            categoryRepository.deleteAll(categories);
        }
    }

    private Environment load(UUID environmentId) {
        // Same transaction as the publisher, so this returns the managed instance it holds.
        return environmentRepository.findById(environmentId)
                .orElseThrow(() -> new IllegalStateException("Environment not found: " + environmentId));
    }
}
