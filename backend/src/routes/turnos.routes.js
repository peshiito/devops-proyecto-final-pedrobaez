const express = require("express");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { profesionalDelUsuario, pacienteDelUsuario } = require("../utils/accesos");
const { FECHA_VALIDA } = require("../utils/planificador");

const router = express.Router();
router.use(autenticar);

const ZONA = process.env.ZONA_HORARIA || "America/Argentina/Buenos_Aires";

router.get("/", async (req, res) => {
    const { desde, hasta } = req.query;
    if ((desde && !FECHA_VALIDA.test(desde)) || (hasta && !FECHA_VALIDA.test(hasta))) {
        return res.status(400).json({ error: "desde y hasta deben tener formato YYYY-MM-DD" });
    }

    let profesionalId = req.query.profesional_id ? Number(req.query.profesional_id) : null;
    let pacienteId = null;

    if (req.usuario.rol === "kinesiologo") {
        profesionalId = await profesionalDelUsuario(req.usuario.id);
    }
    if (req.usuario.rol === "paciente") {
        pacienteId = await pacienteDelUsuario(req.usuario.id);
        if (!pacienteId) {
            return res.json([]);
        }
    }

    const { rows } = await pool.query(
        `SELECT tu.id, tu.numero_sesion,
            COALESCE(o.sesiones_autorizadas, o.sesiones_indicadas) AS total_sesiones, tu.estado,
            to_char(tu.inicio AT TIME ZONE $5, 'YYYY-MM-DD HH24:MI') AS inicio,
            to_char(tu.fin AT TIME ZONE $5, 'HH24:MI') AS fin,
            pa.nombre || ' ' || pa.apellido AS paciente,
            u.nombre AS profesional,
            tu.tratamiento_id
     FROM turnos tu
     JOIN tratamientos t ON t.id = tu.tratamiento_id
     JOIN ordenes_derivacion o ON o.id = t.orden_id
     JOIN pacientes pa ON pa.id = o.paciente_id
     JOIN profesionales p ON p.id = tu.profesional_id
     JOIN usuarios u ON u.id = p.usuario_id
     WHERE ($1::date IS NULL OR tu.inicio >= ($1::date::timestamp AT TIME ZONE $5))
       AND ($2::date IS NULL OR tu.inicio <  (($2::date + 1)::timestamp AT TIME ZONE $5))
       AND ($3::int IS NULL OR tu.profesional_id = $3)
       AND ($4::int IS NULL OR pa.id = $4)
     ORDER BY tu.inicio`,
        [desde || null, hasta || null, profesionalId, pacienteId, ZONA],
    );
    res.json(rows);
});

router.patch("/:id/checkin", permitir("recepcion"), async (req, res) => {
    const { rows } = await pool.query(
        `UPDATE turnos
     SET estado = 'presente', checkin_en = NOW(), checkin_por = $2
     WHERE id = $1 AND estado IN ('pendiente', 'confirmado')
     RETURNING id, numero_sesion, estado, checkin_en`,
        [req.params.id, req.usuario.id],
    );
    if (rows.length === 0) {
        return res.status(409).json({ error: "El turno no existe o ya no está pendiente" });
    }
    res.json(rows[0]);
});

router.patch("/:id/estado", permitir("recepcion"), async (req, res) => {
    const { estado } = req.body || {};
    const permitidos = ["confirmado", "ausente", "cancelado"];
    if (!permitidos.includes(estado)) {
        return res.status(400).json({ error: `estado inválido; opciones: ${permitidos.join(", ")}` });
    }

    const { rows } = await pool.query(
        `UPDATE turnos SET estado = $2
     WHERE id = $1 AND estado IN ('pendiente', 'confirmado')
     RETURNING id, numero_sesion, estado`,
        [req.params.id, estado],
    );
    if (rows.length === 0) {
        return res.status(409).json({ error: "El turno no existe o ya no se puede modificar" });
    }
    res.json(rows[0]);
});

module.exports = router;
