-- Crea o actualiza postulaciones para recibir candidaturas internas de Jobly.
-- Compatible con 20261130-candidato.sql, que pudo crear esta tabla sin
-- telefono_contacto ni cv_url.

CREATE TABLE IF NOT EXISTS postulaciones (
  id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  vacante_id VARCHAR(36) NOT NULL,
  telefono_contacto VARCHAR(25) NULL,
  carta_presentacion TEXT NULL,
  cv_url VARCHAR(500) NULL,
  estado ENUM(
    'enviada','en_revision','preseleccionada',
    'entrevista','oferta','contratada','rechazada','cancelada'
  ) NOT NULL DEFAULT 'enviada',
  postulada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_postulacion_usuario_vacante (usuario_id, vacante_id),
  KEY idx_postulaciones_usuario_fecha (usuario_id, postulada_en),
  KEY idx_postulaciones_vacante (vacante_id),
  KEY idx_postulaciones_estado (estado),
  CONSTRAINT fk_postulaciones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_postulaciones_vacante FOREIGN KEY (vacante_id) REFERENCES vacantes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @add_telefono_contacto = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'postulaciones' AND column_name = 'telefono_contacto') = 0,
  'ALTER TABLE postulaciones ADD COLUMN telefono_contacto VARCHAR(25) NULL AFTER vacante_id',
  'SELECT 1'
);
PREPARE add_telefono_contacto_stmt FROM @add_telefono_contacto;
EXECUTE add_telefono_contacto_stmt;
DEALLOCATE PREPARE add_telefono_contacto_stmt;

SET @add_cv_url = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'postulaciones' AND column_name = 'cv_url') = 0,
  'ALTER TABLE postulaciones ADD COLUMN cv_url VARCHAR(500) NULL AFTER carta_presentacion',
  'SELECT 1'
);
PREPARE add_cv_url_stmt FROM @add_cv_url;
EXECUTE add_cv_url_stmt;
DEALLOCATE PREPARE add_cv_url_stmt;
