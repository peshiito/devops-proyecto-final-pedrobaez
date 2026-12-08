--  KinesioGest - Datos iniciales (catalogos)

INSERT INTO especialidades (nombre) VALUES
  ('Traumatológica'),
  ('Deportiva'),
  ('Neurológica'),
  ('Respiratoria'),
  ('Pediátrica'),
  ('Geriátrica'),
  ('Uroginecológica'),
  ('Cardiovascular')
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO coberturas (nombre, tipo, requiere_autorizacion) VALUES
  ('Particular',     'particular',  FALSE),
  ('OSDE',           'prepaga',     TRUE),
  ('Swiss Medical',  'prepaga',     TRUE),
  ('Galeno',         'prepaga',     TRUE),
  ('Medifé',         'prepaga',     TRUE),
  ('IOMA',           'obra_social', TRUE),
  ('PAMI',           'obra_social', TRUE),
  ('OSECAC',         'obra_social', TRUE),
  ('Unión Personal', 'obra_social', TRUE)
ON CONFLICT (nombre) DO NOTHING;