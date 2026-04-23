package com.tigtech.persfinance.repository;

import com.tigtech.persfinance.domain.TransactionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface TransactionItemRepository extends JpaRepository<TransactionItem, UUID> {

        boolean existsByCategoryIdIn(Collection<UUID> categoryIds);

    @Query("SELECT COALESCE(SUM(ti.amount), 0) FROM TransactionItem ti " +
            "WHERE ti.transaction.environment.id = :envId " +
            "AND ti.transaction.type = com.tigtech.persfinance.domain.TransactionType.EXPENSE " +
            "AND ti.category.id = :categoryId " +
            "AND ti.transaction.transactionDate >= :start AND ti.transaction.transactionDate < :end")
    BigDecimal sumItemizedExpensesByCategoryId(@Param("envId") UUID envId,
                                             @Param("categoryId") UUID categoryId,
                                             @Param("start") Instant start,
                                             @Param("end") Instant end);

    @Query("SELECT ti.category.name, SUM(ti.amount) " +
            "FROM TransactionItem ti " +
            "WHERE ti.transaction.environment.id = :envId " +
            "AND ti.transaction.type = com.tigtech.persfinance.domain.TransactionType.EXPENSE " +
            "AND ti.transaction.transactionDate >= :start AND ti.transaction.transactionDate < :end " +
            "GROUP BY ti.category.name")
    List<Object[]> sumItemizedExpensesByCategory(@Param("envId") UUID envId,
                                                   @Param("start") Instant start,
                                                   @Param("end") Instant end);
}
