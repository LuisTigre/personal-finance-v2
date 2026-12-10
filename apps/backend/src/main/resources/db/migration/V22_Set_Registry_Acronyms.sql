-- acronym already exists on banks (V19) and stores (V20): nullable VARCHAR(32).
-- This keeps databases that already ran V21 aligned with the short forms.

ALTER TABLE banks ADD COLUMN IF NOT EXISTS acronym VARCHAR(32);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS acronym VARCHAR(32);

UPDATE banks SET acronym = 'BCP' WHERE external_id = 'millennium-bcp';
UPDATE banks SET acronym = 'BM' WHERE external_id = 'millennium';
UPDATE banks SET acronym = 'PKO' WHERE external_id = 'pko-bp';
UPDATE banks SET acronym = 'Pekao' WHERE external_id = 'pekao';
UPDATE banks SET acronym = 'mBank' WHERE external_id = 'mbank';
UPDATE banks SET acronym = 'ING' WHERE external_id = 'ing';

UPDATE stores SET acronym = 'BIE' WHERE external_id = 'biedronka';
UPDATE stores SET acronym = 'LIDL' WHERE external_id = 'lidl';
UPDATE stores SET acronym = 'ZAB' WHERE external_id = 'zabka';
