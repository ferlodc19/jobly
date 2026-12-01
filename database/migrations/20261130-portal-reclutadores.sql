-- Amplía CV, postulaciones y empresas para el flujo de reclutadores.
-- Ejecutable varias veces sobre jobly_db después de las migraciones base.

CREATE TABLE IF NOT EXISTS curriculos (
  usuario_id VARCHAR(36) NOT NULL,
  titular VARCHAR(160) NOT NULL,
  resumen TEXT NULL,
  ubicacion VARCHAR(120) NULL,
  telefono VARCHAR(32) NULL,
  habilidades JSON NOT NULL,
  experiencia JSON NOT NULL,
  educacion JSON NOT NULL,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id),
  CONSTRAINT fk_curriculos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='curriculos' AND column_name='ubicacion')=0,
  'ALTER TABLE curriculos ADD COLUMN ubicacion VARCHAR(120) NULL AFTER resumen', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE curriculos MODIFY COLUMN titular VARCHAR(160) NOT NULL, MODIFY COLUMN resumen TEXT NULL, MODIFY COLUMN telefono VARCHAR(32) NULL;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='postulaciones' AND column_name='correo_contacto')=0,
  "ALTER TABLE postulaciones ADD COLUMN correo_contacto VARCHAR(255) NOT NULL DEFAULT '' AFTER vacante_id", 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE postulaciones MODIFY COLUMN correo_contacto VARCHAR(255) NOT NULL DEFAULT '';
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='postulaciones' AND column_name='telefono_contacto')=0,
  'ALTER TABLE postulaciones ADD COLUMN telefono_contacto VARCHAR(32) NULL AFTER correo_contacto', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='postulaciones' AND column_name='carta_presentacion')=0,
  'ALTER TABLE postulaciones ADD COLUMN carta_presentacion TEXT NULL AFTER telefono_contacto', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='postulaciones' AND column_name='cv_snapshot')=0,
  'ALTER TABLE postulaciones ADD COLUMN cv_snapshot JSON NULL AFTER carta_presentacion', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
ALTER TABLE postulaciones MODIFY COLUMN telefono_contacto VARCHAR(32) NULL;

SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='empresas' AND column_name='reclutador_usuario_id')=0,
  'ALTER TABLE empresas ADD COLUMN reclutador_usuario_id VARCHAR(36) NULL AFTER nombre', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='empresas' AND index_name='uq_empresas_reclutador')=0,
  'ALTER TABLE empresas ADD UNIQUE KEY uq_empresas_reclutador (reclutador_usuario_id)', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='empresas' AND column_name='descripcion')=0,
  'ALTER TABLE empresas ADD COLUMN descripcion TEXT NULL AFTER sitio_web', 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE vacantes MODIFY COLUMN estado ENUM('abierta','pausada','cerrada') NOT NULL DEFAULT 'abierta';
