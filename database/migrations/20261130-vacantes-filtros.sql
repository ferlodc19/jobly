
-- ============================================================
-- MIGRACION: MEJORAS DE UBICACION Y FILTROS SALARIALES
-- Proyecto: Jobly
-- Requiere: database/init/01-jobly.sql
-- Ejecutar despues de 20261130-vacantes-modalidad.sql
-- ============================================================

USE jobly_db;

-- 1. Agregar ubicacion estructurada
ALTER TABLE vacantes
    ADD COLUMN ciudad VARCHAR(100) DEFAULT NULL,
    ADD COLUMN estado_region VARCHAR(100) DEFAULT NULL,
    ADD COLUMN pais VARCHAR(100) DEFAULT 'México';

-- 2. Agregar informacion salarial
ALTER TABLE vacantes
    ADD COLUMN moneda CHAR(3) DEFAULT 'MXN',
    ADD COLUMN periodo_sueldo ENUM('mensual', 'anual', 'por_hora')
    DEFAULT NULL;

-- 3. Estandarizar moneda de vacantes existentes
UPDATE vacantes
SET moneda = 'MXN'
WHERE moneda IS NULL;

-- 4. Asignar periodo mensual a vacantes con salario
UPDATE vacantes
SET periodo_sueldo = 'mensual'
WHERE sueldo_min IS NOT NULL
   OR sueldo_max IS NOT NULL;

-- 5. Estructurar ubicaciones conocidas

UPDATE vacantes
SET ciudad = 'Ciudad de México',
    estado_region = 'Ciudad de México',
    pais = 'México'
WHERE id = 'vac-02';

UPDATE vacantes
SET ciudad = 'Monterrey',
    estado_region = 'Nuevo León',
    pais = 'México'
WHERE id = 'vac-04';

UPDATE vacantes
SET ciudad = 'Guadalajara',
    estado_region = 'Jalisco',
    pais = 'México'
WHERE id = 'vac-06';

-- 6. Estandarizar ubicaciones de registros de prueba

UPDATE vacantes
SET ubicacion = 'Ciudad de México, México'
WHERE id = 'vac-02';

UPDATE vacantes
SET ubicacion = 'Monterrey, Nuevo León, México'
WHERE id = 'vac-04';

UPDATE vacantes
SET ubicacion = 'Guadalajara, Jalisco, México'
WHERE id = 'vac-06';

-- 7. Validar rango salarial
ALTER TABLE vacantes
    ADD CONSTRAINT chk_vacantes_rango_salarial
    CHECK (
        sueldo_min IS NULL
        OR sueldo_max IS NULL
        OR sueldo_max >= sueldo_min
    );

-- 8. Indice para busquedas por salario minimo
CREATE INDEX idx_vacantes_estado_sueldo_min
ON vacantes (estado, sueldo_min);
