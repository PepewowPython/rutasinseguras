-- Migración 001: módulos de incidentes, moderación, zonas y contactos en MariaDB
-- Aplicar UNA sola vez sobre una base creada con la versión anterior del esquema:
--   docker compose exec -T mariadb mariadb -u root -p < database/migracion_001_modulos.sql
-- En instalaciones nuevas no hace falta: rutas_inseguras_mariadb.sql ya incluye estos cambios.
USE rutas_inseguras_db;

ALTER TABLE zonas_riesgo ADD COLUMN IF NOT EXISTS descripcion TEXT NULL AFTER radio_metros;

ALTER TABLE incidentes DROP FOREIGN KEY IF EXISTS fk_incidentes_usuarios;
ALTER TABLE incidentes MODIFY id_usuario INT NULL;
ALTER TABLE incidentes
  ADD COLUMN IF NOT EXISTS titulo VARCHAR(150) NOT NULL DEFAULT '' AFTER id_usuario,
  ADD COLUMN IF NOT EXISTS reportado_por VARCHAR(100) NULL AFTER titulo,
  ADD COLUMN IF NOT EXISTS notas TEXT NULL,
  ADD COLUMN IF NOT EXISTS id_moderador INT NULL,
  ADD COLUMN IF NOT EXISTS fecha_moderacion DATETIME NULL;
ALTER TABLE incidentes
  ADD CONSTRAINT fk_incidentes_usuarios FOREIGN KEY (id_usuario)
    REFERENCES usuarios(id_usuario) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT fk_incidentes_moderador FOREIGN KEY (id_moderador)
    REFERENCES usuarios(id_usuario) ON DELETE SET NULL ON UPDATE CASCADE;

-- Datos semilla compatibles con la interfaz
UPDATE incidentes SET titulo = tipo_incidente WHERE titulo = '';
UPDATE incidentes SET tipo_incidente = 'Hurto' WHERE tipo_incidente IN ('Hurtos de Celulares (Cosquilleo)', 'Robo a Mano Armada');
UPDATE incidentes SET tipo_incidente = 'Sospechoso' WHERE tipo_incidente = 'Acoso Callejero';
UPDATE incidentes i JOIN usuarios u ON u.id_usuario = i.id_usuario SET i.reportado_por = u.nombre WHERE i.reportado_por IS NULL;
UPDATE zonas_riesgo SET descripcion = 'Sector de alta afluencia peatonal y comercial en Medellín. Frecuentes reportes de cosquilleo y hurtos a transeúnte.' WHERE id_zona = 1;
UPDATE zonas_riesgo SET descripcion = 'Zona residencial patrimonial con calles solitarias en las noches. Riesgo moderado de hurtos y escaso alumbrado.' WHERE id_zona = 2;
UPDATE zonas_riesgo SET descripcion = 'Entorno universitario con baja iluminación nocturna y reporte constante de intimidación a peatones y estudiantes.' WHERE id_zona = 3;
UPDATE zonas_riesgo SET descripcion = 'Zona rosa y gastronómica. Se sugiere precaución en horarios nocturnos debido a modalidades de cosquilleo.' WHERE id_zona = 4;
INSERT IGNORE INTO zonas_riesgo (id_zona, nombre_zona, nivel_riesgo, latitud, longitud, radio_metros, descripcion) VALUES (5, 'Terminal del Norte', 'Medio', 6.27090000, -75.56580000, 250, 'Zona de transporte masivo con paraderos concurridos. Precaución al abordar transporte público tarde en la noche.');
INSERT IGNORE INTO zonas_riesgo (id_zona, nombre_zona, nivel_riesgo, latitud, longitud, radio_metros, descripcion) VALUES (6, 'Parque de Laureles', 'Bajo', 6.24640000, -75.58980000, 150, 'Zona residencial y comercial segura con buena iluminación, cámaras de seguridad y patrullaje policial constante.');
