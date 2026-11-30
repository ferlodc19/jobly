-- Ejecutar una sola vez en bases existentes para habilitar restablecimientos de contrasena.
USE jobly_db;

CREATE TABLE tokens_recuperacion_contrasena (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_en DATETIME NOT NULL,
  usado_en DATETIME NULL,
  CONSTRAINT fk_tokens_recuperacion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_tokens_recuperacion_usuario_estado (usuario_id, usado_en, expira_en),
  INDEX idx_tokens_recuperacion_expira (expira_en)
) ENGINE=InnoDB;
