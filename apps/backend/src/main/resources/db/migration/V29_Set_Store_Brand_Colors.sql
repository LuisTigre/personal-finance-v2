-- The activity tiles used to hardcode these pairs. They are the store theme:
-- primary is the tile background, secondary is the text.

UPDATE stores
SET primary_color = '#E30613', secondary_color = '#FFE600'
WHERE external_id = 'biedronka' AND primary_color IS NULL;

UPDATE stores
SET primary_color = '#0050AA', secondary_color = '#FFF000'
WHERE external_id = 'lidl' AND primary_color IS NULL;

UPDATE stores
SET primary_color = '#00861e', secondary_color = '#ffffff'
WHERE external_id = 'zabka' AND primary_color IS NULL;
