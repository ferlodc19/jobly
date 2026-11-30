-- Ejecutar una sola vez en bases existentes que aun no tienen esta columna.
-- Las cuentas semilla y los perfiles de muestra no reciben credenciales.
USE jobly_db;

ALTER TABLE usuarios
  ADD COLUMN hash_contrasena VARCHAR(512)
    CHARACTER SET ascii COLLATE ascii_bin NULL AFTER nombre;
