-- Countries the app serves, kept by platform admins: name and currency, so stores and banks
-- pick a country from a list and a new bank takes the country's currency.
CREATE TABLE IF NOT EXISTS countries (
    code VARCHAR(2) PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    currency VARCHAR(3),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
