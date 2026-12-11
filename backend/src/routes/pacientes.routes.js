const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { responderErrorDb } = require("../utils/errores-db");
const { esPacienteDelProfesional } = require("../utils/accesos");
const { FECHA_VALIDA } = require("../utils/planificador");

const router = express.Router();
router.use(autenticar);

router.post("/", permitir("recepcion", "admin"), async (req, res) => {
    const { nombre, apellido, dni, fecha_nacimiento, telefono, email, cobertura_id, numero_afiliado, acceso } =
        req.body || {};

    if (!nombre || !apellido || !dni) {
        return res.status(400).json({ error: "nombre, apellido y dni son obligatorios" });
    }
    if (acceso && (!acceso.email || !acceso.password || acceso.password.length < 8)) {
        return res
            .status(400)
            .json({ error: "El acceso al portal necesita email y una contraseña de al menos 8 caracteres" });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        let usuarioId = null;
        if (acceso) {
            const hash = await bcrypt.hash(acceso.password, 10);
            const usuario = await client.query(
                `INSERT INTO usuarios (nombre, email, password_hash, rol)
         VALUES ($1, $2, $3, 'paciente') RETURNING id`,
                [`${nombre} ${apellido}`, acceso.email.toLowerCase(), hash],
            );
            usuarioId = usuario.rows[0].id;
        }

        const { rows } = await client.query(
            `INSERT INTO pacientes
         (nombre, apellido, dni, fecha_nacimiento, telefono, email, cobertura_id, numero_afiliado, usuario_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, nombre, apellido, dni, cobertura_id, numero_afiliado, usuario_id`,
            [
                nombre,
                apellido,
                dni,
                fecha_nacimiento || null,
                telefono || null,
                email || null,
                cobertura_id || null,
                numero_afiliado || null,
                usuarioId,
            ],
        );

        await client.query("COMMIT");
        res.status(201).json({ ...rows[0], tiene_acceso_portal: usuarioId !== null });
    } catch (err) {
        await client.query("ROLLBACK");
        if (!responderErrorDb(err, res)) throw err;
    } finally {
        client.release();
    }
});

router.get("/", permitir("recepcion", "admin", "kinesiologo"), async (req, res) => {
    const buscar = req.query.buscar ? `%${req.query.buscar}%` : "%";
    const soloMios = req.usuario.rol === "kinesiologo";

    const { rows } = await pool.query(
        `SELECT pa.id, pa.nombre, pa.apellido, pa.dni, pa.telefono,
            c.nombre AS cobertura, pa.numero_afiliado
     FROM pacientes pa
     LEFT JOIN coberturas c ON c.id = pa.cobertura_id
     WHERE (pa.nombre ILIKE $1 OR pa.apellido ILIKE $1 OR pa.dni ILIKE $1)
       AND (
         $2 = FALSE OR EXISTS (
           SELECT 1 FROM tratamientos t
           JOIN ordenes_derivacion o ON o.id = t.orden_id
           JOIN profesionales p ON p.id = t.profesional_id
           WHERE o.paciente_id = pa.id AND p.usuario_id = $3
         )
       )
     ORDER BY pa.apellido, pa.nombre`,
        [buscar, soloMios, req.usuario.id],
    );
    res.json(rows);
});

router.get("/:id", permitir("recepcion", "admin", "kinesiologo"), async (req, res) => {
    if (req.usuario.rol === "kinesiologo" && !(await esPacienteDelProfesional(req.params.id, req.usuario.id))) {
        return res.status(403).json({ error: "Solo podés ver a tus pacientes" });
    }

    const { rows } = await pool.query(
        `SELECT pa.*, c.nombre AS cobertura
     FROM pacientes pa
     LEFT JOIN coberturas c ON c.id = pa.cobertura_id
     WHERE pa.id = $1`,
        [req.params.id],
    );
    if (rows.length === 0) {
        return res.status(404).json({ error: "Paciente no encontrado" });
    }
    res.json(rows[0]);
});

router.post("/:id/ordenes", permitir("recepcion"), async (req, res) => {
    const {
        medico_derivante,
        matricula_derivante,
        especialidad_medico,
        diagnostico,
        sesiones_indicadas,
        fecha_emision,
        numero_autorizacion,
        sesiones_autorizadas,
    } = req.body || {};

    if (!medico_derivante || !matricula_derivante || !diagnostico || !sesiones_indicadas || !fecha_emision) {
        return res.status(400).json({
            error: "medico_derivante, matricula_derivante, diagnostico, sesiones_indicadas y fecha_emision son obligatorios",
        });
    }
    if (!FECHA_VALIDA.test(fecha_emision)) {
        return res.status(400).json({ error: "fecha_emision debe tener formato YYYY-MM-DD" });
    }
    if (sesiones_autorizadas && sesiones_autorizadas > sesiones_indicadas) {
        return res.status(400).json({ error: "Las sesiones autorizadas no pueden superar a las indicadas" });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO ordenes_derivacion
         (paciente_id, medico_derivante, matricula_derivante, especialidad_medico, diagnostico,
          sesiones_indicadas, fecha_emision, numero_autorizacion, sesiones_autorizadas, cargada_por)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
            [
                req.params.id,
                medico_derivante,
                matricula_derivante,
                especialidad_medico || null,
                diagnostico,
                sesiones_indicadas,
                fecha_emision,
                numero_autorizacion || null,
                sesiones_autorizadas || null,
                req.usuario.id,
            ],
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        if (!responderErrorDb(err, res)) throw err;
    }
});

router.get("/:id/ordenes", permitir("recepcion", "admin", "kinesiologo"), async (req, res) => {
    if (req.usuario.rol === "kinesiologo" && !(await esPacienteDelProfesional(req.params.id, req.usuario.id))) {
        return res.status(403).json({ error: "Solo podés ver a tus pacientes" });
    }

    const { rows } = await pool.query(
        `SELECT o.id, o.medico_derivante, o.diagnostico, o.sesiones_indicadas, o.sesiones_autorizadas,
            o.fecha_emision, o.numero_autorizacion,
            t.id AS tratamiento_id, t.estado AS estado_tratamiento
     FROM ordenes_derivacion o
     LEFT JOIN tratamientos t ON t.orden_id = o.id
     WHERE o.paciente_id = $1
     ORDER BY o.fecha_emision DESC`,
        [req.params.id],
    );
    res.json(rows);
});

module.exports = router;
