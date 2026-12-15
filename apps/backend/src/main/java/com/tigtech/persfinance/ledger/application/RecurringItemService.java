package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.ledger.api.LinkRecurringRequest;
import com.tigtech.persfinance.ledger.api.RecurringItemRequest;
import com.tigtech.persfinance.ledger.api.RecurringItemResponse;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.domain.RecurringAmountMode;
import com.tigtech.persfinance.ledger.domain.RecurringAutoReview;
import com.tigtech.persfinance.ledger.domain.RecurringFrequencyUnit;
import com.tigtech.persfinance.ledger.domain.RecurringItem;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.infrastructure.RecurringItemRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Recurring bills, subscriptions and income of an environment, kept on the server so every
 * device and member sees the same list. A payment is a real transaction linked to its item;
 * linking it moves the item's next date past that payment.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RecurringItemService {

    /** How far back the list returns payments: a year, plus the month before it. */
    private static final int PAYMENT_MONTHS = 13;

    private final RecurringItemRepository recurringItemRepository;
    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;
    private final AccountRepository accountRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;

    @Transactional(readOnly = true)
    public List<RecurringItemResponse> list(UUID environmentId, User user) {
        requireMember(environmentId, user);
        List<RecurringItem> items = recurringItemRepository.findAllByEnvironmentIdOrderByNextDateAsc(environmentId);
        if (items.isEmpty()) {
            return List.of();
        }
        Instant since = LocalDate.now(ZoneOffset.UTC).minusMonths(PAYMENT_MONTHS).atStartOfDay(ZoneOffset.UTC).toInstant();
        Map<UUID, List<Transaction>> payments = transactionRepository
                .findRecurringPayments(items.stream().map(RecurringItem::getId).toList(), since).stream()
                .collect(Collectors.groupingBy(t -> t.getRecurringItem().getId()));
        return items.stream().map(item -> toResponse(item, payments.getOrDefault(item.getId(), List.of()))).toList();
    }

    public RecurringItemResponse create(UUID environmentId, User user, RecurringItemRequest request) {
        requireWrite(environmentId, user);
        Environment environment = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));
        RecurringItem item = RecurringItem.builder()
                .environment(environment)
                .createdBy(user)
                .build();
        apply(item, environment, request);
        item.setUpdatedBy(user);
        return toResponse(recurringItemRepository.save(item), List.of());
    }

    public RecurringItemResponse update(UUID environmentId, UUID itemId, User user, RecurringItemRequest request) {
        requireWrite(environmentId, user);
        RecurringItem item = find(environmentId, itemId);
        apply(item, item.getEnvironment(), request);
        item.setUpdatedBy(user);
        return toResponse(recurringItemRepository.save(item), payments(item));
    }

    /** Its transactions stay; they only lose the link. */
    public void delete(UUID environmentId, UUID itemId, User user) {
        requireWrite(environmentId, user);
        RecurringItem item = find(environmentId, itemId);
        transactionRepository.findRecurringPayments(List.of(item.getId()), Instant.EPOCH)
                .forEach(t -> t.setRecurringItem(null));
        recurringItemRepository.delete(item);
    }

    public RecurringItemResponse link(UUID environmentId, UUID transactionId, User user, LinkRecurringRequest request) {
        requireWrite(environmentId, user);
        Transaction tx = findTransaction(environmentId, transactionId);
        RecurringItem item = find(environmentId, request.getRecurringItemId());
        if (tx.getParent() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link the whole receipt, not one of its lines");
        }
        if (tx.getStatus() == TransactionStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is deleted");
        }
        boolean sameItem = tx.getRecurringItem() != null && tx.getRecurringItem().getId().equals(item.getId());
        tx.setRecurringItem(item);
        if (item.getAutoReview() == RecurringAutoReview.ALWAYS
                || (item.getAutoReview() == RecurringAutoReview.EXACT && tx.getAmount() != null
                    && tx.getAmount().abs().compareTo(item.getAmount()) == 0)) {
            tx.setReviewed(true);
        }
        transactionRepository.save(tx);

        if (!sameItem) {
            LocalDate paidOn = request.getPaidOn() != null
                    ? request.getPaidOn()
                    : tx.getTransactionDate().atZone(ZoneOffset.UTC).toLocalDate();
            advancePast(item, paidOn);
            recurringItemRepository.save(item);
        }
        return toResponse(item, payments(item));
    }

    /** The next date is left as it is: the user may have moved it on by hand. */
    public RecurringItemResponse unlink(UUID environmentId, UUID transactionId, User user) {
        requireWrite(environmentId, user);
        Transaction tx = findTransaction(environmentId, transactionId);
        RecurringItem item = tx.getRecurringItem();
        if (item == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This transaction is not linked to a recurring item");
        }
        tx.setRecurringItem(null);
        transactionRepository.save(tx);
        return toResponse(item, payments(item));
    }

    /**
     * A payment for the cycle that is due (on or after the previous due date) moves the next
     * date past it. An older payment, e.g. one linked late, leaves the next date alone.
     */
    static void advancePast(RecurringItem item, LocalDate paidOn) {
        LocalDate next = item.getNextDate();
        LocalDate previous = back(item, next);
        if (paidOn.isBefore(previous)) {
            return;
        }
        do {
            next = item.step(next);
        } while (!next.isAfter(paidOn));
        item.setNextDate(next);
    }

    private static LocalDate back(RecurringItem item, LocalDate from) {
        int n = Math.max(1, item.getFrequencyInterval());
        return switch (item.getFrequencyUnit()) {
            case WEEK -> from.minusWeeks(n);
            case MONTH -> from.minusMonths(n);
            case YEAR -> from.minusYears(n);
        };
    }

    private void apply(RecurringItem item, Environment environment, RecurringItemRequest request) {
        String name = request.getName() == null ? "" : request.getName().trim();
        if (name.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required");
        }
        BigDecimal amount = request.getAmount() == null ? null : request.getAmount().abs().setScale(2, RoundingMode.HALF_UP);
        if (amount == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Amount is required");
        }
        int interval = request.getFrequencyInterval() == null ? 1 : request.getFrequencyInterval();
        if (interval < 1 || interval > 365) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Repeat every 1 to 365 periods");
        }
        if (request.getNextDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Next date is required");
        }
        RecurringAmountMode mode = request.getAmountMode() == null ? RecurringAmountMode.EXACT : request.getAmountMode();
        BigDecimal min = null;
        BigDecimal max = null;
        if (mode == RecurringAmountMode.RANGE) {
            // Without bounds, a range is the amount give or take 10%, as the app did before.
            min = request.getAmountMin() != null ? request.getAmountMin().abs() : amount.multiply(new BigDecimal("0.9"));
            max = request.getAmountMax() != null ? request.getAmountMax().abs() : amount.multiply(new BigDecimal("1.1"));
            min = min.setScale(2, RoundingMode.HALF_UP);
            max = max.setScale(2, RoundingMode.HALF_UP);
            if (min.compareTo(max) > 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The lowest amount is above the highest");
            }
        }
        String currency = request.getCurrency() != null && !request.getCurrency().isBlank()
                ? request.getCurrency().trim().toUpperCase()
                : environment.getBaseCurrency();
        if (currency == null || !currency.matches("[A-Z]{3}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Currency must be a 3-letter code");
        }
        TransactionType type = request.getType() == null ? TransactionType.EXPENSE : request.getType();
        if (type == TransactionType.TRANSFER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A recurring item is an expense or an income");
        }

        item.setName(name);
        item.setEmoji(blankToNull(request.getEmoji()));
        item.setType(type);
        item.setMerchantPattern(blankToNull(request.getMerchantPattern()));
        item.setCategory(request.getCategoryId() == null ? null : category(environment.getId(), request.getCategoryId()));
        item.setAccount(request.getAccountId() == null ? null : account(environment.getId(), request.getAccountId()));
        item.setAmount(amount);
        item.setAmountMode(mode);
        item.setAmountMin(min);
        item.setAmountMax(max);
        item.setCurrency(currency);
        item.setFrequencyUnit(request.getFrequencyUnit() == null ? RecurringFrequencyUnit.MONTH : request.getFrequencyUnit());
        item.setFrequencyInterval(interval);
        item.setNextDate(request.getNextDate());
        item.setAutoReview(request.getAutoReview() == null ? RecurringAutoReview.NEVER : request.getAutoReview());
        item.setActive(request.getActive() == null || request.getActive());
        item.setNotes(blankToNull(request.getNotes()));
    }

    private Category category(UUID environmentId, UUID categoryId) {
        return categoryRepository.findById(categoryId)
                .filter(c -> c.getEnvironment() != null && environmentId.equals(c.getEnvironment().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
    }

    private Account account(UUID environmentId, UUID accountId) {
        return accountRepository.findById(accountId)
                .filter(a -> a.getEnvironment() != null && environmentId.equals(a.getEnvironment().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
    }

    private RecurringItem find(UUID environmentId, UUID itemId) {
        return recurringItemRepository.findByIdAndEnvironmentId(itemId, environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recurring item not found"));
    }

    private Transaction findTransaction(UUID environmentId, UUID transactionId) {
        return transactionRepository.findById(transactionId)
                .filter(t -> environmentId.equals(t.getEnvironment().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
    }

    private List<Transaction> payments(RecurringItem item) {
        Instant since = LocalDate.now(ZoneOffset.UTC).minusMonths(PAYMENT_MONTHS).atStartOfDay(ZoneOffset.UTC).toInstant();
        return transactionRepository.findRecurringPayments(List.of(item.getId()), since);
    }

    private static RecurringItemResponse toResponse(RecurringItem item, List<Transaction> payments) {
        return RecurringItemResponse.builder()
                .id(item.getId())
                .name(item.getName())
                .emoji(item.getEmoji())
                .type(item.getType())
                .merchantPattern(item.getMerchantPattern())
                .categoryId(item.getCategory() != null ? item.getCategory().getId() : null)
                .categoryName(item.getCategory() != null ? item.getCategory().getName() : null)
                .categoryEmoji(item.getCategory() != null ? item.getCategory().getEmoji() : null)
                .accountId(item.getAccount() != null ? item.getAccount().getId() : null)
                .accountName(item.getAccount() != null ? item.getAccount().getName() : null)
                .amount(item.getAmount())
                .amountMode(item.getAmountMode())
                .amountMin(item.getAmountMin())
                .amountMax(item.getAmountMax())
                .currency(item.getCurrency())
                .frequencyUnit(item.getFrequencyUnit())
                .frequencyInterval(item.getFrequencyInterval())
                .nextDate(item.getNextDate())
                .autoReview(item.getAutoReview())
                .active(item.isActive())
                .notes(item.getNotes())
                .source(item.getSource())
                .createdAt(item.getCreatedAt())
                .payments(payments.stream().map(t -> RecurringItemResponse.Payment.builder()
                        .transactionId(t.getId())
                        .date(t.getTransactionDate())
                        .amount(t.getAmount() == null ? null : t.getAmount().abs())
                        .merchant(t.getMerchant())
                        .build()).toList())
                .build();
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private void requireMember(UUID environmentId, User user) {
        environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
    }

    private void requireWrite(UUID environmentId, User user) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(environmentId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));
        if (member.getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }
}
