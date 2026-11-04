-- Local email/password credentials. Null means the row has no app password yet
-- (for example a user created earlier through Supabase Auth).
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
