--  KinesioGest - Esquema de base de datos

-- COBERTURAS (obras sociales y prepagas) 
CREATE TABLE IF NOT EXISTS coberturas (
  id                     SERIAL PRIMARY KEY,
  nombre                 VARCHAR(100) NOT NULL UNIQUE,
  tipo                   VARCHAR(20) NOT NULL
                         CHECK (tipo IN ('obra_social', 'prepaga', 'particular')),
  requiere_autorizacion  BOOLEAN NOT NULL DEFAULT TRUE,
  activa                 BOOLEAN NOT NULL DEFAULT TRUE
);

-- USUARIOS (acceso al sistema)
CREATE TABLE IF NOT EXISTS usuarios (
  id             SERIAL PRIMARY KEY,
  nombre         VARCHAR(100) NOT NULL,
  email          VARCHAR(150) NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  rol            VARCHAR(20) NOT NULL
                 CHECK (rol IN ('admin', 'recepcion', 'kinesiologo', 'paciente')),
  activo         BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ESPECIALIDADES (traumatológica, deportiva ... )
CREATE TABLE IF NOT EXISTS especialidades (
  id      SERIAL PRIMARY KEY,
  nombre  VARCHAR(100) NOT NULL UNIQUE
);

-- PROFESIONALES (kinesiologos)
CREATE TABLE IF NOT EXISTS profesionales (
  id                    SERIAL PRIMARY KEY,
  usuario_id            INTEGER NOT NULL UNIQUE REFERENCES usuarios(id),
  matricula_nacional    VARCHAR(30) UNIQUE,
  matricula_provincial  VARCHAR(30) UNIQUE,
  telefono              VARCHAR(30),
  cupo_simultaneo       SMALLINT NOT NULL DEFAULT 3
                        CHECK (cupo_simultaneo BETWEEN 1 AND 6), 
  CHECK (matricula_nacional IS NOT NULL OR matricula_provincial IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS profesional_especialidades (
  profesional_id   INTEGER NOT NULL REFERENCES profesionales(id) ON DELETE CASCADE,
  especialidad_id  INTEGER NOT NULL REFERENCES especialidades(id),
  PRIMARY KEY (profesional_id, especialidad_id)
);

-- Agenda semanal: que días y en que horario atiende cada profesional
-- dia_semana: 1 = lunes ... 6 = sabado
CREATE TABLE IF NOT EXISTS disponibilidades (
  id              SERIAL PRIMARY KEY,
  profesional_id  INTEGER NOT NULL REFERENCES profesionales(id) ON DELETE CASCADE,
  dia_semana      SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 6),
  hora_inicio     TIME NOT NULL,
  hora_fin        TIME NOT NULL,
  CHECK (hora_fin > hora_inicio)
);

-- PACIENTES
CREATE TABLE IF NOT EXISTS pacientes (
  id                SERIAL PRIMARY KEY,
  nombre            VARCHAR(100) NOT NULL,
  apellido          VARCHAR(100) NOT NULL,
  dni               VARCHAR(20) NOT NULL UNIQUE,
  fecha_nacimiento  DATE,
  telefono          VARCHAR(30),
  email             VARCHAR(150),
  cobertura_id      INTEGER REFERENCES coberturas(id),
  numero_afiliado   VARCHAR(50),
  usuario_id        INTEGER UNIQUE REFERENCES usuarios(id) ON DELETE SET NULL,
  creado_en         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

--oRDENES DE DERIVACION (como ingresa el paciente)
CREATE TABLE IF NOT EXISTS ordenes_derivacion (
  id                    SERIAL PRIMARY KEY,
  paciente_id           INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  medico_derivante      VARCHAR(150) NOT NULL,
  matricula_derivante   VARCHAR(30) NOT NULL,
  especialidad_medico   VARCHAR(100),          
  diagnostico           TEXT NOT NULL,          
  sesiones_indicadas    SMALLINT NOT NULL CHECK (sesiones_indicadas > 0),
  fecha_emision         DATE NOT NULL,
  numero_autorizacion   VARCHAR(50),            -- lo da la cobertura
  sesiones_autorizadas  SMALLINT CHECK (sesiones_autorizadas > 0),
  cargada_por           INTEGER NOT NULL REFERENCES usuarios(id),
  creado_en             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TRATAMIENTOS 
CREATE TABLE IF NOT EXISTS tratamientos (
  id                SERIAL PRIMARY KEY,
  orden_id          INTEGER NOT NULL UNIQUE REFERENCES ordenes_derivacion(id) ON DELETE CASCADE,
  profesional_id    INTEGER NOT NULL REFERENCES profesionales(id),
  especialidad_id   INTEGER REFERENCES especialidades(id),
  duracion_minutos  SMALLINT NOT NULL DEFAULT 45 CHECK (duracion_minutos BETWEEN 15 AND 120),
  fecha_inicio      DATE NOT NULL,
  objetivos         TEXT,
  estado            VARCHAR(20) NOT NULL DEFAULT 'activo'
                    CHECK (estado IN ('activo', 'finalizado', 'suspendido')),
  creado_en         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Plan semanal elegido: Hora y Dias del paciente
CREATE TABLE IF NOT EXISTS tratamiento_horarios (
  tratamiento_id  INTEGER NOT NULL REFERENCES tratamientos(id) ON DELETE CASCADE,
  dia_semana      SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 6),
  hora_inicio     TIME NOT NULL,
  PRIMARY KEY (tratamiento_id, dia_semana)
);

--TURNOS (cada sesión concreta)
-- El cupo simultaneo del profesional lo valida el backend
CREATE TABLE IF NOT EXISTS turnos (
  id              SERIAL PRIMARY KEY,
  tratamiento_id  INTEGER NOT NULL REFERENCES tratamientos(id) ON DELETE CASCADE,
  profesional_id  INTEGER NOT NULL REFERENCES profesionales(id),
  numero_sesion   SMALLINT NOT NULL CHECK (numero_sesion > 0),
  inicio          TIMESTAMPTZ NOT NULL,
  fin             TIMESTAMPTZ NOT NULL,
  estado          VARCHAR(20) NOT NULL DEFAULT 'pendiente'
                  CHECK (estado IN ('pendiente', 'confirmado', 'presente', 'ausente', 'cancelado')),
  checkin_en      TIMESTAMPTZ,                          -- cuando llego el paciente
  checkin_por     INTEGER REFERENCES usuarios(id),      -- quien de recepcion lo marco
  creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (fin > inicio)
);

-- EVOLUCIONES (por hitos) 
-- inicial:     obligatoria, en la 1ª sesión (evaluacion)  -> requiere texto
-- seguimiento: opcional y rápida (alcanza con el dolor 0-10)
-- alta:        obligatoria, al terminar (informe final)    -> requiere texto
CREATE TABLE IF NOT EXISTS evoluciones (
  id              SERIAL PRIMARY KEY,
  tratamiento_id  INTEGER NOT NULL REFERENCES tratamientos(id) ON DELETE CASCADE,
  turno_id        INTEGER UNIQUE REFERENCES turnos(id) ON DELETE SET NULL,
  profesional_id  INTEGER NOT NULL REFERENCES profesionales(id),
  tipo            VARCHAR(20) NOT NULL
                  CHECK (tipo IN ('inicial', 'seguimiento', 'alta')),
  texto           TEXT,
  dolor_eva       SMALLINT CHECK (dolor_eva BETWEEN 0 AND 10),  -- escala de dolor 0 a 10
  creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (tipo = 'seguimiento' OR texto IS NOT NULL),
  CHECK (texto IS NOT NULL OR dolor_eva IS NOT NULL)
);

-- ESTUDIOS (el archivo se guarda en la propia base, columna BYTEA)
CREATE TABLE IF NOT EXISTS estudios (
  id              SERIAL PRIMARY KEY,
  paciente_id     INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  tipo            VARCHAR(50) NOT NULL,  
  fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
  nombre_archivo  VARCHAR(255) NOT NULL,
  tipo_mime       VARCHAR(50) NOT NULL,  
  tamano_bytes    INTEGER NOT NULL CHECK (tamano_bytes BETWEEN 1 AND 10485760),  -- max. 10 MB
  contenido       BYTEA NOT NULL,         
  subido_por      INTEGER NOT NULL REFERENCES usuarios(id),
  creado_en       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_turnos_profesional_inicio ON turnos (profesional_id, inicio);
CREATE INDEX IF NOT EXISTS idx_turnos_tratamiento ON turnos (tratamiento_id);
CREATE INDEX IF NOT EXISTS idx_ordenes_paciente ON ordenes_derivacion (paciente_id);
CREATE INDEX IF NOT EXISTS idx_estudios_paciente ON estudios (paciente_id);
CREATE INDEX IF NOT EXISTS idx_evoluciones_tratamiento ON evoluciones (tratamiento_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_evolucion_inicial_alta
  ON evoluciones (tratamiento_id, tipo)
  WHERE tipo IN ('inicial', 'alta');