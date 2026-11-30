-- Ejecutar una sola vez en bases existentes para habilitar sesiones revocables.
USE jobly_db;

ALTER TABLE usuarios
  ADD COLUMN aviso_privacidad_version VARCHAR(32) NULL AFTER hash_contrasena,
  ADD COLUMN terminos_version VARCHAR(32) NULL AFTER aviso_privacidad_version,
  ADD COLUMN consentimiento_legal_en DATETIME NULL AFTER terminos_version;

CREATE TABLE sesiones_usuario (
  token_hash BINARY(32) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  creada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_en TIMESTAMP NOT NULL,
  CONSTRAINT fk_sesiones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_sesiones_usuario_expira (usuario_id, expira_en),
  INDEX idx_sesiones_expira (expira_en)
) ENGINE=InnoDB;
