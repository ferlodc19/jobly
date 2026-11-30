-- Ejecutar una sola vez en bases existentes creadas con database/init/01-jobly.sql.
-- Conserva la modalidad remota actual; los datos anteriores no permiten distinguir
-- entre presencial e hibrido, por lo que el resto se asigna a presencial.
USE jobly_db;

ALTER TABLE vacantes
  ADD COLUMN modalidad ENUM('presencial', 'hibrido', 'remoto') NULL AFTER ubicacion,
  ADD INDEX idx_vacantes_modalidad_estado_fecha (modalidad, estado, publicada_en);

UPDATE vacantes
SET modalidad = CASE WHEN es_remoto THEN 'remoto' ELSE 'presencial' END;

-- Dos vacantes semilla se usan para demostrar el filtro hibrido.
UPDATE vacantes
SET modalidad = 'hibrido'
WHERE id IN ('vac-01', 'vac-02');

ALTER TABLE vacantes
  MODIFY modalidad ENUM('presencial', 'hibrido', 'remoto') NOT NULL DEFAULT 'presencial',
  DROP COLUMN es_remoto;
