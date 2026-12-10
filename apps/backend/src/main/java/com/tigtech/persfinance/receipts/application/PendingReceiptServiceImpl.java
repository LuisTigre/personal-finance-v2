package com.tigtech.persfinance.receipts.application;
import com.tigtech.persfinance.receipts.infrastructure.PendingReceiptRepository;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.tigtech.persfinance.ledger.domain.Category;
import com.tigtech.persfinance.receipts.domain.PendingReceipt;
import com.tigtech.persfinance.receipts.domain.PendingReceiptItem;
import com.tigtech.persfinance.ledger.infrastructure.CategoryRepository;
import com.tigtech.persfinance.receipts.infrastructure.OllamaService;
import com.tigtech.persfinance.receipts.infrastructure.ReceiptObjectStorage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class PendingReceiptServiceImpl implements PendingReceiptService {

    private final PendingReceiptRepository repository;
    private final CategoryRepository categoryRepository;
    private final OllamaService ollamaService;
    private final ReceiptObjectStorage receiptObjectStorage;
    private final ObjectMapper objectMapper;

    @Override
    public PendingReceipt createDraft(UUID environmentId, String imageFilename, String retailer) {
        PendingReceipt draft = new PendingReceipt(environmentId, imageFilename, retailer, null, null);
        draft.setStatus("DRAFT");
        draft.setExpiresAt(LocalDateTime.now().plusDays(7));
        return repository.save(draft);
    }

    @Override
    @Transactional
    public PendingReceipt submitReceipt(UUID environmentId, String imageFilename, String taxonomyJson) {
        PendingReceipt receipt = new PendingReceipt();
        receipt.setEnvironmentId(environmentId);
        receipt.setImageFilename(imageFilename);
        receipt.setTaxonomyJson(taxonomyJson);
        receipt.setStatus("QUEUED");
        receipt.setExpiresAt(LocalDateTime.now().plusDays(7));
        
        receipt = repository.save(receipt);
        
        // Trigger async processing
        processReceiptAsync(receipt.getId());
        
        return receipt;
    }

    @Async
    @Transactional
    public void processReceiptAsync(UUID receiptId) {
        log.info("Starting async processing for receipt: {}", receiptId);
        PendingReceipt receipt = repository.findById(receiptId).orElse(null);
        if (receipt == null) return;

        try {
            receipt.setStatus("PROCESSING");
            repository.save(receipt);

            java.nio.file.Path imagePath = receiptObjectStorage.materialize(receipt.getImageFilename());
            Map<String, Object> data;
            try {
                data = ollamaService.extractReceiptData(imagePath);
            } finally {
                receiptObjectStorage.release(imagePath);
            }

            if (data == null) {
                throw new RuntimeException("Ollama failed to extract data");
            }

            // Update receipt header
            receipt.setRetailer((String) data.get("retailer"));
            if (data.containsKey("date")) {
                receipt.setReceiptDate(LocalDateTime.parse((String) data.get("date")));
            }
            if (data.containsKey("total_paid")) {
                receipt.setTotalPaid(new BigDecimal(data.get("total_paid").toString()));
            }
            receipt.setOcrResult(objectMapper.writeValueAsString(data));

            // Categorize items
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> itemsRaw = (List<Map<String, Object>>) data.get("items");
            String taxonomy = receipt.getTaxonomyJson();
            if (taxonomy == null || taxonomy.isEmpty()) {
                taxonomy = buildTaxonomyString(receipt.getEnvironmentId());
            }

            List<Map<String, Object>> categorizedItems = ollamaService.categorizeItems(itemsRaw, taxonomy);

            // Save items
            for (Map<String, Object> itemMap : categorizedItems) {
                PendingReceiptItem item = new PendingReceiptItem();
                item.setPendingReceipt(receipt);
                item.setProductPl((String) itemMap.get("product_pl"));
                item.setProductEn((String) itemMap.get("product_en"));
                item.setQuantity(new BigDecimal(itemMap.getOrDefault("quantity", 1).toString()));
                item.setUnitPrice(new BigDecimal(itemMap.getOrDefault("unit_price", 0).toString()));
                item.setTotal(new BigDecimal(itemMap.getOrDefault("total", 0).toString()));
                item.setDiscount(new BigDecimal(itemMap.getOrDefault("discount", 0).toString()));
                item.setFinalTotal(new BigDecimal(itemMap.getOrDefault("final_total", 0).toString()));
                
                item.setCategoryName((String) itemMap.get("category"));
                item.setSubcategoryName((String) itemMap.get("subcategory"));
                if (itemMap.containsKey("category_confidence")) {
                    item.setCategoryConfidence((Integer) itemMap.get("category_confidence"));
                }
                item.setCategoryReason((String) itemMap.get("category_reason"));
                item.setCategoryAlt((String) itemMap.get("category_alt"));
                item.setSubcategoryAlt((String) itemMap.get("subcategory_alt"));
                item.setCategoryEmoji((String) itemMap.get("category_emoji"));
                item.setCategoryColor((String) itemMap.get("category_color"));
                item.setCategoryAltEmoji((String) itemMap.get("category_alt_emoji"));
                item.setCategoryAltColor((String) itemMap.get("category_alt_color"));
                item.setSubcategoryEmoji((String) itemMap.get("subcategory_emoji"));
                item.setSubcategoryAltEmoji((String) itemMap.get("subcategory_alt_emoji"));

                receipt.addItem(item);
            }

            receipt.setStatus("DRAFT");
            receipt.setProcessedAt(LocalDateTime.now());
            repository.save(receipt);
            log.info("Successfully processed receipt: {}", receiptId);

        } catch (Exception e) {
            log.error("Failed to process receipt: {}", receiptId, e);
            receipt.setStatus("FAILED");
            receipt.setErrorMessage(e.getMessage());
            repository.save(receipt);
        }
    }

    private String buildTaxonomyString(UUID environmentId) {
        List<Category> categories = categoryRepository.findAllByEnvironmentId(environmentId);
        return categories.stream()
                .filter(c -> c.getParentCategory() == null)
                .map(c -> {
                    String subcats = categories.stream()
                            .filter(sc -> sc.getParentCategory() != null && sc.getParentCategory().getId().equals(c.getId()))
                            .map(Category::getName)
                            .collect(Collectors.joining(", "));
                    return "- " + c.getName() + ": " + subcats;
                })
                .collect(Collectors.joining("\n"));
    }

    @Override
    public PendingReceipt updateDraft(UUID id, String retailer, String ocrResult) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setRetailer(retailer);
        draft.setOcrResult(ocrResult);
        draft.setUpdatedAt(LocalDateTime.now());
        return repository.save(draft);
    }

    @Override
    public List<PendingReceipt> listDraftsByEnvironment(UUID environmentId) {
        return repository.findDraftsByEnvironment(environmentId);
    }

    @Override
    public List<PendingReceipt> listAllByEnvironment(UUID environmentId) {
        return repository.findByEnvironment(environmentId);
    }

    @Override
    public PendingReceipt getDraft(UUID id) {
        return repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
    }

    @Override
    public void approveDraft(UUID id) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setStatus("APPROVED");
        draft.setUpdatedAt(LocalDateTime.now());
        repository.save(draft);
    }

    @Override
    public void rejectDraft(UUID id) {
        PendingReceipt draft = repository.findById(id).orElseThrow(() -> new RuntimeException("Draft not found"));
        draft.setStatus("REJECTED");
        draft.setUpdatedAt(LocalDateTime.now());
        repository.save(draft);
    }

    @Override
    public void purgeExpiredDrafts() {
        List<PendingReceipt> expired = repository.findExpired(LocalDateTime.now());
        if (!expired.isEmpty()) {
            repository.deleteAll(expired);
        }
    }
}
