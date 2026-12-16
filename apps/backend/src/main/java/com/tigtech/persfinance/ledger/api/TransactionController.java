package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.Transaction;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.application.TransactionAccess;
import com.tigtech.persfinance.ledger.application.TransactionService;
import com.tigtech.persfinance.identity.application.UserService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/environments/{environmentId}/transactions")
@RequiredArgsConstructor
@Tag(name = "Transactions", description = "Transaction management within an environment")
@SecurityRequirement(name = "bearerAuth")
public class TransactionController {

    private final TransactionService transactionService;
    private final UserService userService;
    private final TransactionAccess transactionAccess;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a transaction")
    public TransactionResponse createTransaction(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateTransactionRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.createTransaction(environmentId, user, request);
    }

    @GetMapping
    @Operation(summary = "List transactions")
    public ListTransactionsResponse listTransactions(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String q,
            @RequestParam(required = false, defaultValue = "POSTED") String status,
            @RequestParam(required = false, defaultValue = "transaction") String view) {
        User user = userService.getOrCreateUser(jwt);
        transactionAccess.requireRead(environmentId, user);
        return transactionService.listTransactions(environmentId, accountId, from, to, type, q, status, view);
    }

    @GetMapping("/history")
    @Operation(summary = "Get transaction history by category or merchant")
    public ListTransactionsResponse getHistory(
            @PathVariable UUID environmentId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID categoryId,
            @RequestParam(required = false) String merchant) {
        User user = userService.getOrCreateUser(jwt);
        transactionAccess.requireRead(environmentId, user);
        return transactionService.getTransactionHistory(environmentId, categoryId, merchant);
    }

    @GetMapping("/{transactionId}/similar")
    @Operation(summary = "Find line items with the same purchased item name")
    public ListTransactionsResponse getSimilarByPurchasedItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        transactionAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));
        return transactionService.getSimilarByPurchasedItems(environmentId, transactionId);
    }

    @GetMapping("/{transactionId}")
    @Operation(summary = "Get transaction details")
    public TransactionDetailsResponse getTransactionDetails(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        // The service checks the transaction belongs to this workspace; here, that the caller is a member.
        transactionAccess.requireRead(environmentId, userService.getOrCreateUser(jwt));
        return transactionService.getTransactionDetails(environmentId, transactionId);
    }

    @DeleteMapping("/{transactionId}")
    @Operation(summary = "Soft delete transaction")
    public TransactionResponse deleteTransaction(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        transactionAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        return transactionService.softDeleteTransaction(environmentId, transactionId);
    }

    @PutMapping("/{transactionId}/items")
    @Operation(summary = "Replace transaction items (Split)")
    public TransactionResponse replaceItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ReplaceTransactionItemsRequest request) {
        transactionAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        return transactionService.replaceTransactionItems(environmentId, transactionId, request);
    }

    @DeleteMapping("/{transactionId}/items")
    @Operation(summary = "Clear items (Un-split)")
    public TransactionResponse clearItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        transactionAccess.requireWrite(environmentId, userService.getOrCreateUser(jwt));
        return transactionService.clearTransactionItems(environmentId, transactionId);
    }

    @PutMapping("/{transactionId}/tags")
    @Operation(summary = "Replace transaction tags")
    public TransactionResponse replaceTags(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateTransactionTagsRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.updateTransactionTags(environmentId, transactionId, user, request);
    }
    @PutMapping("/{transactionId}/category")
    @Operation(summary = "Update transaction category")
    public TransactionResponse updateCategory(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateTransactionCategoryRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.updateTransactionCategory(environmentId, transactionId, user, request);
    }

    @PutMapping("/{transactionId}/account")
    @Operation(summary = "Move an expense or income to another account (balances follow)")
    public TransactionResponse updateAccount(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateTransactionAccountRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.updateTransactionAccount(environmentId, transactionId, user, request);
    }

    @PutMapping("/{transactionId}/debt")
    @Operation(summary = "Link an expense (debt payment) or income (money borrowed) to a debt")
    public TransactionResponse linkDebt(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody LinkDebtRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.linkDebt(environmentId, transactionId, user, request);
    }

    @DeleteMapping("/{transactionId}/debt")
    @Operation(summary = "Unlink a transaction from its debt: it is an expense or income again")
    public TransactionResponse unlinkDebt(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.unlinkDebt(environmentId, transactionId, user);
    }

    @PutMapping("/{transactionId}/details")
    @Operation(summary = "Update a transaction name or amount")
    public TransactionResponse updateDetails(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateTransactionDetailsRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.updateTransactionDetails(environmentId, transactionId, user, request);
    }

    @PutMapping("/{transactionId}/review")
    @Operation(summary = "Update transaction review status")
    public TransactionResponse updateReviewStatus(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody UpdateTransactionReviewRequest request) {
        User user = userService.getOrCreateUser(jwt);
        return transactionService.updateTransactionReviewStatus(environmentId, transactionId, user, request.getIsReviewed());
    }


}
