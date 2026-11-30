
-- ============================================================
-- MIGRACION: ESTRUCTURA DEL CANDIDATO
-- Proyecto: Jobly
-- Requiere: usuarios y vacantes existentes
-- ============================================================

USE jobly_db;

-- 1. PERFIL DEL CANDIDATO
CREATE TABLE IF NOT EXISTS perfiles_candidato (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    titulo_profesional VARCHAR(180) DEFAULT NULL,
    resumen_profesional TEXT DEFAULT NULL,
    objetivo_profesional TEXT DEFAULT NULL,
    habilidades_blandas JSON DEFAULT NULL,
    experiencia_anios TINYINT UNSIGNED DEFAULT NULL,
    area_profesional VARCHAR(120) DEFAULT NULL,
    ubicacion VARCHAR(150) DEFAULT NULL,
    modalidad_preferida ENUM(
        'presencial','hibrida','remota','indiferente'
    ) DEFAULT 'indiferente',
    tipo_empleo_preferido ENUM(
        'tiempo_completo','medio_tiempo','temporal',
        'practicas','freelance','indiferente'
    ) DEFAULT 'indiferente',
    disponibilidad VARCHAR(100) DEFAULT NULL,
    expectativa_salarial DECIMAL(10,2) DEFAULT NULL,
    linkedin_url VARCHAR(500) DEFAULT NULL,
    portafolio_url VARCHAR(500) DEFAULT NULL,
    actualizado_en TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_perfil_usuario (usuario_id),
    KEY idx_perfil_area (area_profesional),
    KEY idx_perfil_ubicacion (ubicacion),
    CONSTRAINT fk_perfil_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;


-- 2. EXPERIENCIA LABORAL
CREATE TABLE IF NOT EXISTS experiencia_laboral (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    puesto VARCHAR(180) NOT NULL,
    empresa VARCHAR(180) NOT NULL,
    ubicacion VARCHAR(150) DEFAULT NULL,
    tipo_empleo ENUM(
        'tiempo_completo','medio_tiempo','temporal',
        'practicas','freelance','otro'
    ) DEFAULT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE DEFAULT NULL,
    actualmente_trabaja TINYINT(1) NOT NULL DEFAULT 0,
    descripcion TEXT DEFAULT NULL,
    logros TEXT DEFAULT NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_experiencia_usuario (usuario_id),
    KEY idx_experiencia_empresa (empresa),
    CONSTRAINT fk_experiencia_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;


-- 3. EDUCACION DEL CANDIDATO
CREATE TABLE IF NOT EXISTS educacion_candidato (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    institucion VARCHAR(200) NOT NULL,
    titulo VARCHAR(200) DEFAULT NULL,
    nivel_educativo ENUM(
        'secundaria','bachillerato','tecnico','licenciatura',
        'ingenieria','maestria','doctorado','curso',
        'certificacion','otro'
    ) NOT NULL,
    area_estudio VARCHAR(150) DEFAULT NULL,
    fecha_inicio DATE DEFAULT NULL,
    fecha_fin DATE DEFAULT NULL,
    actualmente_estudiando TINYINT(1) NOT NULL DEFAULT 0,
    descripcion TEXT DEFAULT NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_educacion_usuario (usuario_id),
    KEY idx_educacion_institucion (institucion),
    CONSTRAINT fk_educacion_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;


-- 4. POSTULACIONES
CREATE TABLE IF NOT EXISTS postulaciones (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    vacante_id VARCHAR(36) NOT NULL,
    estado ENUM(
        'enviada','en_revision','preseleccionada',
        'entrevista','oferta','contratada',
        'rechazada','cancelada'
    ) NOT NULL DEFAULT 'enviada',
    carta_presentacion TEXT DEFAULT NULL,
    postulada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizada_en TIMESTAMP NOT NULL
        DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_postulacion_usuario_vacante
        (usuario_id, vacante_id),
    KEY idx_postulaciones_usuario (usuario_id),
    KEY idx_postulaciones_vacante (vacante_id),
    KEY idx_postulaciones_estado (estado),
    KEY idx_postulaciones_fecha (postulada_en),
    CONSTRAINT fk_postulaciones_usuario
        FOREIGN KEY (usuario_id)
        REFERENCES usuarios(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_postulaciones_vacante
        FOREIGN KEY (vacante_id)
        REFERENCES vacantes(id)
        ON DELETE CASCADE
) ENGINE=InnoDB
DEFAULT CHARSET=utf8mb4
COLLATE=utf8mb4_unicode_ci;
