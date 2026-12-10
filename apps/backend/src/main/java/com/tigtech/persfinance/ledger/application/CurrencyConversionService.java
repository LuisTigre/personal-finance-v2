package com.tigtech.persfinance.ledger.application;
import com.tigtech.persfinance.ledger.domain.ExchangeRate;

import com.tigtech.persfinance.ledger.infrastructure.ExchangeRateRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Optional;

/**
 * Converts monetary amounts between the four supported currencies
 * (EUR, PLN, USD, AOA) using persisted exchange rates.
 *
 * <p>All conversions go through EUR as the intermediary:
 * {@code from → EUR → to}. EUR↔EUR is an identity operation.
 *
 * <p>If no rate is found for the requested date, the most recent
 * available rate on or before that date is used. If still no rate
 * is found, the original amount is returned unchanged and a warning
 * is logged — so the dashboard degrades gracefully rather than failing.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CurrencyConversionService {

    private static final String EUR = "EUR";
    private static final RoundingMode ROUNDING = RoundingMode.HALF_UP;
    private static final int SCALE = 2;
    private static final MathContext DIVISION_CONTEXT = new MathContext(18, ROUNDING);

    private final ExchangeRateRepository exchangeRateRepository;

    /**
     * Converts {@code amount} from {@code fromCurrency} to {@code toCurrency}
     * using the rate applicable on {@code date}.
     *
     * @param amount       the monetary value to convert
     * @param fromCurrency 3-letter ISO code (EUR, PLN, USD, or AOA)
     * @param toCurrency   3-letter ISO code (EUR, PLN, USD, or AOA)
     * @param date         the date for which to look up the rate
     * @return converted amount rounded to 2 decimal places
     */
    public BigDecimal convert(BigDecimal amount, String fromCurrency, String toCurrency, LocalDate date) {
        if (amount == null) return BigDecimal.ZERO;

        String from = fromCurrency == null ? EUR : fromCurrency.trim().toUpperCase();
        String to   = toCurrency   == null ? EUR : toCurrency.trim().toUpperCase();

        if (from.equals(to)) return amount.setScale(SCALE, ROUNDING);

        // Step 1: from → EUR
        BigDecimal inEur = toEur(amount, from, date);

        // Step 2: EUR → to
        if (EUR.equals(to)) return inEur.setScale(SCALE, ROUNDING);

        BigDecimal eurToTarget = getRate(EUR, to, date);
        if (eurToTarget == null) {
            log.warn("CurrencyConversionService: no rate EUR→{} for date {} — returning original amount", to, date);
            return amount.setScale(SCALE, ROUNDING);
        }

        return inEur.multiply(eurToTarget).setScale(SCALE, ROUNDING);
    }

    /** Convenience overload that uses today's date. */
    public BigDecimal convert(BigDecimal amount, String fromCurrency, String toCurrency) {
        return convert(amount, fromCurrency, toCurrency, LocalDate.now());
    }

    // ── helpers ─────────────────────────────────────────────────────────────

    private BigDecimal toEur(BigDecimal amount, String from, LocalDate date) {
        if (EUR.equals(from)) return amount;

        BigDecimal eurFromSource = getRate(EUR, from, date);
        if (eurFromSource == null || eurFromSource.compareTo(BigDecimal.ZERO) == 0) {
            log.warn("CurrencyConversionService: no rate EUR→{} for date {} — treating as 1:1", from, date);
            return amount;
        }

        // amount / rate(EUR→from) = amount in EUR
        return amount.divide(eurFromSource, DIVISION_CONTEXT);
    }

    /**
     * Returns the rate for EUR→{@code target} on or before {@code date},
     * or {@code null} if no rate is stored.
     */
    private BigDecimal getRate(String base, String target, LocalDate date) {
        Optional<ExchangeRate> opt = exchangeRateRepository
                .findLatestOnOrBefore(base, target, date);
        return opt.map(ExchangeRate::getRate).orElse(null);
    }
}
