-- The eight banks the account form used to hardcode, plus Revolut.
-- V26 already links accounts to banks, so this is V27.
-- country is CHAR(2) and required. Revolut Bank UAB is licensed in Lithuania,
-- so the code is LT (not the three-letter LTU) and the currency is EUR.
-- Logo and colours stay null. SWIFT is left null rather than guessed.

INSERT INTO banks (external_id, full_name, acronym, country, default_currency)
VALUES
    ('santander', 'Santander Bank Polska', 'Santander', 'PL', 'PLN'),
    ('alior', 'Alior Bank', 'Alior', 'PL', 'PLN'),
    ('bnp', 'BNP Paribas', 'BNP', 'PL', 'PLN'),
    ('credit-agri', 'Crédit Agricole', 'CA', 'PL', 'PLN'),
    ('citi', 'Citi Handlowy', 'Citi', 'PL', 'PLN'),
    ('nest', 'Nest Bank', 'Nest', 'PL', 'PLN'),
    ('velobank', 'VeloBank', 'Velo', 'PL', 'PLN'),
    ('revolut', 'Revolut', 'REV', 'LT', 'EUR');
