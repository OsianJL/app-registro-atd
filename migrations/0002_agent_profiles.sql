-- Existing profiles were recorded as either active or inactive. Preserve that state
-- and represent pending profiles separately as unapproved and inactive.
ALTER TABLE agents ADD COLUMN approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0, 1));
ALTER TABLE agents ADD COLUMN office_id TEXT;
UPDATE agents SET approved = 1;

-- Leave names outside the original catalog intact until an administrator corrects them.
WITH office_catalog(id, name) AS (
    VALUES
        ('sce-arenales', 'Arenales'),
        ('sce-arucas', 'Arucas'),
        ('sce-ciudad-alta', 'Ciudad Alta'),
        ('sce-galdar', 'Gáldar'),
        ('sce-ingenio', 'Ingenio'),
        ('sce-maspalomas', 'Maspalomas'),
        ('sce-primero-de-mayo', 'Primero de Mayo'),
        ('sce-puerto', 'Puerto'),
        ('sce-telde', 'Telde'),
        ('sce-vecindario', 'Vecindario'),
        ('sce-puerto-del-rosario', 'Puerto del Rosario'),
        ('sce-gran-tarajal', 'Gran Tarajal'),
        ('sce-arrecife', 'Arrecife'),
        ('sce-tegueste', 'Tegueste'),
        ('sce-tome-cano', 'Tomé Cano'),
        ('sce-tacoronte', 'Tacoronte'),
        ('sce-puerto-de-la-cruz', 'Puerto de la Cruz'),
        ('sce-los-cristianos', 'Los Cristianos'),
        ('sce-la-orotava', 'La Orotava'),
        ('sce-la-laguna', 'La Laguna'),
        ('sce-islas-canarias', 'Islas Canarias'),
        ('sce-icod-de-los-vinos', 'Icod de los Vinos'),
        ('sce-guimar', 'Güímar'),
        ('sce-guia-de-isora', 'Guía de Isora'),
        ('sce-granadilla-de-abona', 'Granadilla de Abona'),
        ('sce-barranco-grande', 'Barranco Grande'),
        ('sce-santa-cruz-de-la-palma', 'Santa Cruz de La Palma'),
        ('sce-los-llanos', 'Los Llanos'),
        ('sce-san-sebastian-de-la-gomera', 'San Sebastián de La Gomera'),
        ('sce-valverde', 'Valverde')
)
UPDATE agents
SET office_id = (SELECT id FROM office_catalog WHERE name = agents.employment_office);
