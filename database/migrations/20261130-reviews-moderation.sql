-- Roles de moderacion y votos utiles persistentes (Jobly.Reviews/Identity).
SET @sql = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='usuarios' AND column_name='rol')=0,
  "ALTER TABLE usuarios ADD COLUMN rol ENUM('user','moderator','admin') NOT NULL DEFAULT 'user' AFTER hash_contrasena", 'SELECT 1'); PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS votos_utiles_resenas (
  resena_id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (resena_id, usuario_id),
  CONSTRAINT fk_votos_utiles_resena FOREIGN KEY (resena_id) REFERENCES resenas(id) ON DELETE CASCADE,
  INDEX idx_votos_utiles_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cuenta sintética sin credenciales. Configura una contraseña local en .env para habilitar el acceso en desarrollo.
INSERT INTO usuarios (id, correo, nombre, rol)
VALUES ('usr-moderator', 'moderator@jobly.test', 'Cuenta sintética moderadora', 'moderator')
ON DUPLICATE KEY UPDATE rol='moderator';
