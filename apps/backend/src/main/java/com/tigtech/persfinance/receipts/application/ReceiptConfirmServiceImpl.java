package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectKeys;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.ledger.application.ExpenseIdempotency;
import com.tigtech.persfinance.ledger.application.IdempotentParentWriter;
import com.tigtech.persfinance.ledger.infrastructure.AccountRepository;
import com.tigtech.persfinance.ledger.infrastructure.TransactionRepository;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.Account;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentRepository;
import com.tigtech.persfinance.identity.infrastructure.EnvironmentMemberRepository;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.EnvironmentRole;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;
import com.tigtech.persfinance.ledger.application.MerchantDefaultCategory;
import com.tigtech.persfinance.smartshop.application.StoreMerchantLink;
import com.tigtech.persfinance.catalog.application.ReceiptProductLinker;

import com.tigtech.persfinance.receipts.api.ConfirmReceiptDiscount;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptItem;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptRequest;
import com.tigtech.persfinance.receipts.api.ConfirmReceiptResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReceiptConfirmServiceImpl implements ReceiptConfirmService {

    private final AccountRepository accountRepository;
    private final EnvironmentMemberRepository environmentMemberRepository;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final EnvironmentRepository environmentRepository;
    private final ExpenseIdempotency expenseIdempotency;
    private final IdempotentParentWriter idempotentParentWriter;
    private final StoreMerchantLink storeMerchantLink;
    private final MerchantDefaultCategory merchantDefaultCategory;
    private final ReceiptProductLinker receiptProductLinker;

    @Override
    @Transactional
    public ConfirmReceiptResponse confirm(UUID environmentId, User user, ConfirmReceiptRequest request) {
        String originalMerchant = request.getMerchant() == null || request.getMerchant().isBlank()
                ? null : clipRaw(request.getMerchant().trim());
        if (request.getMerchant() != null && !request.getMerchant().isBlank()) {
            request.setMerchant(storeMerchantLink.canonicalize(request.getMerchant(), null, null, null, null,
                    false, accountCountry(request.getAccountId())));
        }

        // Products and deposits stay positive. Discounts are a separate deduction.
        List<ConfirmReceiptItem> payableLines = new ArrayList<>();
        List<ConfirmReceiptDiscount> discounts = new ArrayList<>();
        if (request.getDiscounts() != null) {
            discounts.addAll(request.getDiscounts());
        }
        for (ConfirmReceiptItem item : request.getItems()) {
            String lineType = item.getLineType() == null ? "item" : item.getLineType().trim().toLowerCase();
            if ("discount".equals(lineType)) {
                BigDecimal magnitude = item.getAmount().abs().setScale(2, RoundingMode.HALF_UP);
                discounts.add(ConfirmReceiptDiscount.builder()
                        .name(item.getName())
                        .categoryId(item.getCategoryId())
                        .amount(magnitude)
                        .build());
            } else if ("item".equals(lineType) || "deposit".equals(lineType)) {
                payableLines.add(item);
            } else {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown line type: " + lineType);
            }
        }

        BigDecimal itemSum = sumAmounts(payableLines.stream()
                .filter(item -> !"deposit".equalsIgnoreCase(item.getLineType() == null ? "" : item.getLineType()))
                .toList());
        BigDecimal depositSum = sumAmounts(payableLines.stream()
                .filter(item -> "deposit".equalsIgnoreCase(item.getLineType() == null ? "" : item.getLineType()))
                .toList());
        BigDecimal discountSum = discounts.stream()
                .map(discount -> discount.getAmount().setScale(2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal net = itemSum.add(depositSum).subtract(discountSum).setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = request.getTotalAmount().setScale(2, RoundingMode.HALF_UP);
        if (discountSum.compareTo(itemSum.add(depositSum)) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Discounts cannot be larger than the items they apply to.");
        }
        if (net.subtract(total).abs().compareTo(new BigDecimal("0.01")) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                String.format("Sum of items (%s) plus deposits (%s) minus discounts (%s) does not match total amount (%s)",
                        itemSum, depositSum, discountSum, total));
        }

        // 2. Validate environment/account access
        requireWriteAccess(environmentId, user.getId());

        Environment env = environmentRepository.findById(environmentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Environment not found"));

        Account account = accountRepository.findByIdAndActiveTrue(request.getAccountId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found"));

        if (!account.getEnvironment().getId().equals(environmentId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Account does not belong to this environment");
        }

        if (request.getExistingTransactionId() == null) {
            Transaction match = findExistingExpense(environmentId, request, account, originalMerchant);
            if (match != null) {
                if (match.getStatus() == TransactionStatus.DELETED) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "A matching transaction exists and is deleted");
                }
                request.setExistingTransactionId(match.getId());
            }
        }

        if (request.getExistingTransactionId() != null) {
            return itemizeExistingTransaction(user, request, account, payableLines, discounts, originalMerchant);
        }

        fillMissingCategories(environmentId, request.getMerchant(), payableLines, discounts);
        requireCategories(payableLines, discounts);

        // 3. Create parent transaction (EXPENSE)
        Transaction tx = Transaction.builder()
                .environment(env)
                .type(TransactionType.EXPENSE)
                .status(TransactionStatus.POSTED)
                .amount(request.getTotalAmount())
                .currency(request.getCurrency())
                .transactionDate(request.getTransactionDate())
                .merchant(request.getMerchant())
                .merchantRaw(originalMerchant)
                .description(request.getDescription())
                .isItemized(true)
                .account(account)
                .createdBy(user)
                .clientRef(request.getClientRef())
                .build();

        if (request.getReceiptObjectKey() != null && !request.getReceiptObjectKey().isBlank()) {
            try {
                ReceiptObjectKeys.requireOwned(environmentId, request.getReceiptObjectKey());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
            }
            tx.setReceiptObjectKey(request.getReceiptObjectKey());
        }

        try {
            tx = idempotentParentWriter.insertPostedParentAndAdjustBalance(tx);
        } catch (DataIntegrityViolationException ex) {
            Transaction raced = findExistingExpense(environmentId, request, account, originalMerchant);
            if (raced == null) {
                throw ex;
            }
            if (raced.getStatus() == TransactionStatus.DELETED) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "A matching transaction exists and is deleted");
            }
            request.setExistingTransactionId(raced.getId());
            return itemizeExistingTransaction(user, request, account, payableLines, discounts, originalMerchant);
        }
        saveReceiptChildren(tx, user, account, payableLines, discounts);
        applyParentCategory(tx);
        storeMerchantLink.associate(environmentId, tx.getId(), tx.getMerchant(), accountCountry(account));
        receiptProductLinker.linkAfterSave(tx.getId());

        return ConfirmReceiptResponse.builder()
                .transactionId(tx.getId())
                .receiptObjectKey(tx.getReceiptObjectKey())
                .build();
    }

    private ConfirmReceiptResponse itemizeExistingTransaction(
            User user,
            ConfirmReceiptRequest request,
            Account account,
            List<ConfirmReceiptItem> payableLines,
            List<ConfirmReceiptDiscount> discounts,
            String originalMerchant) {
        Transaction tx = transactionRepository.findById(request.getExistingTransactionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found"));

        if (!tx.getEnvironment().getId().equals(account.getEnvironment().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment");
        }
        if (tx.getParent() != null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Split the original transaction, not one of its items");
        }

        Account previousAccount = tx.getAccount();
        BigDecimal previousAmount = tx.getAmount() == null ? BigDecimal.ZERO : tx.getAmount();

        transactionRepository.deleteAllByParentId(tx.getId());

        tx.setAmount(request.getTotalAmount());
        tx.setTransactionDate(request.getTransactionDate());
        if (tx.getMerchantRaw() == null) {
            // The bank's name for this payment, if it had one, is the original; else the receipt's.
            String before = tx.getMerchant() == null || tx.getMerchant().isBlank() ? null : clipRaw(tx.getMerchant().trim());
            tx.setMerchantRaw(before != null ? before : originalMerchant);
        }
        tx.setMerchant(request.getMerchant());
        tx.setDescription(request.getDescription());
        tx.setItemized(true);
        tx.setReviewed(false);
        tx.setUpdatedBy(user);
        if (tx.getClientRef() == null && request.getClientRef() != null
                && transactionRepository.findByEnvironmentIdAndClientRef(
                        tx.getEnvironment().getId(), request.getClientRef()).isEmpty()) {
            tx.setClientRef(request.getClientRef());
        }
        if (tx.getType() != TransactionType.TRANSFER) {
            tx.setAccount(account);
        }
        if (request.getReceiptObjectKey() != null && !request.getReceiptObjectKey().isBlank()) {
            try {
                ReceiptObjectKeys.requireOwned(tx.getEnvironment().getId(), request.getReceiptObjectKey());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
            }
            tx.setReceiptObjectKey(request.getReceiptObjectKey());
        }

        fillMissingCategories(tx.getEnvironment().getId(), tx.getMerchant(), payableLines, discounts);
        tx = transactionRepository.save(tx);
        saveReceiptChildren(tx, user, tx.getType() == TransactionType.TRANSFER ? tx.getAccount() : account, payableLines, discounts);
        applyParentCategory(tx);
        movePostedBalance(tx, previousAccount, previousAmount, account, request.getTotalAmount());
        storeMerchantLink.associate(tx.getEnvironment().getId(), tx.getId(), tx.getMerchant(), accountCountry(account));
        receiptProductLinker.linkAfterSave(tx.getId());

        return ConfirmReceiptResponse.builder()
                .transactionId(tx.getId())
                .receiptObjectKey(tx.getReceiptObjectKey())
                .build();
    }

    private void saveReceiptChildren(
            Transaction tx,
            User user,
            Account account,
            List<ConfirmReceiptItem> payableLines,
            List<ConfirmReceiptDiscount> discounts) {
        for (ConfirmReceiptItem itemDto : payableLines) {
            Category cat = resolveCategory(itemDto.getCategoryId());

            Transaction child = Transaction.builder()
                    .environment(tx.getEnvironment())
                    .createdBy(user)
                    .parent(tx)
                    .type(tx.getType())
                    .status(tx.getStatus())
                    .currency(tx.getCurrency())
                    .transactionDate(tx.getTransactionDate())
                    .account(account)
                    .merchant(tx.getMerchant())
                    .description(itemDto.getName())
                    .category(cat)
                    .isReviewed(false)
                    .amount(itemDto.getAmount())
                    .quantity(itemDto.getQuantity())
                    .unitPrice(itemDto.getUnitPrice())
                    .build();
            transactionRepository.save(child);
        }
        for (ConfirmReceiptDiscount discount : discounts) {
            Category cat = resolveCategory(discount.getCategoryId());
            BigDecimal magnitude = discount.getAmount().setScale(2, RoundingMode.HALF_UP);
            Transaction child = Transaction.builder()
                    .environment(tx.getEnvironment())
                    .createdBy(user)
                    .parent(tx)
                    .type(tx.getType())
                    .status(tx.getStatus())
                    .currency(tx.getCurrency())
                    .transactionDate(tx.getTransactionDate())
                    .account(account)
                    .merchant(tx.getMerchant())
                    .description(discount.getName())
                    .category(cat)
                    .isReviewed(false)
                    .amount(magnitude.negate())
                    .quantity(BigDecimal.ONE)
                    .unitPrice(magnitude.negate())
                    .build();
            transactionRepository.save(child);
        }
    }

    private void movePostedBalance(
            Transaction tx,
            Account previousAccount,
            BigDecimal previousAmount,
            Account nextAccount,
            BigDecimal nextAmount) {
        if (tx.getType() == TransactionType.TRANSFER) {
            Account from = tx.getFromAccount();
            Account to = tx.getToAccount();
            if (from != null) {
                shiftBalance(from, previousAmount.subtract(nextAmount));
            }
            if (to != null) {
                shiftBalance(to, nextAmount.subtract(previousAmount));
            }
            return;
        }

        boolean sameAccount = previousAccount != null
                && nextAccount != null
                && previousAccount.getId().equals(nextAccount.getId());
        if (tx.getType() == TransactionType.INCOME) {
            if (sameAccount) {
                shiftBalance(nextAccount, nextAmount.subtract(previousAmount));
            } else {
                if (previousAccount != null) {
                    shiftBalance(previousAccount, previousAmount.negate());
                }
                if (nextAccount != null) {
                    shiftBalance(nextAccount, nextAmount);
                }
            }
            return;
        }

        if (sameAccount) {
            shiftBalance(nextAccount, previousAmount.subtract(nextAmount));
        } else {
            if (previousAccount != null) {
                shiftBalance(previousAccount, previousAmount);
            }
            if (nextAccount != null) {
                shiftBalance(nextAccount, nextAmount.negate());
            }
        }
    }

    private void shiftBalance(Account account, BigDecimal delta) {
        if (account == null || delta == null || delta.signum() == 0) {
            return;
        }
        BigDecimal current = account.getBalance() != null ? account.getBalance() : BigDecimal.ZERO;
        account.setBalance(current.add(delta));
        accountRepository.save(account);
    }

    private void fillMissingCategories(
            UUID environmentId,
            String merchant,
            List<ConfirmReceiptItem> payableLines,
            List<ConfirmReceiptDiscount> discounts) {
        Category grocery = merchantDefaultCategory.forMerchant(environmentId, merchant);
        if (grocery == null) {
            return;
        }
        for (ConfirmReceiptItem item : payableLines) {
            if (item.getCategoryId() == null) {
                item.setCategoryId(grocery.getId());
            }
        }
        for (ConfirmReceiptDiscount discount : discounts) {
            if (discount.getCategoryId() == null) {
                discount.setCategoryId(grocery.getId());
            }
        }
    }

    private void applyParentCategory(Transaction tx) {
        List<Category> childCategories = transactionRepository.findAllByParentId(tx.getId()).stream()
                .map(Transaction::getCategory)
                .toList();
        tx.setCategory(merchantDefaultCategory.displayCategory(
                tx.getEnvironment().getId(), tx.getMerchant(), childCategories));
        transactionRepository.save(tx);
    }

    private void requireCategories(List<ConfirmReceiptItem> payableLines, List<ConfirmReceiptDiscount> discounts) {
        boolean missingItemCategory = payableLines.stream().anyMatch(item -> item.getCategoryId() == null);
        boolean missingDiscountCategory = discounts.stream().anyMatch(discount -> discount.getCategoryId() == null);
        if (missingItemCategory || missingDiscountCategory) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Category is required");
        }
    }

    private Category resolveCategory(UUID categoryId) {
        if (categoryId == null) {
            return null;
        }
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + categoryId));
    }

    private static BigDecimal sumAmounts(List<ConfirmReceiptItem> lines) {
        return lines.stream()
                .map(item -> item.getAmount().setScale(2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
    }

    private void requireWriteAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }

    private static String clipRaw(String value) {
        return value.length() > 255 ? value.substring(0, 255) : value;
    }

    private String accountCountry(UUID accountId) {
        return accountId == null ? null : accountRepository.findById(accountId).map(ReceiptConfirmServiceImpl::accountCountry).orElse(null);
    }

    private static String accountCountry(com.tigtech.persfinance.ledger.domain.Account account) {
        return account == null || account.getBank() == null ? null : account.getBank().getCountry();
    }

    /**
     * The payment this receipt belongs to. A bank notification keeps the merchant as the bank sent
     * it ("ZABKA Z7180 K.2") while the receipt gets the store name ("Zabka"), so both are tried.
     */
    private Transaction findExistingExpense(UUID environmentId, ConfirmReceiptRequest request, Account account,
                                            String originalMerchant) {
        Transaction match = expenseIdempotency.findExistingParent(
                environmentId,
                request.getClientRef(),
                account.getId(),
                TransactionType.EXPENSE,
                request.getMerchant(),
                request.getTotalAmount(),
                request.getTransactionDate());
        if (match == null && originalMerchant != null && !originalMerchant.equalsIgnoreCase(request.getMerchant())) {
            match = expenseIdempotency.findExistingParent(
                    environmentId,
                    request.getClientRef(),
                    account.getId(),
                    TransactionType.EXPENSE,
                    originalMerchant,
                    request.getTotalAmount(),
                    request.getTransactionDate());
        }
        return match;
    }
}
