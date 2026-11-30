package com.tigtech.persfinance.service;

import com.tigtech.persfinance.domain.User;
import com.tigtech.persfinance.web.dto.CreateTransactionRequest;
import com.tigtech.persfinance.web.dto.ListTransactionsResponse;
import com.tigtech.persfinance.web.dto.TransactionResponse;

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

    com.tigtech.persfinance.web.dto.TransactionDetailsResponse getTransactionDetails(UUID environmentId, UUID transactionId);

    TransactionResponse replaceTransactionItems(UUID environmentId, UUID transactionId, com.tigtech.persfinance.web.dto.ReplaceTransactionItemsRequest request);

    TransactionResponse clearTransactionItems(UUID environmentId, UUID transactionId);

    TransactionResponse updateTransactionTags(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.web.dto.UpdateTransactionTagsRequest request);

    TransactionResponse updateTransactionCategory(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.web.dto.UpdateTransactionCategoryRequest request);
    TransactionResponse updateTransactionReviewStatus(UUID environmentId, UUID transactionId, User user, boolean isReviewed);

    TransactionResponse updateTransactionDetails(UUID environmentId, UUID transactionId, User user, com.tigtech.persfinance.web.dto.UpdateTransactionDetailsRequest request);

    ListTransactionsResponse getTransactionHistory(UUID environmentId, UUID categoryId, String merchant);

    ListTransactionsResponse getSimilarByPurchasedItems(UUID environmentId, UUID transactionId);
}
