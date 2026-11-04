-- Local email/password credentials. Null means the row has no app password yet.
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
