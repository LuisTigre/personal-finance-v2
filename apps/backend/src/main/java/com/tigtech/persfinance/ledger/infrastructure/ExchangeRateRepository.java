package com.tigtech.persfinance.ledger.infrastructure;

import com.tigtech.persfinance.ledger.domain.ExchangeRate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ExchangeRateRepository extends JpaRepository<ExchangeRate, UUID> {

    Optional<ExchangeRate> findByBaseCurrencyAndTargetCurrencyAndRateDate(
            String baseCurrency, String targetCurrency, LocalDate rateDate);

    /** Returns the most recent rate for the given currency pair on or before the given date. */
    @Query("SELECT er FROM ExchangeRate er " +
           "WHERE er.baseCurrency = :base AND er.targetCurrency = :target AND er.rateDate <= :date " +
           "ORDER BY er.rateDate DESC LIMIT 1")
    Optional<ExchangeRate> findLatestOnOrBefore(
            @Param("base") String base,
            @Param("target") String target,
            @Param("date") LocalDate date);
}
