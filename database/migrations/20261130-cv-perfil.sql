-- Fase 1 de CV en perfil y snapshot de CV en postulaciones.
-- Ejecutar después de las migraciones base de usuarios y vacantes.

CREATE TABLE IF NOT EXISTS curriculos (
  usuario_id VARCHAR(36) NOT NULL,
  titular VARCHAR(120) NOT NULL,
  resumen TEXT NOT NULL,
  telefono VARCHAR(25) NULL,
  habilidades JSON NOT NULL,
  experiencia JSON NOT NULL,
  educacion JSON NOT NULL,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id),
  CONSTRAINT fk_curriculos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @add_correo_contacto = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'postulaciones' AND column_name = 'correo_contacto') = 0,
  'ALTER TABLE postulaciones ADD COLUMN correo_contacto VARCHAR(255) NULL AFTER vacante_id',
  'SELECT 1'
);
PREPARE add_correo_contacto_stmt FROM @add_correo_contacto;
EXECUTE add_correo_contacto_stmt;
DEALLOCATE PREPARE add_correo_contacto_stmt;

UPDATE postulaciones p
INNER JOIN usuarios u ON u.id = p.usuario_id
SET p.correo_contacto = u.correo
WHERE p.correo_contacto IS NULL;

ALTER TABLE postulaciones MODIFY COLUMN correo_contacto VARCHAR(255) NOT NULL;

SET @add_cv_snapshot = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'postulaciones' AND column_name = 'cv_snapshot') = 0,
  'ALTER TABLE postulaciones ADD COLUMN cv_snapshot JSON NULL AFTER carta_presentacion',
  'SELECT 1'
);
PREPARE add_cv_snapshot_stmt FROM @add_cv_snapshot;
EXECUTE add_cv_snapshot_stmt;
DEALLOCATE PREPARE add_cv_snapshot_stmt;

ALTER TABLE postulaciones MODIFY COLUMN telefono_contacto VARCHAR(25) NULL;
