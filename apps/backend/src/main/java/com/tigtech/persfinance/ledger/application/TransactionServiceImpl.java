package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionSearchRepository;
import com.tigtech.persfinance.ledger.domain.SearchText;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.TransactionItemDto;
import com.tigtech.persfinance.ledger.api.ListTransactionsResponse;
import com.tigtech.persfinance.ledger.api.TransactionDetailsResponse;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionTagsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionCategoryRequest;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.ledger.domain.AccountType;
import com.tigtech.persfinance.ledger.domain.AccountCategory;
import com.tigtech.persfinance.ledger.api.CreateAccountRequest;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.smartshop.application.StoreMerchantLink;
import com.tigtech.persfinance.smartshop.domain.Store;
import com.tigtech.persfinance.smartshop.infrastructure.InvoiceRepository;

import com.tigtech.persfinance.shared.events.TransactionItemsChangedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.HashSet;
import java.util.Locale;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class TransactionServiceImpl implements TransactionService {

        private static final Set<String> SUPPORTED_CURRENCIES = Set.of("EUR", "USD", "PLN", "AOA");

    private final TransactionRepository transactionRepository;
    private final ExpenseIdempotency expenseIdempotency;
    private final IdempotentParentWriter idempotentParentWriter;
    private final AccountRepository accountRepository;
    private final EnvironmentRepository environmentRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final CategoryRepository categoryRepository;
    private final StoreMerchantLink storeMerchantLink;
    private final InvoiceRepository invoiceRepository;
    private final MerchantDefaultCategory merchantDefaultCategory;
    private final TransactionSearchRepository transactionSearchRepository;
    private final AccountService accountService;
    private final ApplicationEventPublisher eventPublisher;

    static final String BALANCE_ADJUSTMENT = "Balance adjustment";

    @Override
    public TransactionResponse createTransaction(UUID environmentId, User user, CreateTransactionRequest request) {
        validateAmount(request.getAmount());
        requireWriteAccess(environmentId, user.getId());

        Environment env = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Category category = null;
        if (request.getCategoryId() != null) {
            category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
        }
        if (category == null) {
            category = merchantDefaultCategory.forMerchant(environmentId, request.getMerchant());
        }

        if (isOwnAccountTransfer(request) || isCreditCardPayment(request)) {
            if (request.getFromAccountId() == null) {
                request.setFromAccountId(request.getAccountId());
            }
            return createTransfer(env, user, category, request);
        }

        return switch (request.getType()) {
            case EXPENSE -> createExpense(env, user, category, request);
            case INCOME -> createIncome(env, user, category, request);
            case TRANSFER -> createTransfer(env, user, category, request);
        };
    }

    @Override
    @Transactional(readOnly = true)
    public ListTransactionsResponse listTransactions(UUID environmentId,
                                                    UUID accountId,
                                                    Instant from,
                                                    Instant to,
                                                    String type,
                                                    String q,
                                                    String status,
                                                    String view) {
        TransactionStatus parsedStatus = parseStatus(status);
        Instant fromDate = (from != null) ? from : Instant.EPOCH;
        Instant toDate = (to != null) ? to : Instant.ofEpochSecond(253402300799L);
        String query = (q != null) ? q.trim() : "";

        if (SearchText.normalize(query).trim().length() >= SearchText.MIN_LENGTH) {
            return searchTransactions(environmentId, accountId, fromDate, toDate, type, query, parsedStatus, view);
        }

        List<Transaction> txs;
        if (accountId != null) {
            txs = transactionRepository.findAllInAccount(environmentId, accountId, fromDate, toDate, query, parsedStatus);
        } else {
            txs = transactionRepository.findAllInEnvironment(environmentId, fromDate, toDate, query, parsedStatus);
        }

        // Filtering by type in memory for simplicity if interface used string, 
        // but we could also add more repo methods.
        if (type != null && !type.isBlank()) {
            TransactionType tType = TransactionType.valueOf(type.toUpperCase());
            txs = txs.stream().filter(t -> t.getType() == tType).collect(Collectors.toList());
        }

        List<TransactionResponse> rows = isItemView(view)
                ? expandItemView(txs)
                : txs.stream().map(this::toResponse).toList();

        return buildListResponse(rows, txs);
    }

    private ListTransactionsResponse buildListResponse(List<TransactionResponse> rows, List<Transaction> txs) {
        BigDecimal totalIncome = BigDecimal.ZERO;
        BigDecimal totalExpense = BigDecimal.ZERO;

        for (TransactionResponse row : rows) {
            if (row.getStatus() != TransactionStatus.POSTED) continue;
            if (row.getType() == TransactionType.INCOME) totalIncome = totalIncome.add(row.getAmount());
            if (row.getType() == TransactionType.EXPENSE && expenseCounts(row, txs)) totalExpense = totalExpense.add(row.getAmount());
        }

        return ListTransactionsResponse.builder()
            .items(rows)
            .totals(ListTransactionsResponse.Totals.builder()
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .net(totalIncome.subtract(totalExpense))
                .build())
            .build();
    }

    /**
     * Search path of listTransactions: returns parents whose own text or any item's
     * text contains every word of the term (case and accent insensitive). Parents that
     * contain the whole phrase come first, then the rest; each group keeps date order.
     * Each row says whether the parent itself matched and which items matched.
     * In item view a parent that matched itself shows all its items, as without a
     * search; a parent found only through its items shows only the matching items.
     */
    private ListTransactionsResponse searchTransactions(UUID environmentId,
                                                       UUID accountId,
                                                       Instant fromDate,
                                                       Instant toDate,
                                                       String type,
                                                       String query,
                                                       TransactionStatus status,
                                                       String view) {
        boolean itemView = isItemView(view);
        List<String> words = SearchText.words(query);
        String phrase = SearchText.phrase(query);

        List<Transaction> parents = transactionSearchRepository.searchParents(
                environmentId, accountId, fromDate, toDate, status, words);

        if (type != null && !type.isBlank()) {
            TransactionType tType = TransactionType.valueOf(type.toUpperCase());
            parents = parents.stream().filter(t -> t.getType() == tType).collect(Collectors.toList());
        }

        Map<UUID, List<Transaction>> childrenByParent = parents.isEmpty()
                ? Map.of()
                : transactionRepository.findAllByParentIdIn(parents.stream().map(Transaction::getId).toList())
                    .stream()
                    .collect(Collectors.groupingBy(child -> child.getParent().getId(), LinkedHashMap::new, Collectors.toList()));

        List<SearchHit> hits = new ArrayList<>();
        for (Transaction parent : parents) {
            String parentText = searchableParentText(parent);
            List<Transaction> children = childrenByParent.getOrDefault(parent.getId(), List.of());
            List<Transaction> matchedChildren = children.stream()
                    .filter(child -> SearchText.containsAllWords(searchableItemText(child), words))
                    .toList();
            boolean matchedOnParent = SearchText.containsAllWords(parentText, words);
            boolean phraseMatch = SearchText.containsPhrase(parentText, phrase)
                    || matchedChildren.stream().anyMatch(child -> SearchText.containsPhrase(searchableItemText(child), phrase));
            hits.add(new SearchHit(parent, children, matchedChildren, matchedOnParent, phraseMatch));
        }
        // Stable sort: phrase matches first, date order kept inside each group.
        hits.sort(Comparator.comparing(hit -> hit.phraseMatch() ? 0 : 1));

        List<Transaction> orderedParents = hits.stream().map(SearchHit::parent).toList();
        List<TransactionResponse> rows = new ArrayList<>();
        for (SearchHit hit : hits) {
            if (itemView) {
                List<Transaction> shown = hit.matchedOnParent() ? hit.children() : hit.matchedChildren();
                if (hit.children().isEmpty()) {
                    rows.add(toResponse(hit.parent()));
                }
                for (Transaction child : shown) {
                    rows.add(toItemViewResponse(child, hit.parent()));
                }
            } else {
                TransactionResponse row = toResponse(hit.parent());
                row.setMatchedOnParent(hit.matchedOnParent());
                row.setMatchedItemIds(hit.matchedChildren().stream().map(Transaction::getId).toList());
                rows.add(row);
            }
        }
        return buildListResponse(rows, orderedParents);
    }

    private record SearchHit(Transaction parent,
                             List<Transaction> children,
                             List<Transaction> matchedChildren,
                             boolean matchedOnParent,
                             boolean phraseMatch) {
    }

    /** Same fields, in the same order, as TransactionSearchRepository's parent text. */
    private String searchableParentText(Transaction t) {
        return String.join(" ",
                nullToEmpty(t.getMerchant()),
                nullToEmpty(t.getDescription()),
                t.getAccount() != null ? nullToEmpty(t.getAccount().getName()) : "",
                t.getFromAccount() != null ? nullToEmpty(t.getFromAccount().getName()) : "",
                t.getToAccount() != null ? nullToEmpty(t.getToAccount().getName()) : "",
                t.getCategory() != null ? nullToEmpty(t.getCategory().getName()) : "");
    }

    /** Same fields, in the same order, as TransactionSearchRepository's item text. */
    private String searchableItemText(Transaction item) {
        return nullToEmpty(item.getDescription()) + " " + nullToEmpty(item.getMerchant());
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }

    @Override
    public TransactionResponse softDeleteTransaction(UUID environmentId, UUID transactionId) {
        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        if (tx.getStatus() == TransactionStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction already deleted");
        }

        // Apply reverse balance
        applyBalanceImpact(tx, true);

        tx.setStatus(TransactionStatus.DELETED);
        tx = transactionRepository.save(tx);

        return toResponse(tx);
    }

    @Override
    @Transactional(readOnly = true)
    public TransactionDetailsResponse getTransactionDetails(UUID environmentId, UUID transactionId) {
        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        TransactionResponse base = toResponse(tx);
        List<TransactionItemDto> items = transactionRepository.findAllByParentId(tx.getId()).stream()
            .map(this::toItemDto)
                .toList();

        return TransactionDetailsResponse.builder()
                .transaction(base)
                .items(items)
                .build();
    }

    @Override
    public TransactionResponse replaceTransactionItems(UUID environmentId, UUID transactionId, ReplaceTransactionItemsRequest request) {
        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        BigDecimal totalItems = request.getItems().stream()
                .map(ReplaceTransactionItemsRequest.ItemRequest::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        // Allow ±0.01 rounding tolerance on currency splits.
        BigDecimal diff = totalItems.subtract(tx.getAmount()).abs();
        if (diff.compareTo(new BigDecimal("0.01")) > 0) {
             throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                 "Item total " + totalItems + " does not match transaction total " + tx.getAmount());
        }

        transactionRepository.deleteAllByParentId(tx.getId());
        for (ReplaceTransactionItemsRequest.ItemRequest itemReq : request.getItems()) {
            Category cat = null;
            if (itemReq.getCategoryId() != null) {
            cat = categoryRepository.findById(itemReq.getCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
            }

            Transaction child = Transaction.builder()
                .environment(tx.getEnvironment())
                .createdBy(tx.getCreatedBy())
                .parent(tx)
                .type(tx.getType())
                .status(tx.getStatus())
                .amount(itemReq.getAmount())
                .currency(tx.getCurrency())
                .transactionDate(tx.getTransactionDate())
                .category(cat)
                .description(itemReq.getName() + (itemReq.getNote() != null && !itemReq.getNote().isBlank() ? " - " + itemReq.getNote() : ""))
                .merchant(tx.getMerchant())
                .quantity(itemReq.getQuantity())
                .unitPrice(itemReq.getUnitPrice())
                .account(tx.getAccount())
                .fromAccount(tx.getFromAccount())
                .toAccount(tx.getToAccount())
                .isItemized(false)
                    .build();
            transactionRepository.save(child);
        }

        tx.setItemized(true);
        applyParentCategory(tx);
        eventPublisher.publishEvent(new TransactionItemsChangedEvent(tx.getId()));
        return toResponse(tx);
    }

    @Override
    public TransactionResponse clearTransactionItems(UUID environmentId, UUID transactionId) {
        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        transactionRepository.deleteAllByParentId(tx.getId());
        tx.setItemized(false);
        tx = transactionRepository.save(tx);
        eventPublisher.publishEvent(new TransactionItemsChangedEvent(tx.getId()));
        return toResponse(tx);
    }

    @Override
    public TransactionResponse updateTransactionTags(UUID environmentId, UUID transactionId, User user, UpdateTransactionTagsRequest request) {
        requireWriteAccess(environmentId, user.getId());

        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        Set<String> nextTags = request != null && request.getTagIds() != null
                ? request.getTagIds().stream()
                    .filter(tag -> tag != null && !tag.isBlank())
                    .collect(Collectors.toCollection(HashSet::new))
                : new HashSet<>();

        tx.setTagIds(nextTags);
        tx.setUpdatedBy(user);
        tx = transactionRepository.save(tx);
        return toResponse(tx);
    }

    @Override
    public TransactionResponse updateTransactionCategory(UUID environmentId, UUID transactionId, User user, UpdateTransactionCategoryRequest request) {
        requireWriteAccess(environmentId, user.getId());

        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        if (request.getCategoryId() == null) {
            tx.setCategory(null);
        } else {
            Category cat = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found"));
            tx.setCategory(cat);
        }

        tx.setUpdatedBy(user);
        tx = transactionRepository.save(tx);
        return toResponse(tx);
    }

    @Override
    public TransactionResponse updateTransactionAccount(UUID environmentId, UUID transactionId, User user,
                                                        com.tigtech.persfinance.ledger.api.UpdateTransactionAccountRequest request) {
        requireWriteAccess(environmentId, user.getId());

        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }
        if (request == null || request.getAccountId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Account is required");
        }
        if (tx.getParent() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A receipt line uses its receipt's account: change the account on the receipt");
        }
        if (tx.getType() == TransactionType.TRANSFER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The accounts of a transfer can't be changed here");
        }
        if (tx.getStatus() == TransactionStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is deleted");
        }

        Account next = accountRepository.findById(request.getAccountId())
                .filter(a -> a.getEnvironment() != null && environmentId.equals(a.getEnvironment().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));
        Account previous = tx.getAccount();
        if (previous != null && previous.getId().equals(next.getId())) {
            return toResponse(tx);
        }
        if (!next.isActive()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This account is closed");
        }
        if (tx.getCurrency() != null && next.getCurrency() != null && !tx.getCurrency().equalsIgnoreCase(next.getCurrency())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This account is in " + next.getCurrency() + " and the transaction in " + tx.getCurrency());
        }

        // The balance moves with the transaction: out of the old account, into the new one.
        if (previous != null) {
            applyBalanceImpact(tx, true);
        }
        tx.setAccount(next);
        applyBalanceImpact(tx, false);

        // Receipt lines carry their receipt's account.
        List<Transaction> items = transactionRepository.findAllByParentId(tx.getId());
        items.forEach(item -> item.setAccount(next));
        transactionRepository.saveAll(items);

        tx.setUpdatedBy(user);
        try {
            tx = transactionRepository.saveAndFlush(tx);
        } catch (DataIntegrityViolationException ex) {
            // Same merchant, amount and time already in that account (idempotency index); nothing is kept.
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "That account already has a transaction with this merchant, amount, and time");
        }
        return toResponse(tx);
    }

    @Override
    public TransactionResponse linkDebt(UUID environmentId, UUID transactionId, User user,
                                        com.tigtech.persfinance.ledger.api.LinkDebtRequest request) {
        requireWriteAccess(environmentId, user.getId());
        Transaction tx = findInEnvironment(environmentId, transactionId);
        if (request == null || (request.getDebtAccountId() == null
                && (request.getNewDebtName() == null || request.getNewDebtName().isBlank()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pick a debt or name a new one");
        }
        if (tx.getParent() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Link the whole receipt, not one of its lines");
        }
        if (tx.getStatus() == TransactionStatus.DELETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Transaction is deleted");
        }
        if (transactionRepository.countByParentId(tx.getId()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "A receipt with items can't pay a debt: remove its items first");
        }
        Account bank = tx.getAccount();
        if (bank == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This transaction has no account");
        }
        // Linked to another debt already: move the link.
        Account linked = linkedDebt(tx);
        TransactionType original = linked == null ? tx.getType() : originalType(tx);
        if (original != TransactionType.EXPENSE && original != TransactionType.INCOME) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only an expense or an income can be linked to a debt");
        }

        Account debt;
        if (request.getDebtAccountId() != null) {
            debt = accountRepository.findByIdAndActiveTrue(request.getDebtAccountId())
                    .filter(a -> a.getEnvironment() != null && environmentId.equals(a.getEnvironment().getId()))
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Debt not found"));
            if (!isDebtAccount(debt)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That account is not a debt or money owed to you");
            }
        } else {
            // Someone new: the account starts at zero and this transaction sets it. Money
            // borrowed makes a debt; money lent makes money owed to you.
            CreateAccountRequest create = new CreateAccountRequest();
            create.setName(request.getNewDebtName().trim());
            create.setCurrency(tx.getCurrency() != null ? tx.getCurrency() : bank.getCurrency());
            create.setInitialBalance(BigDecimal.ZERO);
            if (request.isOwedToMe()) {
                create.setAccountType(AccountType.RECEIVABLE);
                create.setCategory(AccountCategory.RECEIVABLES);
            } else {
                create.setAccountType(AccountType.LOAN);
                create.setCategory(AccountCategory.LOANS);
                create.setDebtTypeId(request.getDebtTypeId());
            }
            UUID id = accountService.createAccount(environmentId, user, create).getId();
            debt = accountRepository.findById(id).orElseThrow();
        }
        if (debt.getId().equals(bank.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A debt can't be linked to itself");
        }
        if (tx.getCurrency() != null && debt.getCurrency() != null && !tx.getCurrency().equalsIgnoreCase(debt.getCurrency())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "This debt is in " + debt.getCurrency() + " and the transaction in " + tx.getCurrency());
        }
        if (linked != null && linked.getId().equals(debt.getId())) {
            return toResponse(tx);
        }

        // The bank balance stays as it is; the debt moves by the amount. As a transfer the
        // transaction no longer counts as spending or income: paying back is not spending,
        // borrowing is not earning.
        applyBalanceImpact(tx, true);
        tx.setType(TransactionType.TRANSFER);
        tx.setFromAccount(original == TransactionType.EXPENSE ? bank : debt);
        tx.setToAccount(original == TransactionType.EXPENSE ? debt : bank);
        applyBalanceImpact(tx, false);
        tx.setUpdatedBy(user);
        return toResponse(transactionRepository.save(tx));
    }

    @Override
    public TransactionResponse unlinkDebt(UUID environmentId, UUID transactionId, User user) {
        requireWriteAccess(environmentId, user.getId());
        Transaction tx = findInEnvironment(environmentId, transactionId);
        if (linkedDebt(tx) == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This transaction is not linked to a debt");
        }
        TransactionType original = originalType(tx);
        applyBalanceImpact(tx, true);
        tx.setType(original);
        tx.setFromAccount(null);
        tx.setToAccount(null);
        applyBalanceImpact(tx, false);
        tx.setUpdatedBy(user);
        try {
            tx = transactionRepository.saveAndFlush(tx);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "That account already has a transaction with this merchant, amount, and time");
        }
        return toResponse(tx);
    }

    private Transaction findInEnvironment(UUID environmentId, UUID transactionId) {
        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }
        return tx;
    }

    /**
     * A debt link is a transfer that keeps its own account (the bank) on one side and a
     * debt on the other. Plain transfers and card payments carry no account of their own.
     */
    static Account linkedDebt(Transaction tx) {
        if (tx.getType() != TransactionType.TRANSFER || tx.getAccount() == null
                || tx.getFromAccount() == null || tx.getToAccount() == null) {
            return null;
        }
        UUID bankId = tx.getAccount().getId();
        if (bankId.equals(tx.getFromAccount().getId()) && isDebtAccount(tx.getToAccount())) {
            return tx.getToAccount();
        }
        if (bankId.equals(tx.getToAccount().getId()) && isDebtAccount(tx.getFromAccount())) {
            return tx.getFromAccount();
        }
        return null;
    }

    /** Money left the bank: it was an expense. Money arrived: an income. */
    private static TransactionType originalType(Transaction tx) {
        return tx.getAccount().getId().equals(tx.getFromAccount().getId()) ? TransactionType.EXPENSE : TransactionType.INCOME;
    }

    /** Debts and money owed to you: the accounts a transaction can be linked to. */
    private static boolean isDebtAccount(Account account) {
        return account.getCategory() == AccountCategory.LOANS || account.getAccountType() == AccountType.LOAN
                || account.getCategory() == AccountCategory.RECEIVABLES || account.getAccountType() == AccountType.RECEIVABLE;
    }

    @Override
    public TransactionResponse updateTransactionDetails(UUID environmentId, UUID transactionId, User user, UpdateTransactionDetailsRequest request) {
        requireWriteAccess(environmentId, user.getId());

        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        boolean changed = false;
        if (request != null && request.getDescription() != null) {
            String name = request.getDescription().trim();
            if (name.isEmpty()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required");
            }
            if (name.length() > 240) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is too long");
            }
            tx.setDescription(name);
            changed = true;
        }
        if (request != null && request.getAmount() != null) {
            BigDecimal magnitude = request.getAmount().abs();
            validateAmount(magnitude);
            BigDecimal signed = tx.getAmount() != null && tx.getAmount().signum() < 0 ? magnitude.negate() : magnitude;
            if (tx.getParent() == null) {
                // A transaction's amount is what its account balance moved by.
                moveBalanceToAmount(tx, signed);
            } else {
                tx.setAmount(signed);
            }
            changed = true;
        }
        if (request != null && request.getMerchant() != null) {
            renameMerchant(tx, user, request.getMerchant(), request.getAcronym(), request.getLogoUrl(),
                    request.getPrimaryColor(), request.getSecondaryColor());
            changed = true;
        }
        if (!changed) {
            return toResponse(tx);
        }

        tx.setUpdatedBy(user);
        try {
            tx = transactionRepository.save(tx);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A transaction with this merchant, amount, and time already exists");
        }

        Transaction parent = tx.getParent();
        if (parent != null && request.getAmount() != null) {
            BigDecimal total = transactionRepository.findAllByParentId(parent.getId()).stream()
                    .map(Transaction::getAmount)
                    .filter(amount -> amount != null)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            // The receipt total follows its items, and so does the account balance.
            moveBalanceToAmount(parent, total);
            parent.setUpdatedBy(user);
            transactionRepository.save(parent);
        }

        return toResponse(tx);
    }

    /**
     * Sets a top-level transaction's amount and moves its account balances by the difference:
     * the old amount is taken back and the new one applied. A deleted transaction no longer
     * counts in any balance, so only its amount changes.
     */
    private void moveBalanceToAmount(Transaction tx, BigDecimal amount) {
        boolean counts = tx.getStatus() != TransactionStatus.DELETED
                && tx.getAmount() != null
                && hasBalanceAccount(tx);
        if (counts) {
            applyBalanceImpact(tx, true);
        }
        tx.setAmount(amount);
        if (counts) {
            applyBalanceImpact(tx, false);
        }
    }

    /** Country of the bank the money moved through, so store rules for that country win. */
    private static String bankCountry(Transaction tx) {
        Account account = tx.getAccount() != null ? tx.getAccount()
                : tx.getFromAccount() != null ? tx.getFromAccount() : tx.getToAccount();
        return account == null || account.getBank() == null ? null : account.getBank().getCountry();
    }

    private static boolean hasBalanceAccount(Transaction tx) {
        if (tx.getType() == TransactionType.TRANSFER) {
            return tx.getFromAccount() != null || tx.getToAccount() != null;
        }
        return tx.getAccount() != null;
    }

    private void renameMerchant(Transaction tx, User user, String raw, String acronym, String logoUrl,
                                 String primaryColor, String secondaryColor) {
        Transaction owner = tx.getParent() != null ? tx.getParent() : tx;
        String country = bankCountry(owner);
        String name = storeMerchantLink.canonicalize(raw.trim(), acronym, logoUrl, primaryColor, secondaryColor,
                user != null && user.isPlatformAdmin(), country);
        if (name == null || name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Merchant name is required");
        }
        if (name.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Merchant name is too long");
        }
        Transaction root = tx.getParent() != null ? tx.getParent() : tx;
        keepOriginalMerchant(root);
        root.setMerchant(name);
        root.setUpdatedBy(user);
        try {
            transactionRepository.save(root);
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A transaction with this merchant, amount, and time already exists");
        }
        for (Transaction child : transactionRepository.findAllByParentId(root.getId())) {
            child.setMerchant(name);
            child.setUpdatedBy(user);
            transactionRepository.save(child);
        }
        storeMerchantLink.associate(root.getEnvironment().getId(), root.getId(), name, country);
        if (root.getCategory() == null) {
            applyParentCategory(root);
        }
    }

    /**
     * Rows from before merchant_raw existed have no original kept. If such a row was never linked to
     * a store, nobody renamed it yet, so its merchant is still what the bank sent: keep it before the
     * rename replaces it. A row already linked was renamed before, so its first name is unknown.
     */
    private void keepOriginalMerchant(Transaction root) {
        if (root.getMerchantRaw() != null || root.getMerchant() == null || root.getMerchant().isBlank()) {
            return;
        }
        if (root.getId() != null && storeMerchantLink.linkedStore(root.getId()).isPresent()) {
            return;
        }
        String original = root.getMerchant().trim();
        root.setMerchantRaw(original.length() > 255 ? original.substring(0, 255) : original);
    }

    private void applyParentCategory(Transaction tx) {
        List<Category> childCategories = transactionRepository.findAllByParentId(tx.getId()).stream()
                .map(Transaction::getCategory)
                .toList();
        Category display = merchantDefaultCategory.displayCategory(
                tx.getEnvironment().getId(), tx.getMerchant(), childCategories);
        if (display == null && childCategories.isEmpty()) {
            display = merchantDefaultCategory.forMerchant(tx.getEnvironment().getId(), tx.getMerchant());
        }
        tx.setCategory(display);
        transactionRepository.save(tx);
    }

    @Override
    public TransactionResponse updateTransactionReviewStatus(UUID environmentId, UUID transactionId, User user, boolean isReviewed) {
        requireWriteAccess(environmentId, user.getId());

        Transaction tx = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        tx.setReviewed(isReviewed);
        tx.setUpdatedBy(user);
        tx = transactionRepository.save(tx);
        
        if (tx.isItemized()) {
            List<Transaction> children = transactionRepository.findAllByParentId(tx.getId());
            for (Transaction child : children) {
                child.setReviewed(isReviewed);
            }
            transactionRepository.saveAll(children);
        }
        
        return toResponse(tx);
    }

    @Override
    @Transactional(readOnly = true)
    public ListTransactionsResponse getTransactionHistory(UUID environmentId, UUID categoryId, String merchant) {
        if (!environmentRepository.existsById(environmentId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found");
        }

        List<Transaction> txs = transactionRepository.findHistory(environmentId, categoryId, merchant);

        BigDecimal totalIncome = BigDecimal.ZERO;
        BigDecimal totalExpense = BigDecimal.ZERO;

        for (Transaction t : txs) {
            if (t.getType() == TransactionType.INCOME) totalIncome = totalIncome.add(t.getAmount());
            if (AccountSpending.countsAsExpense(t)) totalExpense = totalExpense.add(t.getAmount());
        }

        return ListTransactionsResponse.builder()
            .items(txs.stream().map(this::toResponse).toList())
            .totals(ListTransactionsResponse.Totals.builder()
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .net(totalIncome.subtract(totalExpense))
                .build())
            .build();
    }

    @Override
    @Transactional(readOnly = true)
    public ListTransactionsResponse getSimilarByPurchasedItems(UUID environmentId, UUID transactionId) {
        if (!environmentRepository.existsById(environmentId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found");
        }
        Transaction current = transactionRepository.findById(transactionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));
        if (!current.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }

        String itemName = current.getDescription() == null ? "" : current.getDescription().trim();
        List<Transaction> txs = transactionRepository.findPostedLineItemsByName(environmentId, itemName);

        BigDecimal totalIncome = BigDecimal.ZERO;
        BigDecimal totalExpense = BigDecimal.ZERO;
        for (Transaction t : txs) {
            if (t.getType() == TransactionType.INCOME) totalIncome = totalIncome.add(t.getAmount());
            if (AccountSpending.countsAsExpense(t)) totalExpense = totalExpense.add(t.getAmount());
        }

        return ListTransactionsResponse.builder()
            .items(txs.stream().map(this::toResponse).toList())
            .totals(ListTransactionsResponse.Totals.builder()
                .totalIncome(totalIncome)
                .totalExpense(totalExpense)
                .net(totalIncome.subtract(totalExpense))
                .build())
            .build();
    }

    private TransactionResponse createExpense(Environment env, User user, Category category, CreateTransactionRequest request) {
        Account account = accountRepository.findByIdAndActiveTrue(request.getAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        Transaction existing = expenseIdempotency.findExistingParent(
                env.getId(),
                request.getClientRef(),
                account.getId(),
                TransactionType.EXPENSE,
                request.getMerchant(),
                request.getAmount(),
                request.getTransactionDate());
        if (existing != null) {
            return toResponse(existing);
        }

        // A store an admin vouches for gets its name now; the bank's text stays as the original,
        // so the same notification sent again still finds this payment.
        com.tigtech.persfinance.smartshop.domain.Store store =
                storeMerchantLink.trusted(request.getMerchant(), bankCountry(account)).orElse(null);
        Category chosen = category;
        if (store != null && chosen == null) {
            chosen = merchantDefaultCategory.forMerchant(env.getId(), StoreMerchantLink.labelOf(store));
        }

        Transaction tx;
        try {
            tx = idempotentParentWriter.insertPostedParentAndAdjustBalance(newExpense(env, user, chosen, request, account, store));
        } catch (DataIntegrityViolationException ex) {
            Transaction raced = expenseIdempotency.findExistingParent(
                    env.getId(),
                    request.getClientRef(),
                    account.getId(),
                    TransactionType.EXPENSE,
                    request.getMerchant(),
                    request.getAmount(),
                    request.getTransactionDate());
            if (raced != null) {
                return toResponse(raced);
            }
            if (store == null) {
                throw ex;
            }
            // Another payment at the same second, for the same amount, already shows this store's
            // name. Keep the bank's text on this one instead of losing it.
            store = null;
            tx = idempotentParentWriter.insertPostedParentAndAdjustBalance(newExpense(env, user, category, request, account, null));
        }
        if (store != null) {
            storeMerchantLink.link(env.getId(), tx.getId(), store);
        }
        return toResponse(tx);
    }

    private Transaction newExpense(Environment env, User user, Category category, CreateTransactionRequest request,
                                   Account account, com.tigtech.persfinance.smartshop.domain.Store store) {
        String bankText = request.getMerchant() == null ? null : request.getMerchant().trim();
        boolean linked = store != null && bankText != null && !bankText.isEmpty();
        return Transaction.builder()
                .environment(env)
                .createdBy(user)
                .updatedBy(user)
                .type(TransactionType.EXPENSE)
                .status(TransactionStatus.POSTED)
                .amount(request.getAmount())
                .currency(resolveAndValidateCurrency(request.getCurrency(), account.getCurrency()))
                .transactionDate(request.getTransactionDate())
                .category(category)
                .description(request.getDescription())
                .merchant(linked ? StoreMerchantLink.labelOf(store) : request.getMerchant())
                .merchantRaw(linked ? (bankText.length() > 255 ? bankText.substring(0, 255) : bankText) : null)
                .account(account)
                .clientRef(request.getClientRef())
                .build();
    }

    private static String bankCountry(Account account) {
        return account == null || account.getBank() == null ? null : account.getBank().getCountry();
    }

    private TransactionResponse createIncome(Environment env, User user, Category category, CreateTransactionRequest request) {
        Account account = accountRepository.findByIdAndActiveTrue(request.getAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        Transaction existing = expenseIdempotency.findExistingParent(
                env.getId(),
                request.getClientRef(),
                account.getId(),
                TransactionType.INCOME,
                request.getMerchant(),
                request.getAmount(),
                request.getTransactionDate());
        if (existing != null) {
            return toResponse(existing);
        }

        Transaction tx = Transaction.builder()
                .environment(env)
                .createdBy(user)
                .updatedBy(user)
                .type(TransactionType.INCOME)
                .status(TransactionStatus.POSTED)
                .amount(request.getAmount())
            .currency(resolveAndValidateCurrency(request.getCurrency(), account.getCurrency()))
                .transactionDate(request.getTransactionDate())
                .category(category)
                .description(request.getDescription())
                .merchant(request.getMerchant())
                .account(account)
                .clientRef(request.getClientRef())
                .build();

        try {
            tx = idempotentParentWriter.insertPostedParentAndAdjustBalance(tx);
        } catch (DataIntegrityViolationException ex) {
            Transaction raced = expenseIdempotency.findExistingParent(
                    env.getId(),
                    request.getClientRef(),
                    account.getId(),
                    TransactionType.INCOME,
                    request.getMerchant(),
                    request.getAmount(),
                    request.getTransactionDate());
            if (raced != null) {
                return toResponse(raced);
            }
            throw ex;
        }
        return toResponse(tx);
    }

    private TransactionResponse createTransfer(Environment env, User user, Category category, CreateTransactionRequest request) {
        Account from = accountRepository.findByIdAndActiveTrue(request.getFromAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "From account not found"));
        Account to = accountRepository.findByIdAndActiveTrue(request.getToAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "To account not found"));

        Transaction tx = Transaction.builder()
                .environment(env)
                .createdBy(user)
                .updatedBy(user)
                .type(TransactionType.TRANSFER)
                .status(TransactionStatus.POSTED)
                .amount(request.getAmount())
                .currency(from.getCurrency())
                .transactionDate(request.getTransactionDate())
                .category(category)
                .description(request.getDescription())
                .fromAccount(from)
                .toAccount(to)
                .build();

        tx = transactionRepository.save(tx);
        applyBalanceImpact(tx, false);
        return toResponse(tx);
    }

    @Override
    public Optional<TransactionResponse> adjustBalance(UUID environmentId, UUID accountId, User user, BigDecimal targetBalance) {
        if (targetBalance == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "balance is required");
        }
        requireWriteAccess(environmentId, user.getId());
        Account account = accountRepository.findByIdAndActiveTrue(accountId)
                .filter(a -> a.getEnvironment() != null && environmentId.equals(a.getEnvironment().getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        BigDecimal current = account.getBalance() == null ? BigDecimal.ZERO : account.getBalance();
        BigDecimal diff = targetBalance.subtract(current);
        if (diff.signum() == 0) {
            return Optional.empty();
        }

        // Stored as a one-sided TRANSFER: it moves the balance but, like transfers,
        // never counts as spending or income. Deleting it puts the old balance back.
        Transaction tx = Transaction.builder()
                .environment(account.getEnvironment())
                .createdBy(user)
                .updatedBy(user)
                .type(TransactionType.TRANSFER)
                .status(TransactionStatus.POSTED)
                .amount(diff.abs())
                .currency(account.getCurrency())
                .transactionDate(Instant.now())
                .merchant(BALANCE_ADJUSTMENT)
                .description(BALANCE_ADJUSTMENT)
                .isReviewed(true)
                .account(account)
                .fromAccount(diff.signum() < 0 ? account : null)
                .toAccount(diff.signum() > 0 ? account : null)
                .build();
        tx = transactionRepository.save(tx);
        applyBalanceImpact(tx, false);
        return Optional.of(toResponse(tx));
    }

    private void applyBalanceImpact(Transaction tx, boolean reverse) {
        BigDecimal amount = tx.getAmount();

        if (tx.getType() == TransactionType.EXPENSE) {
            Account a = tx.getAccount();
            BigDecimal current = a.getBalance();
            a.setBalance(reverse ? current.add(amount) : current.subtract(amount));
            accountRepository.save(a);
        } else if (tx.getType() == TransactionType.INCOME) {
            Account a = tx.getAccount();
            BigDecimal current = a.getBalance();
            a.setBalance(reverse ? current.subtract(amount) : current.add(amount));
            accountRepository.save(a);
        } else if (tx.getType() == TransactionType.TRANSFER) {
            // A balance adjustment has only one side: from (balance went down) or to (went up).
            Account from = tx.getFromAccount();
            Account to = tx.getToAccount();
            if (from != null) {
                from.setBalance(reverse ? from.getBalance().add(amount) : from.getBalance().subtract(amount));
                accountRepository.save(from);
            }
            if (to != null) {
                to.setBalance(reverse ? to.getBalance().subtract(amount) : to.getBalance().add(amount));
                accountRepository.save(to);
            }
        }
    }

    private boolean isOwnAccountTransfer(CreateTransactionRequest request) {
        return request.getType() == TransactionType.EXPENSE
                && request.getFromAccountId() != null
                && request.getToAccountId() != null;
    }

    private boolean isCreditCardPayment(CreateTransactionRequest request) {
        if (request.getType() != TransactionType.EXPENSE || request.getToAccountId() == null) {
            return false;
        }
        return accountRepository.findByIdAndActiveTrue(request.getToAccountId())
                .map(account -> account.getAccountType() == AccountType.CREDIT_CARD
                        || account.getAccountType() == AccountType.LOAN)
                .orElse(false);
    }

    private boolean expenseCounts(TransactionResponse row, List<Transaction> txs) {
        if (row.getId() == null) {
            return true;
        }
        return txs.stream()
                .filter(tx -> row.getId().equals(tx.getId()))
                .findFirst()
                .map(AccountSpending::countsAsExpense)
                .orElse(true);
    }

    private void requireWriteAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "amount must be > 0");
        }
    }

    private TransactionStatus parseStatus(String status) {
        if (status == null || status.isBlank()) return TransactionStatus.POSTED;
        return TransactionStatus.valueOf(status.toUpperCase());
    }

    private TransactionResponse toResponse(Transaction t) {
        Store store = linkedStore(t);
        return TransactionResponse.builder()
                .id(t.getId())
            .parentId(t.getParent() != null ? t.getParent().getId() : null)
                .type(t.getType())
                .status(t.getStatus())
                .amount(t.getAmount())
                .currency(t.getCurrency())
                .transactionDate(t.getTransactionDate())
                .createdAt(t.getCreatedAt())
                .categoryId(t.getCategory() != null ? t.getCategory().getId() : null)
                .categoryName(t.getCategory() != null ? t.getCategory().getName() : null)
                .categoryEmoji(t.getCategory() != null ? t.getCategory().getEmoji() : null)
                .description(t.getDescription())
                .merchant(t.getMerchant())
                .merchantAcronym(store == null ? null : present(store.getAcronym()))
                .merchantPrimaryColor(store == null ? null : present(store.getPrimaryColor()))
                .merchantSecondaryColor(store == null ? null : present(store.getSecondaryColor()))
                .merchantLogoUrl(store == null ? null : present(store.getLogoUrl()))
                .merchantRaw(t.getParent() != null ? t.getParent().getMerchantRaw() : t.getMerchantRaw())
                .storeId(store == null ? null : store.getId())
                .merchantVerified(store != null && store.isVerified())
                .receiptObjectKey(t.getReceiptObjectKey())
                .clientRef(t.getClientRef())
                .isReviewed(t.isReviewed())
                .tagIds(t.getTagIds())
                .isItemized(t.isItemized())
                .itemCount((int) transactionRepository.countByParentId(t.getId()))
                .accountId(t.getAccount() != null ? t.getAccount().getId() : null)
                .accountName(t.getAccount() != null ? t.getAccount().getName() : null)
                .accountProvider(t.getAccount() != null ? t.getAccount().getProvider() : null)
                .fromAccountId(t.getFromAccount() != null ? t.getFromAccount().getId() : null)
                .fromAccountName(t.getFromAccount() != null ? t.getFromAccount().getName() : null)
                .fromAccountProvider(t.getFromAccount() != null ? t.getFromAccount().getProvider() : null)
                .toAccountId(t.getToAccount() != null ? t.getToAccount().getId() : null)
                .toAccountName(t.getToAccount() != null ? t.getToAccount().getName() : null)
                .toAccountProvider(t.getToAccount() != null ? t.getToAccount().getProvider() : null)
                .authorName(t.getCreatedBy() != null ? t.getCreatedBy().getDisplayName() : null)
                .updatedByName(t.getUpdatedBy() != null ? t.getUpdatedBy().getDisplayName() : null)
                .recurringItemId(t.getRecurringItem() != null ? t.getRecurringItem().getId() : null)
                .build();
    }

    private Store linkedStore(Transaction t) {
        UUID id = t.getParent() != null ? t.getParent().getId() : t.getId();
        return invoiceRepository.findFirstByTransactionId(id)
                .map(invoice -> invoice.getStore())
                .orElse(null);
    }

    private static String present(String value) {
        return value == null || value.isBlank() ? null : value;
    }

    private boolean isItemView(String view) {
        if (view == null || view.isBlank() || "transaction".equalsIgnoreCase(view)) {
            return false;
        }
        if ("item".equalsIgnoreCase(view)) {
            return true;
        }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "view must be transaction or item");
    }

    private List<TransactionResponse> expandItemView(List<Transaction> parents) {
        List<TransactionResponse> rows = new ArrayList<>();
        for (Transaction parent : parents) {
            List<Transaction> children = transactionRepository.findAllByParentId(parent.getId());
            if (children.isEmpty()) {
                rows.add(toResponse(parent));
                continue;
            }
            for (Transaction child : children) {
                rows.add(toItemViewResponse(child, parent));
            }
        }
        return rows;
    }

    private TransactionResponse toItemViewResponse(Transaction child, Transaction parent) {
        TransactionResponse response = toResponse(child);
        response.setDescription(lineItemName(child));
        if (parent.getMerchant() != null && !parent.getMerchant().isBlank()) {
            response.setMerchant(parent.getMerchant());
        }
        response.setParentId(parent.getId());
        response.setItemized(false);
        response.setItemCount(0);
        return response;
    }

    private TransactionItemDto toItemDto(Transaction i) {
        return TransactionItemDto.builder()
                .id(i.getId())
                .name(lineItemName(i))
                .merchant(i.getMerchant())
                .categoryId(i.getCategory() != null ? i.getCategory().getId() : null)
                .categoryName(i.getCategory() != null ? i.getCategory().getName() : null)
                .categoryEmoji(i.getCategory() != null ? i.getCategory().getEmoji() : null)
                .amount(i.getAmount())
                .quantity(i.getQuantity())
                .unitPrice(i.getUnitPrice())
                .note(null)
                .tagIds(new HashSet<>(i.getTagIds()))
                .build();
    }

    private static String lineItemName(Transaction item) {
        String description = item.getDescription();
        String merchant = item.getMerchant();
        if (isGenericReceiptLabel(description) && merchant != null && !merchant.isBlank()
                && !isGenericReceiptLabel(merchant) && !merchantIsReceiptStore(description, merchant)) {
            return merchant.trim();
        }
        if (description != null && !description.isBlank()) {
            return description;
        }
        return merchant;
    }

    private static boolean isGenericReceiptLabel(String value) {
        if (value == null) {
            return false;
        }
        String text = value.trim().toLowerCase(Locale.ROOT);
        return text.startsWith("receipt from")
                || text.equals("receipt scan")
                || text.startsWith("created from receipt");
    }

    private static boolean merchantIsReceiptStore(String description, String merchant) {
        if (description == null) {
            return false;
        }
        String tail = description.trim().replaceFirst("(?i)^receipt from\\s+", "").trim();
        return !tail.isEmpty() && tail.equalsIgnoreCase(merchant.trim());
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
