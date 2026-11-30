package com.tigtech.persfinance.service.impl;

import com.tigtech.persfinance.domain.*;
import com.tigtech.persfinance.repository.*;
import com.tigtech.persfinance.service.ReceiptConfirmService;
import com.tigtech.persfinance.storage.ReceiptObjectKeys;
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
        
        // 1. Validate line signs and total match (1 cent tolerance).
        BigDecimal itemsSum = BigDecimal.ZERO;
        for (ConfirmReceiptItem item : request.getItems()) {
            String lineType = item.getLineType() == null ? "item" : item.getLineType().trim().toLowerCase();
            BigDecimal amount = item.getAmount().setScale(2, RoundingMode.HALF_UP);
            if ("item".equals(lineType) || "deposit".equals(lineType)) {
                if (amount.compareTo(new BigDecimal("0.01")) < 0) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                            "Product and deposit amounts must be greater than zero.");
                }
            } else if (!"discount".equals(lineType)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown line type: " + lineType);
            } else if (amount.compareTo(BigDecimal.ZERO) == 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "A discount line cannot be zero.");
            }
            itemsSum = itemsSum.add(amount);
        }
        itemsSum = itemsSum.setScale(2, RoundingMode.HALF_UP);
        BigDecimal total = request.getTotalAmount().setScale(2, RoundingMode.HALF_UP);
        if (itemsSum.subtract(total).abs().compareTo(new BigDecimal("0.01")) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                String.format("Sum of items (%s) does not match total amount (%s)", itemsSum, total));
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
        
        // 4. Create items
        for (ConfirmReceiptItem itemDto : request.getItems()) {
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

        // 5. Update account balance
        BigDecimal current = account.getBalance() != null ? account.getBalance() : BigDecimal.ZERO;
        account.setBalance(current.subtract(tx.getAmount()));
        accountRepository.save(account);

        return ConfirmReceiptResponse.builder()
                .transactionId(tx.getId())
                .receiptObjectKey(tx.getReceiptObjectKey())
                .build();
    }

    private void requireWriteAccess(UUID envId, UUID userId) {
        EnvironmentMember member = environmentMemberRepository.findByEnvironmentIdAndUserId(envId, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied to environment"));

        if (member.getRole() == EnvironmentRole.READ) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Insufficient permissions (READ only)");
        }
    }
}
