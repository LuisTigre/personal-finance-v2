package com.tigtech.persfinance.ledger.api;
import com.tigtech.persfinance.ledger.domain.TransactionType;
import com.tigtech.persfinance.ledger.domain.TransactionStatus;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Data
@Builder
public class TransactionResponse {
    private UUID id;
    private UUID parentId;
    private TransactionType type;
    private TransactionStatus status;
    private BigDecimal amount;
    private String currency;
    private Instant transactionDate;
    /** When the transaction was saved. The purchase date stays on transactionDate. */
    private Instant createdAt;
    private UUID categoryId;
    private String categoryName;
    private String categoryEmoji;
    private String description;
    private String merchant;
    /** Store badge when one is set. Empty means the client shows the first letter of the merchant. */
    private String merchantAcronym;
    /** Store theme: tile background. */
    private String merchantPrimaryColor;
    /** Store theme: tile text. */
    private String merchantSecondaryColor;
    /** Store logo image link. Empty means the tile shows the acronym or first letter. */
    private String merchantLogoUrl;
    /** Merchant as the bank or receipt first gave it. Null for transactions created before it was kept. */
    private String merchantRaw;
    /** Store in the shared catalogue this transaction is linked to, if any. */
    private UUID storeId;
    /** True when an admin verified the store: its badge, colours and logo are locked. */
    private boolean merchantVerified;
    private String receiptObjectKey;
    private UUID clientRef;
    @com.fasterxml.jackson.annotation.JsonProperty("isReviewed")
    private boolean isReviewed;
    private Set<String> tagIds;
    private boolean isItemized;
    private int itemCount;
    
    private UUID accountId;
    private String accountName;
    private String accountProvider;
    
    private UUID fromAccountId;
    private String fromAccountName;
    private String fromAccountProvider;
    
    private UUID toAccountId;
    private String toAccountName;
    private String toAccountProvider;

    private String authorName;
    private String updatedByName;

    /** The recurring item this transaction is a payment of. */
    private UUID recurringItemId;

    /** Set only when the list was searched (q): ids of the line items whose text matched. */
    private List<UUID> matchedItemIds;
    /** Set only when the list was searched (q): true when the transaction's own text matched. */
    private Boolean matchedOnParent;
}
