package com.tigtech.persfinance.ledger.infrastructure;
import com.tigtech.persfinance.identity.domain.EnvironmentMember;

import com.tigtech.persfinance.ledger.application.AccountSpending;
import com.tigtech.persfinance.ledger.domain.Transaction;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID> {

        List<Transaction> findAllByEnvironmentId(UUID environmentId);

        List<Transaction> findAllByEnvironmentIdAndParentIsNull(UUID environmentId);

        Optional<Transaction> findByEnvironmentIdAndClientRef(UUID environmentId, UUID clientRef);

        List<Transaction> findAllByParentId(UUID parentId);

        List<Transaction> findAllByParentIdIn(java.util.Collection<UUID> parentIds);

        long countByParentId(UUID parentId);

        void deleteAllByParentId(UUID parentId);

        boolean existsByEnvironmentId(UUID environmentId);

        boolean existsByCategoryIdIn(Collection<UUID> categoryIds);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE " +
            "AND t.isItemized = false " +
            "AND t.category.id = :categoryId " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end" +
            AccountSpending.EXPENSE_PREDICATE)
    java.math.BigDecimal sumNonItemizedExpenses(@Param("envId") UUID envId,
                                                @Param("categoryId") UUID categoryId,
                                                @Param("start") Instant start,
                                                @Param("end") Instant end,
                                                @Param("expenseRuleStart") Instant expenseRuleStart);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NOT NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE " +
            "AND t.category.id = :categoryId " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end" +
            AccountSpending.EXPENSE_PREDICATE)
    java.math.BigDecimal sumChildExpensesByCategoryId(@Param("envId") UUID envId,
                                                       @Param("categoryId") UUID categoryId,
                                                       @Param("start") Instant start,
                                                       @Param("end") Instant end,
                                                       @Param("expenseRuleStart") Instant expenseRuleStart);

    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NULL " +
            "AND t.type = :type " +
            "AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end")
    java.math.BigDecimal sumTotalByTypeAndDate(@Param("envId") UUID envId,
                                               @Param("type") com.tigtech.persfinance.ledger.domain.TransactionType type,
                                               @Param("start") Instant start,
                                               @Param("end") Instant end);

        @Query("SELECT t FROM Transaction t WHERE t.environment.id = :envId AND t.parent IS NULL ORDER BY t.transactionDate DESC, t.createdAt DESC")
    List<Transaction> findRecentTransactions(@Param("envId") UUID envId, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT t.category.name, SUM(t.amount) " +
            "FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE " +
            "AND t.isItemized = false " +
            "AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end " +
            AccountSpending.EXPENSE_PREDICATE +
            "GROUP BY t.category.name")
    List<Object[]> sumNonItemizedExpensesByCategory(@Param("envId") UUID envId,
                                                      @Param("start") Instant start,
                                                      @Param("end") Instant end,
                                                      @Param("expenseRuleStart") Instant expenseRuleStart);

    @Query("SELECT t.category.name, SUM(t.amount) " +
            "FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NOT NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE " +
            "AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end " +
            AccountSpending.EXPENSE_PREDICATE +
            "GROUP BY t.category.name")
    List<Object[]> sumChildExpensesByCategory(@Param("envId") UUID envId,
                                              @Param("start") Instant start,
                                              @Param("end") Instant end,
                                              @Param("expenseRuleStart") Instant expenseRuleStart);

    @Query("SELECT t.category.name, SUM(t.amount) " +
            "FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.INCOME " +
            "AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end " +
            "GROUP BY t.category.name")
    List<Object[]> sumIncomeByCategory(@Param("envId") UUID envId,
                                       @Param("start") Instant start,
                                       @Param("end") Instant end);

    @Query(value = "SELECT CAST(t.transaction_date AS DATE) as tdate, SUM(t.amount) " +
            "FROM transactions t " +
            "LEFT JOIN accounts a ON a.id = t.account_id " +
            "LEFT JOIN transactions parent ON parent.id = t.parent_id " +
            "LEFT JOIN accounts pa ON pa.id = parent.account_id " +
            "WHERE t.environment_id = :envId " +
            "AND t.parent_id IS NULL " +
            "AND t.type = 'EXPENSE' " +
            "AND t.status = 'POSTED' " +
            "AND t.transaction_date >= :start AND t.transaction_date < :end " +
            "AND (t.created_at < :expenseRuleStart " +
            "OR COALESCE(a.account_type, pa.account_type) IS NULL " +
            "OR COALESCE(a.account_type, pa.account_type) NOT IN ('SAVINGS', 'CREDIT_CARD')) " +
            "GROUP BY CAST(t.transaction_date AS DATE) " +
            "ORDER BY tdate ASC", nativeQuery = true)
    List<Object[]> getDailyExpenseTrendNative(@Param("envId") UUID envId,
                                               @Param("start") Instant start,
                                               @Param("end") Instant end,
                                               @Param("expenseRuleStart") Instant expenseRuleStart);

    @Query("SELECT t.merchant, SUM(t.amount) " +
            "FROM Transaction t " +
            "WHERE t.environment.id = :envId " +
            "AND t.parent IS NULL " +
            "AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE " +
            "AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED " +
            "AND t.merchant IS NOT NULL " +
            "AND t.transactionDate >= :start AND t.transactionDate < :end " +
            AccountSpending.EXPENSE_PREDICATE +
            "GROUP BY t.merchant " +
            "ORDER BY SUM(t.amount) DESC")
    List<Object[]> getTopMerchants(@Param("envId") UUID envId,
                                   @Param("start") Instant start,
                                   @Param("end") Instant end,
                                   @Param("expenseRuleStart") Instant expenseRuleStart,
                                   org.springframework.data.domain.Pageable pageable);

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.id = :transactionId
        AND EXISTS (SELECT 1 FROM EnvironmentMember em WHERE em.environment = t.environment AND em.user.id = :userId)
        """)
    Optional<Transaction> findByIdAndUserHasAccess(UUID transactionId, UUID userId);

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.environment.id = :envId
                                        AND t.parent IS NULL
          AND t.status = :status
          AND t.transactionDate >= :fromDate
          AND t.transactionDate <= :toDate
          AND (
            :q = '' OR
            LOWER(COALESCE(t.description, '')) LIKE LOWER(CONCAT('%', :q, '%')) OR
            LOWER(COALESCE(t.merchant, '')) LIKE LOWER(CONCAT('%', :q, '%'))
          )
        ORDER BY t.transactionDate DESC
        """)
    List<Transaction> findAllInEnvironment(
            UUID envId,
            Instant fromDate,
            Instant toDate,
            String q,
            TransactionStatus status
    );

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.environment.id = :envId
                                        AND t.parent IS NULL
          AND t.account.id = :accountId
          AND t.status = :status
          AND t.transactionDate >= :fromDate
          AND t.transactionDate <= :toDate
          AND (
            :q = '' OR
            LOWER(COALESCE(t.description, '')) LIKE LOWER(CONCAT('%', :q, '%')) OR
            LOWER(COALESCE(t.merchant, '')) LIKE LOWER(CONCAT('%', :q, '%'))
          )
        ORDER BY t.transactionDate DESC
        """)
    List<Transaction> findAllInAccount(
            UUID envId,
            UUID accountId,
            Instant fromDate,
            Instant toDate,
            String q,
            TransactionStatus status
    );

    @Query("""
        SELECT COUNT(t) > 0 FROM Transaction t
        WHERE t.account.id = :accountId
    """)
    boolean hasRelatedTransactions(@Param("accountId") UUID accountId);

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.environment.id = :envId
                                        AND t.parent IS NULL
          AND t.type = :type
          AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED
          AND t.transactionDate >= :start
          AND t.transactionDate < :end
        """)
    List<Transaction> findPostedByTypeAndDate(
            @Param("envId") UUID envId,
            @Param("type") TransactionType type,
            @Param("start") Instant start,
            @Param("end") Instant end);

                @Query("""
                                SELECT t FROM Transaction t
                                WHERE t.environment.id = :envId
                                        AND t.parent IS NULL
                                        AND t.type = com.tigtech.persfinance.ledger.domain.TransactionType.EXPENSE
                                        AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED
                                        AND LOWER(TRIM(COALESCE(t.merchant, ''))) = LOWER(TRIM(:merchant))
                                        AND t.transactionDate >= :fromDate
                                        AND t.transactionDate <= :toDate
                                ORDER BY t.transactionDate DESC
                                """)
                List<Transaction> findPossibleReceiptDuplicates(
                                                @Param("envId") UUID envId,
                                                @Param("merchant") String merchant,
                                                @Param("fromDate") Instant fromDate,
                                                @Param("toDate") Instant toDate);

    @Query("""
        SELECT t FROM Transaction t
        WHERE t.environment.id = :envId
          AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED
          AND (:categoryId IS NULL OR t.category.id = :categoryId)
          AND (:merchant IS NULL OR LOWER(TRIM(COALESCE(t.merchant, ''))) = LOWER(TRIM(:merchant)))
        ORDER BY t.transactionDate DESC
        """)
    List<Transaction> findHistory(
            @Param("envId") UUID envId,
            @Param("categoryId") UUID categoryId,
            @Param("merchant") String merchant);

    /**
     * Posted line items whose name matches this item, at any store.
     * Case and surrounding spaces are ignored. A name of at least five
     * characters also matches when one name contains the other.
     * The open line item is included.
     */
    @Query("""
        SELECT t FROM Transaction t
        WHERE t.environment.id = :envId
          AND t.parent IS NOT NULL
          AND t.status = com.tigtech.persfinance.ledger.domain.TransactionStatus.POSTED
          AND TRIM(COALESCE(:itemName, '')) <> ''
          AND (
            LOWER(TRIM(COALESCE(t.description, ''))) = LOWER(TRIM(:itemName))
            OR (
              LENGTH(TRIM(:itemName)) >= 5
              AND LOCATE(LOWER(TRIM(:itemName)), LOWER(TRIM(COALESCE(t.description, '')))) > 0
            )
            OR (
              LENGTH(TRIM(COALESCE(t.description, ''))) >= 5
              AND LOCATE(LOWER(TRIM(t.description)), LOWER(TRIM(:itemName))) > 0
            )
          )
        ORDER BY t.transactionDate DESC
        """)
    List<Transaction> findPostedLineItemsByName(
            @Param("envId") UUID envId,
            @Param("itemName") String itemName);

    @Query("""
            SELECT t FROM Transaction t
            WHERE t.environment.id = :envId
              AND t.account.id = :accountId
              AND t.parent IS NULL
              AND t.type = :type
              AND t.transactionDate = :transactionDate
              AND t.amount = :amount
              AND t.merchant IS NOT NULL
              AND (LOWER(TRIM(t.merchant)) = LOWER(TRIM(:merchant))
                   OR LOWER(TRIM(t.merchantRaw)) = LOWER(TRIM(:merchant)))
            ORDER BY t.createdAt ASC
            """)
    List<Transaction> findParentIdempotencyMatches(
            @Param("envId") UUID envId,
            @Param("accountId") UUID accountId,
            @Param("type") com.tigtech.persfinance.ledger.domain.TransactionType type,
            @Param("merchant") String merchant,
            @Param("amount") java.math.BigDecimal amount,
            @Param("transactionDate") Instant transactionDate);

    /** Payments of recurring items: transactions linked to them since a date, newest first. */
    @Query("""
        SELECT t FROM Transaction t
        WHERE t.recurringItem.id IN :itemIds
          AND t.status <> com.tigtech.persfinance.ledger.domain.TransactionStatus.DELETED
          AND t.transactionDate >= :since
        ORDER BY t.transactionDate DESC
        """)
    List<Transaction> findRecurringPayments(@Param("itemIds") java.util.Collection<UUID> itemIds, @Param("since") Instant since);
}
