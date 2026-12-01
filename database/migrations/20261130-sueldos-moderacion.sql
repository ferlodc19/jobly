-- Los reportes semilla existentes permanecen aprobados; los nuevos esperan moderacion.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='sueldos' AND column_name='moderation_status')=0,
  "ALTER TABLE sueldos ADD COLUMN moderation_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved' AFTER fecha_reporte", 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='sueldos' AND index_name='idx_sueldos_moderation')=0,
  'CREATE INDEX idx_sueldos_moderation ON sueldos (moderation_status, fecha_reporte)', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
