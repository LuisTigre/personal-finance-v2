package com.tigtech.persfinance.ledger;
import com.tigtech.persfinance.ledger.api.TransactionResponse;
import com.tigtech.persfinance.ledger.api.ListTransactionsResponse;
import com.tigtech.persfinance.ledger.api.TransactionDetailsResponse;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionTagsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionReviewRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest;
import com.tigtech.persfinance.ledger.api.UpdateTransactionCategoryRequest;
import com.tigtech.persfinance.ledger.api.Transaction;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.api.TransactionService;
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
        return transactionService.getTransactionHistory(environmentId, categoryId, merchant);
    }

    @GetMapping("/{transactionId}/similar")
    @Operation(summary = "Find line items with the same purchased item name")
    public ListTransactionsResponse getSimilarByPurchasedItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        userService.getOrCreateUser(jwt);
        return transactionService.getSimilarByPurchasedItems(environmentId, transactionId);
    }

    @GetMapping("/{transactionId}")
    @Operation(summary = "Get transaction details")
    public TransactionDetailsResponse getTransactionDetails(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        // Validation of environmentId inside the service
        return transactionService.getTransactionDetails(environmentId, transactionId);
    }

    @DeleteMapping("/{transactionId}")
    @Operation(summary = "Soft delete transaction")
    public TransactionResponse deleteTransaction(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
        return transactionService.softDeleteTransaction(environmentId, transactionId);
    }

    @PutMapping("/{transactionId}/items")
    @Operation(summary = "Replace transaction items (Split)")
    public TransactionResponse replaceItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ReplaceTransactionItemsRequest request) {
        return transactionService.replaceTransactionItems(environmentId, transactionId, request);
    }

    @DeleteMapping("/{transactionId}/items")
    @Operation(summary = "Clear items (Un-split)")
    public TransactionResponse clearItems(
            @PathVariable UUID environmentId,
            @PathVariable UUID transactionId,
            @AuthenticationPrincipal Jwt jwt) {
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
