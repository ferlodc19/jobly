-- Las experiencias semilla siguen aprobadas; los envíos nuevos esperan revisión.
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='entrevistas' AND column_name='moderation_status')=0,
  "ALTER TABLE entrevistas ADD COLUMN moderation_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'approved' AFTER preguntas", 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='entrevistas' AND index_name='idx_entrevistas_moderation')=0,
  'CREATE INDEX idx_entrevistas_moderation ON entrevistas (moderation_status, empresa_id)', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
