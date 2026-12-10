package com.tigtech.persfinance.ledger.domain;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(
    name = "exchange_rates",
    uniqueConstraints = @UniqueConstraint(
        name = "uq_exchange_rates_pair_date",
        columnNames = {"base_currency", "target_currency", "rate_date"}
    )
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExchangeRate {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Always "EUR" — all rates are EUR-based. */
    @Column(name = "base_currency", nullable = false, length = 3)
    private String baseCurrency;

    /** The currency this rate converts EUR into (e.g. PLN, USD, AOA). */
    @Column(name = "target_currency", nullable = false, length = 3)
    private String targetCurrency;

    /** How many target-currency units equal 1 EUR. */
    @Column(nullable = false, precision = 18, scale = 8)
    private BigDecimal rate;

    @Column(name = "rate_date", nullable = false)
    private LocalDate rateDate;
}
