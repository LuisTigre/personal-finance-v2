package com.tigtech.persfinance.ledger.api;

import com.tigtech.persfinance.ledger.domain.RecurringAmountMode;
import com.tigtech.persfinance.ledger.domain.RecurringAutoReview;
import com.tigtech.persfinance.ledger.domain.RecurringFrequencyUnit;
import com.tigtech.persfinance.ledger.domain.RecurringSource;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
public class RecurringItemResponse {
    private UUID id;
    private String name;
    private String emoji;
    private TransactionType type;
    private String merchantPattern;
    private UUID categoryId;
    private String categoryName;
    private String categoryEmoji;
    private UUID accountId;
    private String accountName;
    private BigDecimal amount;
    private RecurringAmountMode amountMode;
    private BigDecimal amountMin;
    private BigDecimal amountMax;
    private String currency;
    private RecurringFrequencyUnit frequencyUnit;
    private int frequencyInterval;
    private LocalDate nextDate;
    private RecurringAutoReview autoReview;
    private boolean active;
    private String notes;
    private RecurringSource source;
    private Instant createdAt;
    /** Transactions linked to it in the last 13 months, newest first. */
    private List<Payment> payments;

    @Data
    @Builder
    public static class Payment {
        private UUID transactionId;
        private Instant date;
        private BigDecimal amount;
        private String merchant;
    }
}
