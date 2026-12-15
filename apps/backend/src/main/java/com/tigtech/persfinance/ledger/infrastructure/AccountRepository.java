package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.Account;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@Repository
public interface AccountRepository extends JpaRepository<Account, UUID> {
    List<Account> findAllByEnvironmentId(UUID environmentId);

    List<Account> findAllByEnvironmentIdAndActiveTrue(UUID environmentId);

    java.util.Optional<Account> findByIdAndActiveTrue(UUID id);

    java.util.Optional<Account> findByIdAndEnvironmentIdAndActiveTrue(UUID id, UUID environmentId);

    @Query("SELECT COALESCE(SUM(a.balance), 0) FROM Account a WHERE a.environment.id = :environmentId AND a.active = true")
    BigDecimal sumTotalBalanceByEnvironment(@Param("environmentId") UUID environmentId);

    boolean existsByMaskedNumberAndActiveTrue(String maskedNumber);

    long countByDebtTypeIdAndActiveTrue(UUID debtTypeId);

    @Modifying
    @Query("UPDATE Account a SET a.debtType = null WHERE a.debtType.id = :debtTypeId")
    int clearDebtType(@Param("debtTypeId") UUID debtTypeId);
}
