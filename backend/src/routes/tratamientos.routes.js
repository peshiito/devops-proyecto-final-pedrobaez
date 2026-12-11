const express = require("express");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { responderErrorDb } = require("../utils/errores-db");
const { profesionalDelUsuario } = require("../utils/accesos");
const { FECHA_VALIDA, validarHorarios, validarContraAgenda, planificarSesiones } = require("../utils/planificador");

const router = express.Router();
router.use(autenticar);

const ZONA = process.env.ZONA_HORARIA || "America/Argentina/Buenos_Aires";

router.post("/", permitir("recepcion"), async (req, res) => {
    const {
        orden_id,
        profesional_id,
        especialidad_id,
        fecha_inicio,
        duracion_minutos = 45,
        objetivos,
        horarios,
    } = req.body || {};

    if (!orden_id || !profesional_id || !fecha_inicio) {
        return res.status(400).json({ error: "orden_id, profesional_id y fecha_inicio son obligatorios" });
    }
    if (!FECHA_VALIDA.test(fecha_inicio)) {
        return res.status(400).json({ error: "fecha_inicio debe tener formato YYYY-MM-DD" });
    }
    if (!Number.isInteger(duracion_minutos) || duracion_minutos < 15 || duracion_minutos > 120) {
        return res.status(400).json({ error: "duracion_minutos debe ser un número entre 15 y 120" });
    }
    const errorHorarios = validarHorarios(horarios);
    if (errorHorarios) {
        return res.status(400).json({ error: errorHorarios });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const prof = await client.query("SELECT id, cupo_simultaneo FROM profesionales WHERE id = $1 FOR UPDATE", [
            profesional_id,
        ]);
        if (prof.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Profesional no encontrado" });
        }
        const cupo = prof.rows[0].cupo_simultaneo;

        const orden = await client.query(
            `SELECT o.id, o.sesiones_indicadas, o.sesiones_autorizadas, t.id AS tratamiento_existente
       FROM ordenes_derivacion o
       LEFT JOIN tratamientos t ON t.orden_id = o.id
       WHERE o.id = $1`,
            [orden_id],
        );
        if (orden.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Orden de derivación no encontrada" });
        }
        if (orden.rows[0].tratamiento_existente) {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "Esta orden ya tiene un tratamiento" });
        }
        const cantidad = orden.rows[0].sesiones_autorizadas || orden.rows[0].sesiones_indicadas;

        const agenda = await client.query(
            `SELECT dia_semana, to_char(hora_inicio, 'HH24:MI') AS hora_inicio, to_char(hora_fin, 'HH24:MI') AS hora_fin
       FROM disponibilidades WHERE profesional_id = $1`,
            [profesional_id],
        );
        const errorAgenda = validarContraAgenda(horarios, agenda.rows, duracion_minutos);
        if (errorAgenda) {
            await client.query("ROLLBACK");
            return res.status(400).json({ error: errorAgenda });
        }

        const sesiones = planificarSesiones(fecha_inicio, horarios, cantidad);

        const sinCupo = [];
        for (const s of sesiones) {
            const { rows } = await client.query(
                `SELECT COUNT(*)::int AS ocupados
         FROM turnos
         WHERE profesional_id = $1
           AND estado <> 'cancelado'
           AND inicio < (($2::date + $3::time) AT TIME ZONE $5) + make_interval(mins => $4)
           AND fin    > (($2::date + $3::time) AT TIME ZONE $5)`,
                [profesional_id, s.fecha, s.hora, duracion_minutos, ZONA],
            );
            if (rows[0].ocupados >= cupo) {
                sinCupo.push(`${s.fecha} ${s.hora}`);
            }
        }
        if (sinCupo.length > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                error: "El profesional no tiene cupo en algunos horarios. Elegí otros días u horas.",
                horarios_sin_cupo: sinCupo,
            });
        }

        const trat = await client.query(
            `INSERT INTO tratamientos (orden_id, profesional_id, especialidad_id, duracion_minutos, fecha_inicio, objetivos)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
            [orden_id, profesional_id, especialidad_id || null, duracion_minutos, fecha_inicio, objetivos || null],
        );
        const tratamientoId = trat.rows[0].id;

        for (const h of horarios) {
            await client.query(
                "INSERT INTO tratamiento_horarios (tratamiento_id, dia_semana, hora_inicio) VALUES ($1, $2, $3)",
                [tratamientoId, h.dia_semana, h.hora_inicio],
            );
        }

        for (const s of sesiones) {
            await client.query(
                `INSERT INTO turnos (tratamiento_id, profesional_id, numero_sesion, inicio, fin)
         VALUES ($1, $2, $3,
                 ($4::date + $5::time) AT TIME ZONE $7,
                 (($4::date + $5::time) AT TIME ZONE $7) + make_interval(mins => $6))`,
                [tratamientoId, profesional_id, s.numero, s.fecha, s.hora, duracion_minutos, ZONA],
            );
        }

        await client.query("COMMIT");
        res.status(201).json({
            tratamiento_id: tratamientoId,
            sesiones_generadas: sesiones.length,
            primera_sesion: `${sesiones[0].fecha} ${sesiones[0].hora}`,
            ultima_sesion: `${sesiones.at(-1).fecha} ${sesiones.at(-1).hora}`,
        });
    } catch (err) {
        await client.query("ROLLBACK");
        if (!responderErrorDb(err, res)) throw err;
    } finally {
        client.release();
    }
});

router.get("/:id", permitir("recepcion", "admin", "kinesiologo"), async (req, res) => {
    const { rows } = await pool.query(
        `SELECT t.id, t.estado, t.duracion_minutos, t.fecha_inicio, t.objetivos, t.profesional_id,
            o.diagnostico, o.sesiones_indicadas, o.sesiones_autorizadas,
            pa.id AS paciente_id, pa.nombre || ' ' || pa.apellido AS paciente,
            u.nombre AS profesional,
            COUNT(tu.id) FILTER (WHERE tu.estado = 'presente')::int AS sesiones_realizadas,
            COUNT(tu.id) FILTER (WHERE tu.estado <> 'cancelado')::int AS sesiones_programadas
     FROM tratamientos t
     JOIN ordenes_derivacion o ON o.id = t.orden_id
     JOIN pacientes pa ON pa.id = o.paciente_id
     JOIN profesionales p ON p.id = t.profesional_id
     JOIN usuarios u ON u.id = p.usuario_id
     LEFT JOIN turnos tu ON tu.tratamiento_id = t.id
     WHERE t.id = $1
     GROUP BY t.id, o.id, pa.id, u.id`,
        [req.params.id],
    );
    if (rows.length === 0) {
        return res.status(404).json({ error: "Tratamiento no encontrado" });
    }
    const tratamiento = rows[0];

    if (req.usuario.rol === "kinesiologo") {
        const miId = await profesionalDelUsuario(req.usuario.id);
        if (miId !== tratamiento.profesional_id) {
            return res.status(403).json({ error: "Solo podés ver tus tratamientos" });
        }
    }

    const turnos = await pool.query(
        `SELECT id, numero_sesion, estado,
            to_char(inicio AT TIME ZONE $2, 'YYYY-MM-DD HH24:MI') AS inicio
     FROM turnos WHERE tratamiento_id = $1 ORDER BY numero_sesion`,
        [req.params.id, ZONA],
    );
    res.json({ ...tratamiento, turnos: turnos.rows });
});

module.exports = router;
