-- RESET DATABASE DATA
-- Note: This requires a clean schema (hibernate.ddl-auto=create)

-- Setup a test user that matches a Keycloak sub or a default one
-- In dev/sandbox, we often use a fixed sub if we don't have Keycloak running yet, 
-- but here we assume the user will login. 
-- However, for sample data to be visible, we need to know the User ID or use a placeholder.

-- Insert global categories (as templates or just environment-specific ones)
-- Since we now anchor categories to environments, we'll insert them after creating an environment.

-- 1. Insert a default User (if not already present via JIT)
-- We'll use a fixed UUID for the user to link other entities.
INSERT INTO users (id, email, display_name, keycloak_sub, status, active, created_at)
VALUES ('00000000-0000-0000-0000-000000000001', 'demo@persfinance.com', 'Demo User', 'demo-sub-123', 'ACTIVE', true, current_timestamp)
ON CONFLICT (id) DO NOTHING;

-- 2. Insert a Default Environment (Personal Space)
INSERT INTO environments (id, name, type, owner_id, created_at, updated_at)
VALUES ('11111111-1111-1111-1111-111111111111', 'Main Space', 'PERSONAL', '00000000-0000-0000-0000-000000000001', current_timestamp, current_timestamp)
ON CONFLICT (id) DO NOTHING;

-- 3. Link User to Environment
INSERT INTO environment_members (id, environment_id, user_id, role, created_at)
VALUES (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'ADMIN', current_timestamp)
ON CONFLICT DO NOTHING;

-- 4. Insert Categories for this Environment
-- Food
INSERT INTO categories (id, environment_id, name, emoji, color_class, internal_group, keywords, active)
VALUES ('c1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Food & Dining', '🍔', 'orange', 'EXPENSE', 'restaurant,grocery,food', true);
-- Transport
INSERT INTO categories (id, environment_id, name, emoji, color_class, internal_group, keywords, active)
VALUES ('c2222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Transport', '🚗', 'blue', 'EXPENSE', 'fuel,car,bus,uber', true);
-- Salary (Income)
INSERT INTO categories (id, environment_id, name, emoji, color_class, internal_group, keywords, active)
VALUES ('c3333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'Salary', '💰', 'green', 'INCOME', 'salary,bonus,work', true);

-- 5. Insert Account
INSERT INTO accounts (id, environment_id, name, currency, balance, provider, account_type, category, created_at, updated_at)
VALUES ('a1111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', 'Primary Bank', 'PLN', 1000.00, 'Bank A', 'CHECKING', 'DEPOSITORY', current_timestamp, current_timestamp)
ON CONFLICT (id) DO NOTHING;

-- 6. Insert Sample Transactions
-- Recent income
INSERT INTO transactions (id, environment_id, account_id, created_by_id, type, status, amount, currency, transaction_date, category_id, description, created_at, updated_at, is_itemized)
VALUES (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'INCOME', 'POSTED', 5000.00, 'PLN', current_timestamp, 'c3333333-3333-3333-3333-333333333333', 'Monthly Salary', current_timestamp, current_timestamp, false);

-- Recent expense
INSERT INTO transactions (id, environment_id, account_id, created_by_id, type, status, amount, currency, transaction_date, category_id, description, merchant, created_at, updated_at, is_itemized)
VALUES (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'EXPENSE', 'POSTED', 120.50, 'PLN', current_timestamp, 'c1111111-1111-1111-1111-111111111111', 'Dinner at Italian Place', 'Italiano', current_timestamp, current_timestamp, false);
