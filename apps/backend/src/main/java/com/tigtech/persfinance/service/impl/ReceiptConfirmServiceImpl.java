package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.*;
import com.tigtech.persfinance.service.ReceiptConfirmService;
import com.tigtech.persfinance.storage.ReceiptObjectKeys;
import com.tigtech.persfinance.web.dto.ConfirmReceiptDiscount;
import com.tigtech.persfinance.web.dto.ConfirmReceiptItem;
import com.tigtech.persfinance.web.dto.ConfirmReceiptRequest;
import com.tigtech.persfinance.web.dto.ConfirmReceiptResponse;
import lombok.RequiredArgsConstructor;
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

    @Override
    @Transactional
    public ConfirmReceiptResponse confirm(UUID environmentId, User user, ConfirmReceiptRequest request) {
        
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

        // 3. Create parent transaction (EXPENSE)
        Transaction tx = Transaction.builder()
                .environment(env)
                .type(TransactionType.EXPENSE)
                .status(TransactionStatus.POSTED)
                .amount(request.getTotalAmount())
                .currency(request.getCurrency())
                .transactionDate(request.getTransactionDate())
                .merchant(request.getMerchant())
                .description(request.getDescription())
                .isItemized(true)
                .account(account)
                .createdBy(user)
                .build();

        if (request.getReceiptObjectKey() != null && !request.getReceiptObjectKey().isBlank()) {
            try {
                ReceiptObjectKeys.requireOwned(environmentId, request.getReceiptObjectKey());
            } catch (IllegalArgumentException ex) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, ex.getMessage());
            }
            tx.setReceiptObjectKey(request.getReceiptObjectKey());
        }

        tx = transactionRepository.save(tx);
        
        // 4. Create product and deposit lines, then discounts as negative amounts.
        for (ConfirmReceiptItem itemDto : payableLines) {
            Category cat = categoryRepository.findById(itemDto.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + itemDto.getCategoryId()));

            Transaction child = Transaction.builder()
                    .environment(env)
                    .createdBy(user)
                    .parent(tx)
                    .type(TransactionType.EXPENSE)
                    .status(TransactionStatus.POSTED)
                    .currency(request.getCurrency())
                    .transactionDate(request.getTransactionDate())
                    .account(account)
                    .merchant(request.getMerchant())
                    .description(itemDto.getName())
                    .category(cat)
                    .amount(itemDto.getAmount())
                    .quantity(itemDto.getQuantity())
                    .unitPrice(itemDto.getUnitPrice())
                    .build();
            transactionRepository.save(child);
        }
        for (ConfirmReceiptDiscount discount : discounts) {
            Category cat = categoryRepository.findById(discount.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + discount.getCategoryId()));
            Transaction child = Transaction.builder()
                    .environment(env)
                    .createdBy(user)
                    .parent(tx)
                    .type(TransactionType.EXPENSE)
                    .status(TransactionStatus.POSTED)
                    .currency(request.getCurrency())
                    .transactionDate(request.getTransactionDate())
                    .account(account)
                    .merchant(request.getMerchant())
                    .description(discount.getName())
                    .category(cat)
                    .amount(discount.getAmount().setScale(2, RoundingMode.HALF_UP).negate())
                    .quantity(BigDecimal.ONE)
                    .unitPrice(discount.getAmount().setScale(2, RoundingMode.HALF_UP).negate())
                    .build();
            transactionRepository.save(child);
        }

        // 5. Update account balance
        BigDecimal current = account.getBalance() != null ? account.getBalance() : BigDecimal.ZERO;
        account.setBalance(current.subtract(tx.getAmount()));
        accountRepository.save(account);

        return ConfirmReceiptResponse.builder()
                .transactionId(tx.getId())
                .receiptObjectKey(tx.getReceiptObjectKey())
                .build();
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
}
