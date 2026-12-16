package com.tigtech.persfinance.ledger.domain;
import com.tigtech.persfinance.identity.domain.User;
import com.tigtech.persfinance.identity.domain.Environment;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

@Entity
@Table(
        name = "transactions",
        indexes = {
                @Index(name = "idx_transactions_date", columnList = "transaction_date"),
                @Index(name = "idx_transactions_account_id", columnList = "account_id"),
                @Index(name = "idx_transactions_env_id", columnList = "environment_id"),
            @Index(name = "idx_transactions_parent_id", columnList = "parent_id"),
                @Index(name = "idx_transactions_created_by_id", columnList = "created_by_id")
        },
        uniqueConstraints = {
                // Mirrors ux_transactions_env_client_ref (V17). NULLs never collide.
                @UniqueConstraint(name = "ux_transactions_env_client_ref",
                        columnNames = {"environment_id", "client_ref"})
        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TransactionType type;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    @Column(nullable = false)
    private TransactionStatus status = TransactionStatus.POSTED;

    @Column(nullable = false, precision = 38, scale = 2)
    private BigDecimal amount;

    @Column(precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(name = "unit_price", precision = 19, scale = 4)
    private BigDecimal unitPrice;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(name = "transaction_date", nullable = false)
    private Instant transactionDate;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column
    private String description;

    @Column(length = 120)
    private String merchant;

    /**
     * Merchant exactly as the bank, the notification or the receipt gave it, e.g. "ZABKA Z7180 K.1".
     * Written once when the transaction is created and never changed by a rename.
     */
    @Column(name = "merchant_raw", length = 255)
    private String merchantRaw;

    @Column(name = "receipt_object_key", length = 500)
    private String receiptObjectKey;

    /** Key the mobile app gave this payment (its local row id). Null for web and manual entries. */
    @Column(name = "client_ref")
    private UUID clientRef;

    @Column(name = "is_reviewed", nullable = false)
    @Builder.Default
    private boolean isReviewed = false;

    @Column(name = "is_itemized", nullable = false)
    @Builder.Default
    private boolean isItemized = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Transaction parent;

    @ElementCollection
    @CollectionTable(name = "transaction_tags", joinColumns = @JoinColumn(name = "transaction_id"))
    @Column(name = "tag_id", nullable = false)
    @Builder.Default
    private Set<String> tagIds = new HashSet<>();

    // Linked Account (Source/Target for Income/Expense)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    // Accounts for Transfer
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_account_id")
    private Account fromAccount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_account_id")
    private Account toAccount;

    // Multi-tenant Context
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "environment_id", nullable = false)
    private Environment environment;

    /** The recurring bill, subscription or income this transaction is a payment of. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "recurring_item_id")
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.SET_NULL)
    private RecurringItem recurringItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_id", nullable = false)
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
        if (status == null) status = TransactionStatus.POSTED;
        if (merchantRaw == null && merchant != null && !merchant.isBlank()) {
            merchantRaw = merchant.trim().length() > 255 ? merchant.trim().substring(0, 255) : merchant.trim();
        }
    }

    @PreUpdate
    public void preUpdate() {
        updatedAt = Instant.now();
    }
}
