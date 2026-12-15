package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.BankRepository;
import com.tigtech.persfinance.ledger.domain.Bank;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.api.AccountResponse;
import com.tigtech.persfinance.ledger.api.CreateAccountRequest;
import com.tigtech.persfinance.ledger.api.UpdateAccountRequest;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentType;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class AccountServiceImpl implements AccountService {

        private static final Set<String> SUPPORTED_CURRENCIES = Set.of("EUR", "USD", "PLN", "AOA");

    private final AccountRepository accountRepository;
    private final BankRepository bankRepository;
    private final CategoryRepository categoryRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final TransactionRepository transactionRepository;
    private final DefaultCategoryBootstrapService defaultCategoryBootstrapService;
    private final DebtTypeService debtTypeService;

    @Override
    public AccountResponse createAccount(UUID environmentId, User user, CreateAccountRequest request) {
        requireAdminAccess(environmentId, user.getId());

        Environment env = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        // Resolve the account currency (validate and normalize)
        String accountCurrency = resolveAndValidateCurrency(request.getCurrency(), "PLN");

        // Card Uniqueness Constraint
        if (request.getMaskedNumber() != null && !request.getMaskedNumber().isBlank()) {
            if (accountRepository.existsByMaskedNumberAndActiveTrue(request.getMaskedNumber())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Unfortunately, this card is already in use in another workspace."
                );
            }
        }

        // Bootstrap missing workspace data before saving the account.
        // This also repairs older broken personal workspaces that have accounts but no categories.
        if (env.getType() == EnvironmentType.PERSONAL) {
            boolean categoriesMissing = categoryRepository.findAllByEnvironmentId(environmentId).isEmpty();
            if (categoriesMissing) {
                // Align workspace currency with the selected account currency before bootstrapping defaults.
                if (!env.getBaseCurrency().equals(accountCurrency)) {
                    env.setBaseCurrency(accountCurrency);
                    env = environmentRepository.save(env);
                }
                defaultCategoryBootstrapService.seedDefaults(env);
            }
        }

        Account account = Account.builder()
                .name(request.getName())
                .currency(accountCurrency)
                .balance(request.getInitialBalance() != null ? request.getInitialBalance() : BigDecimal.ZERO)
                .provider(request.getProvider())
                .bank(resolveBank(request.getBankId()))
                .maskedNumber(request.getMaskedNumber())
                .monthlyPayment(validPlan(request.getMonthlyPayment()))
                .accountType(request.getAccountType())
                .category(request.getCategory())
                .environment(env)
                .createdBy(user)
                .updatedBy(user)
                .build();
        if (isDebt(account) && request.getDebtTypeId() != null) {
            account.setDebtType(debtTypeService.find(environmentId, request.getDebtTypeId()));
        }

        account = accountRepository.save(account);
        return mapToResponse(account);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountResponse> getAccountsForEnvironment(UUID environmentId, User user) {
        requireReadAccess(environmentId, user.getId());
        
        return accountRepository.findAllByEnvironmentIdAndActiveTrue(environmentId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public AccountResponse getAccountDetails(UUID environmentId, UUID accountId, User user) {
        requireReadAccess(environmentId, user.getId());
        
        Account account = accountRepository.findByIdAndEnvironmentIdAndActiveTrue(accountId, environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        return mapToResponse(account);
    }

    @Override
    public AccountResponse updateAccount(UUID environmentId, UUID accountId, User user, UpdateAccountRequest request) {
        requireAdminAccess(environmentId, user.getId());

        Account account = accountRepository.findByIdAndEnvironmentIdAndActiveTrue(accountId, environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        account.setName(request.getName());
        account.setCurrency(resolveAndValidateCurrency(request.getCurrency(), account.getCurrency()));
        if (request.getBalance() != null) {
            account.setBalance(request.getBalance());
        }
        account.setProvider(request.getProvider());
        account.setBank(resolveBank(request.getBankId()));
        account.setMaskedNumber(request.getMaskedNumber());
        if (request.getMonthlyPayment() != null) {
            account.setMonthlyPayment(validPlan(request.getMonthlyPayment()));
        }
        account.setAccountType(request.getAccountType());
        account.setCategory(request.getCategory());
        if (!isDebt(account) || request.isClearDebtType()) {
            // Only debts have a debt type.
            account.setDebtType(null);
        } else if (request.getDebtTypeId() != null) {
            account.setDebtType(debtTypeService.find(environmentId, request.getDebtTypeId()));
        }
        account.setUpdatedBy(user);

        return mapToResponse(accountRepository.save(account));
    }

    @Override
    public void deleteAccount(UUID environmentId, UUID accountId, User user) {
        requireAdminAccess(environmentId, user.getId());
        
        Account account = accountRepository.findByIdAndEnvironmentIdAndActiveTrue(accountId, environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        if (transactionRepository.hasRelatedTransactions(accountId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot delete account with existing transactions");
        }

        account.setActive(false);
        accountRepository.save(account);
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

    /** Debts to people and loans; credit cards have no debt type. */
    private static boolean isDebt(Account account) {
        return account.getCategory() == AccountCategory.LOANS;
    }

    /** A monthly payment must be positive; zero means no plan. */
    private static BigDecimal validPlan(BigDecimal monthlyPayment) {
        if (monthlyPayment == null || monthlyPayment.signum() == 0) {
            return null;
        }
        if (monthlyPayment.signum() < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "monthlyPayment must be > 0");
        }
        return monthlyPayment;
    }

    private AccountResponse mapToResponse(Account account) {
        return AccountResponse.builder()
                .id(account.getId())
                .name(account.getName())
                .currency(account.getCurrency())
                .balance(account.getBalance())
                .provider(account.getProvider())
                .bankId(account.getBank() != null ? account.getBank().getId() : null)
                .maskedNumber(account.getMaskedNumber())
                .monthlyPayment(account.getMonthlyPayment())
                .debtTypeId(account.getDebtType() != null ? account.getDebtType().getId() : null)
                .debtTypeName(account.getDebtType() != null ? account.getDebtType().getName() : null)
                .debtTypeEmoji(account.getDebtType() != null ? account.getDebtType().getEmoji() : null)
                .accountType(account.getAccountType())
                .category(account.getCategory())
                .createdAt(account.getCreatedAt())
                .authorName(account.getCreatedBy() != null ? account.getCreatedBy().getDisplayName() : null)
                .updatedByName(account.getUpdatedBy() != null ? account.getUpdatedBy().getDisplayName() : null)
                .build();
    }

    private Bank resolveBank(UUID bankId) {
        if (bankId == null) {
            return null;
        }
        return bankRepository.findById(bankId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bank not found"));
    }

    private String resolveAndValidateCurrency(String rawCurrency, String fallbackCurrency) {
        String normalized = (rawCurrency == null || rawCurrency.isBlank() ? fallbackCurrency : rawCurrency)
                .trim()
                .toUpperCase(Locale.ROOT);

        if (!SUPPORTED_CURRENCIES.contains(normalized)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported currency. Allowed: EUR, USD, PLN, AOA"
            );
        }

        return normalized;
    }
}
