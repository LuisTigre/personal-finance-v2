-- Create pending receipts table for draft receipt workflow
CREATE TABLE IF NOT EXISTS pending_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    environment_id UUID NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
    receipt_job_id VARCHAR(255),
    retailer VARCHAR(255),
    receipt_date TIMESTAMP,
    total_paid NUMERIC(15, 2),
    currency VARCHAR(3) DEFAULT 'PLN',
    image_filename VARCHAR(500),
    ocr_result TEXT,
    status VARCHAR(50) DEFAULT 'DRAFT',
    expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '7 days'),
    created_at TIMESTAMP DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_pending_receipts_env_id ON pending_receipts(environment_id);
CREATE INDEX idx_pending_receipts_status ON pending_receipts(status);
CREATE INDEX idx_pending_receipts_expires_at ON pending_receipts(expires_at);
