package com.tigtech.persfinance.receipts.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "pending_receipt_items")
public class PendingReceiptItem {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "pending_receipt_id", nullable = false)
    private PendingReceipt pendingReceipt;

    @Column(name = "product_pl")
    private String productPl;

    @Column(name = "product_en")
    private String productEn;

    @Column(name = "quantity")
    private BigDecimal quantity;

    @Column(name = "unit_price")
    private BigDecimal unitPrice;

    @Column(name = "total")
    private BigDecimal total;

    @Column(name = "discount")
    private BigDecimal discount;

    @Column(name = "final_total")
    private BigDecimal finalTotal;

    @Column(name = "category_name")
    private String categoryName;

    @Column(name = "subcategory_name")
    private String subcategoryName;

    @Column(name = "category_confidence")
    private Integer categoryConfidence;

    @Column(name = "category_reason", columnDefinition = "TEXT")
    private String categoryReason;

    @Column(name = "category_alt")
    private String categoryAlt;

    @Column(name = "subcategory_alt")
    private String subcategoryAlt;

    @Column(name = "category_emoji")
    private String categoryEmoji;

    @Column(name = "category_color")
    private String categoryColor;

    @Column(name = "category_alt_emoji")
    private String categoryAltEmoji;

    @Column(name = "category_alt_color")
    private String categoryAltColor;

    @Column(name = "subcategory_emoji")
    private String subcategoryEmoji;

    @Column(name = "subcategory_alt_emoji")
    private String subcategoryAltEmoji;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // Constructors
    public PendingReceiptItem() {}

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public PendingReceipt getPendingReceipt() { return pendingReceipt; }
    public void setPendingReceipt(PendingReceipt pendingReceipt) { this.pendingReceipt = pendingReceipt; }

    public String getProductPl() { return productPl; }
    public void setProductPl(String productPl) { this.productPl = productPl; }

    public String getProductEn() { return productEn; }
    public void setProductEn(String productEn) { this.productEn = productEn; }

    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal quantity) { this.quantity = quantity; }

    public BigDecimal getUnitPrice() { return unitPrice; }
    public void setUnitPrice(BigDecimal unitPrice) { this.unitPrice = unitPrice; }

    public BigDecimal getTotal() { return total; }
    public void setTotal(BigDecimal total) { this.total = total; }

    public BigDecimal getDiscount() { return discount; }
    public void setDiscount(BigDecimal discount) { this.discount = discount; }

    public BigDecimal getFinalTotal() { return finalTotal; }
    public void setFinalTotal(BigDecimal finalTotal) { this.finalTotal = finalTotal; }

    public String getCategoryName() { return categoryName; }
    public void setCategoryName(String categoryName) { this.categoryName = categoryName; }

    public String getSubcategoryName() { return subcategoryName; }
    public void setSubcategoryName(String subcategoryName) { this.subcategoryName = subcategoryName; }

    public Integer getCategoryConfidence() { return categoryConfidence; }
    public void setCategoryConfidence(Integer categoryConfidence) { this.categoryConfidence = categoryConfidence; }

    public String getCategoryReason() { return categoryReason; }
    public void setCategoryReason(String categoryReason) { this.categoryReason = categoryReason; }

    public String getCategoryAlt() { return categoryAlt; }
    public void setCategoryAlt(String categoryAlt) { this.categoryAlt = categoryAlt; }

    public String getSubcategoryAlt() { return subcategoryAlt; }
    public void setSubcategoryAlt(String subcategoryAlt) { this.subcategoryAlt = subcategoryAlt; }

    public String getCategoryEmoji() { return categoryEmoji; }
    public void setCategoryEmoji(String categoryEmoji) { this.categoryEmoji = categoryEmoji; }

    public String getCategoryColor() { return categoryColor; }
    public void setCategoryColor(String categoryColor) { this.categoryColor = categoryColor; }

    public String getCategoryAltEmoji() { return categoryAltEmoji; }
    public void setCategoryAltEmoji(String categoryAltEmoji) { this.categoryAltEmoji = categoryAltEmoji; }

    public String getCategoryAltColor() { return categoryAltColor; }
    public void setCategoryAltColor(String categoryAltColor) { this.categoryAltColor = categoryAltColor; }

    public String getSubcategoryEmoji() { return subcategoryEmoji; }
    public void setSubcategoryEmoji(String subcategoryEmoji) { this.subcategoryEmoji = subcategoryEmoji; }

    public String getSubcategoryAltEmoji() { return subcategoryAltEmoji; }
    public void setSubcategoryAltEmoji(String subcategoryAltEmoji) { this.subcategoryAltEmoji = subcategoryAltEmoji; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
