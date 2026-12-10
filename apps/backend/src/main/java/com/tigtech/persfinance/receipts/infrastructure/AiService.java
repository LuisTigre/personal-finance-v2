package com.tigtech.persfinance.receipts.infrastructure;
import com.tigtech.persfinance.identity.domain.User;

import java.nio.file.Path;
import java.util.List;
import java.util.Map;

/**
 * Generic interface for AI-powered receipt processing.
 */
public interface AiService {
    /**
     * Extracts receipt data from an image file.
     * @param imagePath Path to the receipt image.
     * @return A map containing the extracted data (retailer, date, total_paid, items).
     */
    Map<String, Object> extractReceiptData(Path imagePath);

    /**
     * Categorizes a list of items based on a provided taxonomy or the canonical one.
     * @param items List of extracted items.
     * @param taxonomy User-provided taxonomy.
     * @return List of items with categorization metadata.
     */
    List<Map<String, Object>> categorizeItems(List<Map<String, Object>> items, String taxonomy);
}
