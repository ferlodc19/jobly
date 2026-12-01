CREATE TABLE IF NOT EXISTS alertas_empleo (
  id VARCHAR(36) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  consulta VARCHAR(180) NULL,
  ubicacion VARCHAR(120) NULL,
  modalidad ENUM('presencial', 'hibrido', 'remoto') NULL,
  frecuencia ENUM('instant', 'daily', 'weekly') NOT NULL DEFAULT 'instant',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_alertas_usuario_activa (usuario_id, activa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notificaciones (
  id VARCHAR(36) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  tipo VARCHAR(40) NOT NULL,
  titulo VARCHAR(180) NOT NULL,
  mensaje VARCHAR(500) NOT NULL,
  enlace VARCHAR(500) NULL,
  leida BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notificaciones_usuario_fecha (usuario_id, creado_en),
  INDEX idx_notificaciones_usuario_leida (usuario_id, leida)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
