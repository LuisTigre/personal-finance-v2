package com.tigtech.persfinance.ledger.domain;

import com.tigtech.persfinance.identity.domain.Environment;
import com.tigtech.persfinance.identity.domain.User;

import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * A bill, subscription or income that repeats (Spotify every month, rent, salary).
 * Kept per environment on the server, so every device and every member sees the same
 * list. Its payments are the real transactions linked to it (transactions.recurring_item_id).
 */
@Entity
@Table(name = "recurring_items")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RecurringItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Environment environment;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 16)
    private String emoji;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Builder.Default
    private TransactionType type = TransactionType.EXPENSE;

    /** Text that identifies its transactions, e.g. "spotify". */
    @Column(name = "merchant_pattern", length = 120)
    private String merchantPattern;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private Category category;

    /** The account it is usually paid from or into. Optional. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    @OnDelete(action = OnDeleteAction.SET_NULL)
    private Account account;

    @Column(nullable = false, precision = 38, scale = 2)
    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    @Column(name = "amount_mode", nullable = false, length = 10)
    @Builder.Default
    private RecurringAmountMode amountMode = RecurringAmountMode.EXACT;

    @Column(name = "amount_min", precision = 38, scale = 2)
    private BigDecimal amountMin;

    @Column(name = "amount_max", precision = 38, scale = 2)
    private BigDecimal amountMax;

    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "frequency_unit", nullable = false, length = 10)
    @Builder.Default
    private RecurringFrequencyUnit frequencyUnit = RecurringFrequencyUnit.MONTH;

    @Column(name = "frequency_interval", nullable = false)
    @Builder.Default
    private int frequencyInterval = 1;

    @Column(name = "next_date", nullable = false)
    private LocalDate nextDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "auto_review", nullable = false, length = 10)
    @Builder.Default
    private RecurringAutoReview autoReview = RecurringAutoReview.NEVER;

    @Column(nullable = false)
    @Builder.Default
    private boolean active = true;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Builder.Default
    private RecurringSource source = RecurringSource.MANUAL;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_id")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by_id")
    private User updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    @Builder.Default
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at")
    @Builder.Default
    private Instant updatedAt = Instant.now();

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
        if (updatedAt == null) updatedAt = Instant.now();
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = Instant.now();
    }

    /** The date one period after {@code from}. */
    public LocalDate step(LocalDate from) {
        int n = Math.max(1, frequencyInterval);
        return switch (frequencyUnit) {
            case WEEK -> from.plusWeeks(n);
            case MONTH -> from.plusMonths(n);
            case YEAR -> from.plusYears(n);
        };
    }
}
