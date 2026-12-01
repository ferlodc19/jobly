CREATE DATABASE IF NOT EXISTS jobly_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE jobly_db;

SET NAMES utf8mb4;

-- =========================================================
-- 1. USUARIOS
-- =========================================================
CREATE TABLE usuarios (
  id VARCHAR(36) PRIMARY KEY,
  correo VARCHAR(255) NOT NULL UNIQUE,
  nombre VARCHAR(150) NULL,
  hash_contrasena VARCHAR(512) CHARACTER SET ascii COLLATE ascii_bin NULL,
  rol ENUM('user', 'moderator', 'admin') NOT NULL DEFAULT 'user',
  aviso_privacidad_version VARCHAR(32) NULL,
  terminos_version VARCHAR(32) NULL,
  consentimiento_legal_en DATETIME NULL,
  habilidades JSON NULL COMMENT 'Ej. ["JavaScript", "Java", "Programación de software"]',
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE sesiones_usuario (
  token_hash BINARY(32) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  creada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_en TIMESTAMP NOT NULL,
  CONSTRAINT fk_sesiones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_sesiones_usuario_expira (usuario_id, expira_en),
  INDEX idx_sesiones_expira (expira_en)
) ENGINE=InnoDB;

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

-- =========================================================
-- 2. EMPRESAS
-- =========================================================
CREATE TABLE empresas (
  id VARCHAR(36) PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  nombre VARCHAR(150) NOT NULL,
  reclutador_usuario_id VARCHAR(36) NULL UNIQUE,
  url_logo VARCHAR(500) NULL,
  color_avatar CHAR(7) NOT NULL DEFAULT '#20262E' COMMENT 'Paleta: #2B50EC, #7C3AED, #C2410C, #20262E, #0A8A3A',
  sector VARCHAR(100) NOT NULL,
  sede VARCHAR(150) NOT NULL,
  tamano VARCHAR(80) NOT NULL,
  anio_fundacion SMALLINT NULL,
  tipo_empresa VARCHAR(80) NULL,
  sitio_web VARCHAR(255) NULL,
  descripcion TEXT NULL,
  calificacion DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  pct_recomienda TINYINT UNSIGNED NOT NULL DEFAULT 0,
  pct_aprueba_director TINYINT UNSIGNED NOT NULL DEFAULT 0,
  cal_cultura DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  cal_diversidad DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  cal_conciliacion DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  cal_direccion DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  cal_sueldo DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  cal_carrera DECIMAL(2,1) NOT NULL DEFAULT 0.0,
  total_resenas INT UNSIGNED NOT NULL DEFAULT 0,
  total_vacantes INT UNSIGNED NOT NULL DEFAULT 0,
  total_sueldos INT UNSIGNED NOT NULL DEFAULT 0,
  total_entrevistas INT UNSIGNED NOT NULL DEFAULT 0,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =========================================================
-- 3. VACANTES
-- =========================================================
CREATE TABLE vacantes (
  id VARCHAR(36) PRIMARY KEY,
  empresa_id VARCHAR(36) NOT NULL,
  titulo VARCHAR(180) NOT NULL,
  ubicacion VARCHAR(120) NOT NULL,
  modalidad ENUM('presencial', 'hibrido', 'remoto') NOT NULL DEFAULT 'presencial',
  sueldo_min INT UNSIGNED NULL,
  sueldo_max INT UNSIGNED NULL,
  fuente_sueldo ENUM('empleador', 'estimacion') NOT NULL DEFAULT 'empleador',
  candidatura_rapida BOOLEAN NOT NULL DEFAULT TRUE,
  url_postulacion_externa VARCHAR(500) NULL,
  habilidades JSON NULL COMMENT 'Habilidades requeridas para comparar con el usuario',
  buscamos JSON NULL COMMENT 'Lista: A quién buscamos',
  funciones JSON NULL COMMENT 'Lista: Qué harás',
  publicada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado ENUM('abierta', 'pausada', 'cerrada') NOT NULL DEFAULT 'abierta',
  CONSTRAINT fk_vacantes_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  INDEX idx_vacantes_busqueda (titulo, ubicacion, estado),
  INDEX idx_vacantes_fecha (publicada_en),
  INDEX idx_vacantes_modalidad_estado_fecha (modalidad, estado, publicada_en)
) ENGINE=InnoDB;

-- =========================================================
-- 4. VACANTES GUARDADAS
-- =========================================================
CREATE TABLE vacantes_guardadas (
  usuario_id VARCHAR(36) NOT NULL,
  vacante_id VARCHAR(36) NOT NULL,
  guardada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id, vacante_id),
  CONSTRAINT fk_guardadas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_guardadas_vacante FOREIGN KEY (vacante_id) REFERENCES vacantes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =========================================================
-- 4.1 PERFILES, EXPERIENCIA Y EDUCACIÓN DEL CANDIDATO
-- =========================================================
CREATE TABLE perfiles_candidato (
  id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  titulo_profesional VARCHAR(180) NULL,
  resumen_profesional TEXT NULL,
  objetivo_profesional TEXT NULL,
  habilidades_blandas JSON NULL,
  experiencia_anios TINYINT UNSIGNED NULL,
  area_profesional VARCHAR(120) NULL,
  ubicacion VARCHAR(150) NULL,
  modalidad_preferida ENUM('presencial','hibrida','remota','indiferente') DEFAULT 'indiferente',
  tipo_empleo_preferido ENUM('tiempo_completo','medio_tiempo','temporal','practicas','freelance','indiferente') DEFAULT 'indiferente',
  disponibilidad VARCHAR(100) NULL,
  expectativa_salarial DECIMAL(10,2) NULL,
  linkedin_url VARCHAR(500) NULL,
  portafolio_url VARCHAR(500) NULL,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_perfil_usuario (usuario_id),
  KEY idx_perfil_area (area_profesional),
  KEY idx_perfil_ubicacion (ubicacion),
  CONSTRAINT fk_perfil_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE experiencia_laboral (
  id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  puesto VARCHAR(180) NOT NULL,
  empresa VARCHAR(180) NOT NULL,
  ubicacion VARCHAR(150) NULL,
  tipo_empleo ENUM('tiempo_completo','medio_tiempo','temporal','practicas','freelance','otro') NULL,
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NULL,
  actualmente_trabaja TINYINT(1) NOT NULL DEFAULT 0,
  descripcion TEXT NULL,
  logros TEXT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_experiencia_usuario (usuario_id),
  KEY idx_experiencia_empresa (empresa),
  CONSTRAINT fk_experiencia_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE educacion_candidato (
  id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  institucion VARCHAR(200) NOT NULL,
  titulo VARCHAR(200) NULL,
  nivel_educativo ENUM('secundaria','bachillerato','tecnico','licenciatura','ingenieria','maestria','doctorado','curso','certificacion','otro') NOT NULL,
  area_estudio VARCHAR(150) NULL,
  fecha_inicio DATE NULL,
  fecha_fin DATE NULL,
  actualmente_estudiando TINYINT(1) NOT NULL DEFAULT 0,
  descripcion TEXT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_educacion_usuario (usuario_id),
  KEY idx_educacion_institucion (institucion),
  CONSTRAINT fk_educacion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =========================================================
-- 5. POSTULACIONES
-- =========================================================
CREATE TABLE postulaciones (
  id VARCHAR(36) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  vacante_id VARCHAR(36) NOT NULL,
  correo_contacto VARCHAR(255) NOT NULL DEFAULT '',
  telefono_contacto VARCHAR(32) NULL,
  carta_presentacion TEXT NULL,
  cv_snapshot JSON NULL,
  cv_url VARCHAR(500) NULL,
  estado ENUM(
    'enviada','en_revision','preseleccionada',
    'entrevista','oferta','contratada','rechazada','cancelada'
  ) NOT NULL DEFAULT 'enviada',
  postulada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizada_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT uq_postulacion_usuario_vacante UNIQUE (usuario_id, vacante_id),
  CONSTRAINT fk_postulaciones_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  CONSTRAINT fk_postulaciones_vacante FOREIGN KEY (vacante_id) REFERENCES vacantes(id) ON DELETE CASCADE,
  INDEX idx_postulaciones_usuario_fecha (usuario_id, postulada_en),
  INDEX idx_postulaciones_estado (estado),
  INDEX idx_postulaciones_vacante (vacante_id)
) ENGINE=InnoDB;

CREATE TABLE alertas_empleo (
  id VARCHAR(36) PRIMARY KEY,
  usuario_id VARCHAR(36) NOT NULL,
  consulta VARCHAR(180) NULL,
  ubicacion VARCHAR(120) NULL,
  modalidad ENUM('presencial', 'hibrido', 'remoto') NULL,
  frecuencia ENUM('instant', 'daily', 'weekly') NOT NULL DEFAULT 'instant',
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_alertas_usuario_activa (usuario_id, activa)
) ENGINE=InnoDB;

CREATE TABLE notificaciones (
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
) ENGINE=InnoDB;

-- =========================================================
-- 5.1 CURRÍCULOS
-- =========================================================
CREATE TABLE curriculos (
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
) ENGINE=InnoDB;

-- =========================================================
-- 5. RESEÑAS
-- =========================================================
CREATE TABLE resenas (
  id VARCHAR(36) PRIMARY KEY,
  empresa_id VARCHAR(36) NOT NULL,
  autor_id VARCHAR(36) NOT NULL COMMENT 'Uso interno; nunca se muestra al público',
  calificacion TINYINT UNSIGNED NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
  titulo VARCHAR(180) NOT NULL,
  pros TEXT NOT NULL,
  contras TEXT NOT NULL,
  puesto VARCHAR(150) NOT NULL,
  ubicacion VARCHAR(120) NOT NULL,
  situacion_laboral ENUM('actual', 'anterior') NOT NULL DEFAULT 'actual',
  tipo_contrato VARCHAR(80) NOT NULL DEFAULT 'Tiempo completo',
  recomienda BOOLEAN NOT NULL DEFAULT TRUE,
  aprueba_director BOOLEAN NOT NULL DEFAULT TRUE,
  perspectiva ENUM('positiva', 'neutral', 'negativa') NOT NULL DEFAULT 'neutral',
  votos_util INT UNSIGNED NOT NULL DEFAULT 0,
  estado_moderacion ENUM('pendiente', 'aprobada', 'rechazada') NOT NULL DEFAULT 'aprobada',
  fecha_publicacion DATE NOT NULL,
  CONSTRAINT fk_resenas_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  CONSTRAINT fk_resenas_autor FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE CASCADE,
  INDEX idx_resenas_empresa_estado (empresa_id, estado_moderacion)
) ENGINE=InnoDB;

CREATE TABLE votos_utiles_resenas (
  resena_id VARCHAR(36) NOT NULL,
  usuario_id VARCHAR(36) NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (resena_id, usuario_id),
  CONSTRAINT fk_votos_utiles_resena FOREIGN KEY (resena_id) REFERENCES resenas(id) ON DELETE CASCADE,
  INDEX idx_votos_utiles_usuario (usuario_id)
) ENGINE=InnoDB;

-- =========================================================
-- 6. SUELDOS
-- =========================================================
CREATE TABLE sueldos (
  id VARCHAR(36) PRIMARY KEY,
  empresa_id VARCHAR(36) NOT NULL,
  autor_id VARCHAR(36) NULL,
  puesto VARCHAR(150) NOT NULL,
  ubicacion VARCHAR(120) NOT NULL,
  anios_experiencia ENUM('0-2', '3-5', '6+') NOT NULL DEFAULT '0-2',
  sueldo_base INT UNSIGNED NOT NULL COMMENT 'Monto mensual en MXN sin decimales',
  pago_adicional INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Bonos o utilidades mensuales en MXN',
  periodo ENUM('mensual', 'anual') NOT NULL DEFAULT 'mensual',
  fecha_reporte DATE NOT NULL,
  moderation_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  CONSTRAINT fk_sueldos_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  CONSTRAINT fk_sueldos_autor FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_sueldos_filtro (puesto, ubicacion, anios_experiencia),
  INDEX idx_sueldos_moderation (moderation_status, fecha_reporte)
) ENGINE=InnoDB;

-- =========================================================
-- 7. ENTREVISTAS
-- =========================================================
CREATE TABLE entrevistas (
  id VARCHAR(36) PRIMARY KEY,
  empresa_id VARCHAR(36) NOT NULL,
  autor_id VARCHAR(36) NULL,
  puesto VARCHAR(150) NOT NULL,
  categoria VARCHAR(80) NOT NULL DEFAULT 'Ingeniería',
  ubicacion VARCHAR(120) NOT NULL,
  fecha_entrevista DATE NOT NULL,
  resultado ENUM('aceptada', 'rechazada', 'sin_oferta') NOT NULL,
  experiencia ENUM('positiva', 'neutral', 'negativa') NOT NULL,
  dificultad ENUM('facil', 'media', 'dificil') NOT NULL,
  origen ENUM('en_linea', 'recomendacion', 'reclutador') NOT NULL DEFAULT 'en_linea',
  relato TEXT NOT NULL,
  preguntas JSON NOT NULL COMMENT 'Lista de {pregunta, respuestaSugerida}',
  moderation_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'approved',
  CONSTRAINT fk_entrevistas_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id) ON DELETE CASCADE,
  CONSTRAINT fk_entrevistas_autor FOREIGN KEY (autor_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  INDEX idx_entrevistas_empresa (empresa_id),
  INDEX idx_entrevistas_moderation (moderation_status, empresa_id)
) ENGINE=InnoDB;

-- =========================================================
-- DATOS INICIALES (Del manual de Jobly)
-- =========================================================

INSERT INTO usuarios (id, correo, nombre, habilidades, rol) VALUES
('usr-01', 'candidate@jobly.test', 'Candidato Demo', '["JavaScript", "SQL"]', 'user'),
('usr-02', 'reviewer@jobly.test', 'Colaborador Demo', '["Python", "QA"]', 'user'),
('usr-03', 'moderator@jobly.test', 'Moderador Demo', '["Revisión de contenido"]', 'moderator');

INSERT INTO empresas (
  id, slug, nombre, url_logo, color_avatar, sector, sede, tamano, anio_fundacion, tipo_empresa, sitio_web,
  calificacion, pct_recomienda, pct_aprueba_director,
  cal_cultura, cal_diversidad, cal_conciliacion, cal_direccion, cal_sueldo, cal_carrera,
  total_resenas, total_vacantes, total_sueldos, total_entrevistas
) VALUES
(
  'cmp-nubia', 'nubia-tech', 'Nubia Tech', NULL, '#2B50EC',
  'Software', 'Ciudad de México', '201 a 500 empleados', 2016, 'Privada', 'https://nubiatech.example.mx',
  3.7, 72, 85,
  3.8, 4.0, 3.6, 3.3, 3.5, 3.7,
  1204, 128, 4812, 386
),
(
  'cmp-pixelia', 'pixelia-studio', 'Pixelia Studio', NULL, '#7C3AED',
  'Diseño y Producto Digital', 'Remoto', '51 a 200 empleados', 2019, 'Privada', 'https://pixelia.example.mx',
  4.6, 91, 94,
  4.7, 4.8, 4.6, 4.4, 4.3, 4.5,
  318, 24, 96, 64
),
(
  'cmp-impulsa', 'impulsa-media', 'Impulsa Media', NULL, '#20262E',
  'Medios y Tecnología', 'Ciudad de México', '51 a 200 empleados', 2018, 'Privada', 'https://impulsamedia.example.mx',
  3.9, 76, 80,
  4.0, 4.1, 3.8, 3.6, 3.7, 3.9,
  142, 19, 88, 41
),
(
  'cmp-aurora', 'banco-aurora', 'Banco Aurora', NULL, '#20262E',
  'Servicios Financieros', 'Monterrey, N. L.', 'Más de 5,000 empleados', 1998, 'Pública', 'https://bancoaurora.example.mx',
  3.6, 68, 74,
  3.5, 3.8, 3.4, 3.3, 3.9, 3.7,
  5410, 312, 1034, 890
),
(
  'cmp-kora', 'kora-salud', 'Kora Salud', NULL, '#0A8A3A',
  'Salud y Bienestar', 'Guadalajara, Jal.', '501 a 1,000 empleados', 2014, 'Privada', 'https://korasalud.example.mx',
  4.2, 84, 88,
  4.3, 4.4, 4.1, 3.9, 4.0, 4.2,
  642, 47, 188, 115
),
(
  'cmp-verde', 'verde-foods', 'Verde Foods', NULL, '#0A8A3A',
  'Alimentos y Retail', 'Ciudad de México', '1,001 a 5,000 empleados', 2011, 'Privada', 'https://verdefoods.example.mx',
  4.1, 81, 83,
  4.2, 4.3, 4.0, 3.8, 3.7, 4.0,
  495, 63, 74, 92
);

INSERT INTO vacantes (
  id, empresa_id, titulo, ubicacion, modalidad, sueldo_min, sueldo_max, fuente_sueldo,
  candidatura_rapida, url_postulacion_externa, habilidades, buscamos, funciones, publicada_en, estado
) VALUES
(
  'vac-01', 'cmp-nubia', 'Software QA Engineer Intern (IA)', 'México', 'hibrido',
  10500, 11500, 'empleador', TRUE, NULL,
  '["JavaScript", "Java", "Programación de software"]',
  '["Estudiantes de último año de ingeniería o carreras afines.", "Inglés intermedio para documentar pruebas.", "Curiosidad por la automatización con herramientas de IA."]',
  '["Diseñar y ejecutar casos de prueba manuales y automatizados.", "Reportar y dar seguimiento a errores con el equipo de desarrollo.", "Proponer mejoras al proceso de calidad."]',
  DATE_SUB(NOW(), INTERVAL 32 DAY), 'abierta'
),
(
  'vac-02', 'cmp-nubia', 'Becario/a de Automatización QA', 'Ciudad de México', 'hibrido',
  10000, 11000, 'empleador', TRUE, NULL,
  '["JavaScript", "Selenium", "Git"]',
  '["Estudiantes activos de sistemas, computación o informática.", "Conocimientos básicos de programación orientada a objetos."]',
  '["Apoyar en scripts de regresión automatizada.", "Documentar hallazgos en cada sprint."]',
  DATE_SUB(NOW(), INTERVAL 31 DAY), 'abierta'
),
(
  'vac-03', 'cmp-impulsa', 'Becario Desarrollador Web', 'México', 'presencial',
  8000, 9000, 'empleador', TRUE, NULL,
  '["HTML", "CSS", "JavaScript", "SQL"]',
  '["Conocimientos sólidos de maquetación web y JavaScript moderno.", "Ganas de aprender arquitectura backend y contenedores."]',
  '["Desarrollar componentes de interfaz responsivos.", "Integrar endpoints REST y apoyar en mantenimiento."]',
  DATE_SUB(NOW(), INTERVAL 24 HOUR), 'abierta'
),
(
  'vac-04', 'cmp-aurora', 'Analista de Datos Jr.', 'Monterrey, N. L.', 'presencial',
  18000, 22000, 'estimacion', TRUE, NULL,
  '["SQL", "Python", "Estadística"]',
  '["Licenciatura o ingeniería concluida en datos, actuaría o sistemas.", "Dominio intermedio de consultas SQL."]',
  '["Construir tableros de seguimiento operativo.", "Limpiar y validar fuentes de datos internas."]',
  DATE_SUB(NOW(), INTERVAL 3 DAY), 'abierta'
),
(
  'vac-05', 'cmp-pixelia', 'Diseñador/a UX Jr.', 'Remoto', 'remoto',
  20000, 26000, 'empleador', TRUE, NULL,
  '["Figma", "Sistemas de diseño", "Accesibilidad"]',
  '["Portafolio con proyectos de producto web o móvil.", "Atención al detalle en tipografía, contraste y componentes."]',
  '["Crear flujos y prototipos interactivos en Figma.", "Colaborar con desarrollo front-end en revisiones de QA visual."]',
  DATE_SUB(NOW(), INTERVAL 5 DAY), 'abierta'
),
(
  'vac-06', 'cmp-kora', 'Coordinador/a de Operaciones', 'Guadalajara, Jal.', 'presencial',
  24000, 30000, 'estimacion', TRUE, NULL,
  '["Gestión de proyectos", "Análisis operativo"]',
  '["Experiencia previa coordinando equipos operativos o de servicio.", "Enfoque en mejora continua."]',
  '["Supervisar indicadores diarios de atención.", "Coordinar logística entre sedes regionales."]',
  DATE_SUB(NOW(), INTERVAL 4 DAY), 'abierta'
),
(
  'vac-07', 'cmp-nubia', 'Ingeniero/a Backend (Go)', 'Remoto', 'remoto',
  55000, 75000, 'empleador', TRUE, NULL,
  '["Go", "Docker", "MySQL", "Microservicios"]',
  '["3+ años diseñando APIs de alto rendimiento.", "Experiencia con bases de datos relacionales y contenedores."]',
  '["Diseñar servicios escalables y mantener SLAs.", "Mentorear a perfiles junior del equipo."]',
  DATE_SUB(NOW(), INTERVAL 6 DAY), 'abierta'
);

INSERT INTO resenas (
  id, empresa_id, autor_id, calificacion, titulo, pros, contras, puesto, ubicacion,
  situacion_laboral, tipo_contrato, recomienda, aprueba_director, perspectiva,
  votos_util, estado_moderacion, fecha_publicacion
) VALUES
(
  'res-01', 'cmp-nubia', 'usr-02', 4,
  'Buen lugar para aprender y crecer rápido',
  'Equipo con mucha experiencia, mentoría real y esquema híbrido flexible. Los proyectos son retadores.',
  'Los procesos de promoción no siempre son claros y hay temporadas de mucha carga.',
  'Ingeniero de software', 'Ciudad de México', 'actual', 'Tiempo completo',
  TRUE, TRUE, 'neutral', 24, 'aprobada', '2026-11-12'
),
(
  'res-02', 'cmp-nubia', 'usr-03', 4,
  'Buenas prestaciones, liderazgo cambiante',
  'Seguro de gastos médicos mayores, vales de despensa superiores a la ley y home office.',
  'Cambios frecuentes de gerentes que afectan las prioridades del equipo.',
  'Analista QA', 'Guadalajara', 'anterior', 'Tiempo completo',
  TRUE, TRUE, 'neutral', 11, 'aprobada', '2026-11-03'
),
(
  'res-03', 'cmp-nubia', 'usr-01', 4,
  'Cultura colaborativa',
  'La gente se apoya y se reconoce el trabajo bien hecho.',
  'El sueldo está un poco por debajo del mercado para perfiles senior.',
  'Product designer', 'Remoto', 'actual', 'Tiempo completo',
  TRUE, TRUE, 'neutral', 7, 'aprobada', '2026-10-28'
);

INSERT INTO sueldos (
  id, empresa_id, puesto, ubicacion, anios_experiencia, sueldo_base, pago_adicional, periodo, fecha_reporte
) VALUES
('sue-01', 'cmp-nubia',   'Ingeniero/a de software', 'México', '3-5', 49000, 5000, 'mensual', '2026-11-18'),
('sue-02', 'cmp-nubia',   'Ingeniero/a de software', 'México', '0-2', 35000, 3000, 'mensual', '2026-11-15'),
('sue-03', 'cmp-nubia',   'Ingeniero/a de software', 'México', '6+',  68000, 7000, 'mensual', '2026-11-10'),
('sue-04', 'cmp-aurora',  'Ingeniero/a de software', 'México', '3-5', 45000, 4500, 'mensual', '2026-11-14'),
('sue-05', 'cmp-pixelia', 'Ingeniero/a de software', 'México', '3-5', 43000, 4000, 'mensual', '2026-11-12'),
('sue-06', 'cmp-kora',    'Ingeniero/a de software', 'México', '3-5', 41500, 4000, 'mensual', '2026-11-09'),
('sue-07', 'cmp-verde',   'Ingeniero/a de software', 'México', '3-5', 38000, 3000, 'mensual', '2026-11-05'),
('sue-08', 'cmp-nubia',   'Analista QA',             'México', '0-2', 28000, 3000, 'mensual', '2026-11-11'),
('sue-09', 'cmp-nubia',   'Product manager',         'México', '3-5', 62000, 6000, 'mensual', '2026-11-08');

INSERT INTO entrevistas (
  id, empresa_id, puesto, categoria, ubicacion, fecha_entrevista,
  resultado, experiencia, dificultad, origen, relato, preguntas
) VALUES
(
  'ent-01', 'cmp-nubia', 'Ingeniero/a de software', 'Ingeniería', 'Ciudad de México', '2026-11-15',
  'aceptada', 'positiva', 'media', 'en_linea',
  'Llamada con reclutamiento, prueba técnica en casa de 3 horas y dos entrevistas con el equipo. Me dieron retroalimentación en cada etapa.',
  '[
    {
      "pregunta": "Diseña una API para gestionar envíos.",
      "respuestaSugerida": "Define recursos REST claros (/envios, /rastreo), estados idempotentes, manejo de errores HTTP y colas asíncronas para notificaciones."
    },
    {
      "pregunta": "Cuéntame de un error en producción que hayas resuelto.",
      "respuestaSugerida": "Usa formato STAR: contexto del incidente, cómo aislaste la causa raíz en logs/métricas, mitigación rápida y prevención posterior."
    }
  ]'
),
(
  'ent-02', 'cmp-nubia', 'Analista QA', 'Ingeniería', 'Guadalajara', '2026-11-02',
  'sin_oferta', 'neutral', 'facil', 'recomendacion',
  'Una entrevista con RH y otra con la líder de QA. Tardaron dos semanas en responder.',
  '[
    {
      "pregunta": "¿Cómo priorizas qué probar cuando hay poco tiempo?",
      "respuestaSugerida": "Prioriza flujos críticos de negocio, rutas con mayor impacto en usuarios y módulos modificados recientemente mediante matriz de riesgo."
    }
  ]'
),
(
  'ent-03', 'cmp-nubia', 'Product designer', 'Diseño', 'Remoto', '2026-10-20',
  'rechazada', 'positiva', 'dificil', 'reclutador',
  'Presentación de portafolio de 45 minutos y un ejercicio de diseño en vivo con el equipo de producto.',
  '[
    {
      "pregunta": "Rediseña el flujo de seguimiento de un paquete.",
      "respuestaSugerida": "Empieza aclarando usuario y contexto, identifica estados clave del envío, reduce fricción visual y valida accesibilidad."
    },
    {
      "pregunta": "¿Cómo mides el éxito de un diseño?",
      "respuestaSugerida": "Combina métricas de tarea (tasa de finalización, tiempo, errores) con satisfacción del usuario e impacto en negocio."
    }
  ]'
);
