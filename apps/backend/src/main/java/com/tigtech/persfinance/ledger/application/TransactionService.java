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

    TransactionResponse updateTransactionDetails(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.ledger.api.UpdateTransactionDetailsRequest request);

    ListTransactionsResponse getTransactionHistory(UUID environmentId, UUID categoryId, String merchant);

    ListTransactionsResponse getSimilarByPurchasedItems(UUID environmentId, UUID transactionId);
}
