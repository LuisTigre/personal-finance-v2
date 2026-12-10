-- Fills bank colors and catalog-item acronyms when an earlier V20/V21
-- already ran without them. Fresh installs get the same values from V21.

ALTER TABLE catalog_items ADD COLUMN IF NOT EXISTS acronym VARCHAR(32);

UPDATE catalog_items SET acronym = 'MLE' WHERE brand = 'Mlekovita' AND package_size = '1 L';
UPDATE catalog_items SET acronym = 'PIL' WHERE brand = 'Pilos' AND package_size = '1 L';
UPDATE catalog_items SET acronym = 'CIS' WHERE brand = 'Cisowianka' AND package_size = '1.5 L';

UPDATE banks SET primary_color = '#cd0067', secondary_color = '#ffffff' WHERE external_id = 'millennium-bcp';
UPDATE banks SET primary_color = '#bd004f', secondary_color = '#ffffff' WHERE external_id = 'millennium';
UPDATE banks SET primary_color = '#054c8e', secondary_color = '#ffffff' WHERE external_id = 'pko-bp';
UPDATE banks SET primary_color = '#d71920', secondary_color = '#000000' WHERE external_id = 'pekao';
UPDATE banks SET primary_color = '#ae0000', secondary_color = '#efcf5f' WHERE external_id = 'mbank';
UPDATE banks SET primary_color = '#ff6200', secondary_color = '#000066' WHERE external_id = 'ing';
