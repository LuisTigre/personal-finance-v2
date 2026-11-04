-- ============================================================================
-- Migration: Add Parent Category Hierarchy Support
-- ============================================================================
-- Adds parent_category_id column and relationships to support subcategories
-- in the categories table. Safe to execute—uses IF NOT EXISTS conditions.
-- ============================================================================

-- Step 1: Add parent_category_id column to categories table
ALTER TABLE categories 
ADD COLUMN IF NOT EXISTS parent_category_id UUID;

-- Step 2: Add foreign key constraint for parent-child relationship
-- ON DELETE CASCADE ensures subcategories are deleted when parent is deleted
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_categories_parent_category_id'
    ) THEN
        ALTER TABLE categories
            ADD CONSTRAINT fk_categories_parent_category_id
            FOREIGN KEY (parent_category_id)
            REFERENCES categories(id)
            ON DELETE CASCADE;
    END IF;
END $$;

-- Step 3: Create index for efficient parent_category_id queries
CREATE INDEX IF NOT EXISTS idx_categories_parent_category_id 
ON categories(parent_category_id);

ALTER TABLE categories
ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE categories
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMP WITH TIME ZONE;


-- ============================================================================
-- Verification Query (run this to confirm the migration succeeded)
-- ============================================================================
-- SELECT column_name, data_type, is_nullable
-- FROM information_schema.columns 
-- WHERE table_name = 'categories'
-- ORDER BY ordinal_position;
--
-- Should output:
-- environment_id  | uuid      | NO
-- id              | uuid      | NO
-- color_class     | character | YES
-- emoji           | character | YES
-- internal_group  | character | YES
-- name            | character | NO
-- type            | character | YES
-- parent_category_id | uuid   | YES  <- NEW COLUMN
-- ============================================================================
