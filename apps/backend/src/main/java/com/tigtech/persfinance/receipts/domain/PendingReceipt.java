package com.tigtech.persfinance.receipts.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "pending_receipts")
public class PendingReceipt {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "environment_id", nullable = false)
    private UUID environmentId;

    @Column(name = "receipt_job_id")
    private String receiptJobId;

    @Column(name = "retailer")
    private String retailer;

    @Column(name = "receipt_date")
    private LocalDateTime receiptDate;

    @Column(name = "total_paid")
    private BigDecimal totalPaid;

    @Column(name = "currency", length = 3)
    private String currency = "PLN";

    @Column(name = "image_filename", length = 500)
    private String imageFilename;

    @Column(name = "ocr_result", columnDefinition = "TEXT")
    private String ocrResult;

    @Column(name = "status", length = 50)
    private String status = "QUEUED"; // Initial state for processing

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "taxonomy_json", columnDefinition = "TEXT")
    private String taxonomyJson;

    @Column(name = "expires_at")
    private LocalDateTime expiresAt;

    @Column(name = "processed_at")
    private LocalDateTime processedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @OneToMany(mappedBy = "pendingReceipt", cascade = CascadeType.ALL, orphanRemoval = true)
    private java.util.List<PendingReceiptItem> items = new java.util.ArrayList<>();

    // Constructors
    public PendingReceipt() {}

    public PendingReceipt(UUID environmentId, String imageFilename, String retailer, LocalDateTime receiptDate, BigDecimal totalPaid) {
        this.environmentId = environmentId;
        this.imageFilename = imageFilename;
        this.retailer = retailer;
        this.receiptDate = receiptDate;
        this.totalPaid = totalPaid;
        this.expiresAt = LocalDateTime.now().plusDays(7);
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getEnvironmentId() { return environmentId; }
    public void setEnvironmentId(UUID environmentId) { this.environmentId = environmentId; }

    public String getReceiptJobId() { return receiptJobId; }
    public void setReceiptJobId(String receiptJobId) { this.receiptJobId = receiptJobId; }

    public String getRetailer() { return retailer; }
    public void setRetailer(String retailer) { this.retailer = retailer; }

    public LocalDateTime getReceiptDate() { return receiptDate; }
    public void setReceiptDate(LocalDateTime receiptDate) { this.receiptDate = receiptDate; }

    public BigDecimal getTotalPaid() { return totalPaid; }
    public void setTotalPaid(BigDecimal totalPaid) { this.totalPaid = totalPaid; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public String getImageFilename() { return imageFilename; }
    public void setImageFilename(String imageFilename) { this.imageFilename = imageFilename; }

    public String getOcrResult() { return ocrResult; }
    public void setOcrResult(String ocrResult) { this.ocrResult = ocrResult; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }

    public String getTaxonomyJson() { return taxonomyJson; }
    public void setTaxonomyJson(String taxonomyJson) { this.taxonomyJson = taxonomyJson; }

    public LocalDateTime getExpiresAt() { return expiresAt; }
    public void setExpiresAt(LocalDateTime expiresAt) { this.expiresAt = expiresAt; }

    public LocalDateTime getProcessedAt() { return processedAt; }
    public void setProcessedAt(LocalDateTime processedAt) { this.processedAt = processedAt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public java.util.List<PendingReceiptItem> getItems() { return items; }
    public void setItems(java.util.List<PendingReceiptItem> items) { this.items = items; }

    public void addItem(PendingReceiptItem item) {
        items.add(item);
        item.setPendingReceipt(this);
    }
}
