package com.tigtech.persfinance.ledger.application;

import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.ledger.api.CreateTransactionRequest;
import com.tigtech.persfinance.ledger.api.ListTransactionsResponse;
import com.tigtech.persfinance.ledger.api.TransactionResponse;

import java.time.Instant;
import java.util.UUID;

public interface TransactionService {

    TransactionResponse createTransaction(UUID environmentId, User user, CreateTransactionRequest request);

    ListTransactionsResponse listTransactions(UUID environmentId,
                                            UUID accountId,
                                            Instant from,
                                            Instant to,
                                            String type,
                                            String q,
                                            String status,
                                            String view);

    TransactionResponse softDeleteTransaction(UUID environmentId, UUID transactionId);

    com.tigtech.persfinance.ledger.api.TransactionDetailsResponse getTransactionDetails(UUID environmentId, UUID transactionId);

    TransactionResponse replaceTransactionItems(UUID environmentId, UUID transactionId, com.tigtech.persfinance.ledger.api.ReplaceTransactionItemsRequest request);

    TransactionResponse clearTransactionItems(UUID environmentId, UUID transactionId);

    TransactionResponse updateTransactionTags(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.UpdateTransactionTagsRequest request);

    TransactionResponse updateTransactionCategory(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.UpdateTransactionCategoryRequest request);
    TransactionResponse updateTransactionReviewStatus(UUID environmentId, UUID transactionId, User user, boolean isReviewed);

    /** Moves an expense or income (and its receipt lines) to another account; balances follow. */
    TransactionResponse updateTransactionAccount(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.UpdateTransactionAccountRequest request);

    /** Turns an expense into a payment of a debt, or an income into money borrowed (the debt grows). */
    TransactionResponse linkDebt(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.LinkDebtRequest request);

    /** Undoes {@link #linkDebt}: the transaction is an expense or income again. */
    TransactionResponse unlinkDebt(UUID environmentId, UUID transactionId, User user);

    TransactionResponse updateTransactionDetails(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest request);

    ListTransactionsResponse getTransactionHistory(UUID environmentId, UUID categoryId, String merchant);

    ListTransactionsResponse getSimilarByPurchasedItems(UUID environmentId, UUID transactionId);

    /**
     * Sets an account's balance to the real one by recording the difference as a
     * "Balance adjustment" (a one-sided transfer: not spending, not income).
     * Empty when the balance already matches.
     */
    java.util.Optional<TransactionResponse> adjustBalance(UUID environmentId, UUID accountId, User user, java.math.BigDecimal targetBalance);
}
