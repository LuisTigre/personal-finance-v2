-- Enhance pending_receipts table
ALTER TABLE pending_receipts ADD COLUMN error_message TEXT;
ALTER TABLE pending_receipts ADD COLUMN taxonomy_json TEXT;
ALTER TABLE pending_receipts ADD COLUMN processed_at TIMESTAMP;

-- Create pending_receipt_items table
CREATE TABLE IF NOT EXISTS pending_receipt_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pending_receipt_id UUID NOT NULL REFERENCES pending_receipts(id) ON DELETE CASCADE,
    product_pl TEXT,
    product_en TEXT,
    quantity NUMERIC(15, 3),
    unit_price NUMERIC(15, 2),
    total NUMERIC(15, 2),
    discount NUMERIC(15, 2),
    final_total NUMERIC(15, 2),
    category_name TEXT,
    subcategory_name TEXT,
    category_confidence INTEGER,
    category_reason TEXT,
    category_alt TEXT,
    subcategory_alt TEXT,
    category_emoji TEXT,
    category_color TEXT,
    category_alt_emoji TEXT,
    category_alt_color TEXT,
    subcategory_emoji TEXT,
    subcategory_alt_emoji TEXT,
    created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_pending_receipt_items_receipt_id ON pending_receipt_items(pending_receipt_id);
