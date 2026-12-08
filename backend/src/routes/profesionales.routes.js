const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { validarDisponibilidad } = require("../utils/validaciones");
const { responderErrorDb } = require("../utils/errores-db");

const router = express.Router();

router.use(autenticar);

router.get("/", permitir("admin", "recepcion"), async (req, res) => {
    const { rows } = await pool.query(`
    SELECT p.id, u.nombre, u.email, u.activo,
           p.matricula_nacional, p.matricula_provincial, p.telefono, p.cupo_simultaneo,
           COALESCE(
             json_agg(e.nombre ORDER BY e.nombre) FILTER (WHERE e.id IS NOT NULL),
             '[]'
           ) AS especialidades
    FROM profesionales p
    JOIN usuarios u ON u.id = p.usuario_id
    LEFT JOIN profesional_especialidades pe ON pe.profesional_id = p.id
    LEFT JOIN especialidades e ON e.id = pe.especialidad_id
    GROUP BY p.id, u.id
    ORDER BY u.nombre
  `);
    res.json(rows);
});

router.post("/", permitir("admin"), async (req, res) => {
    const {
        nombre,
        email,
        password,
        matricula_nacional,
        matricula_provincial,
        telefono,
        cupo_simultaneo = 3,
        especialidades,
    } = req.body || {};

    if (!nombre || !email || !password) {
        return res.status(400).json({ error: "nombre, email y password son obligatorios" });
    }
    if (password.length < 8) {
        return res.status(400).json({ error: "La contraseña debe tener al menos 8 caracteres" });
    }
    if (!matricula_nacional && !matricula_provincial) {
        return res.status(400).json({ error: "Debe tener al menos una matrícula (nacional o provincial)" });
    }
    if (!Array.isArray(especialidades) || especialidades.length === 0) {
        return res.status(400).json({ error: "Debe tener al menos una especialidad (lista de ids)" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const usuario = await client.query(
            `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, 'kinesiologo') RETURNING id`,
            [nombre, email.toLowerCase(), passwordHash],
        );

        const profesional = await client.query(
            `INSERT INTO profesionales (usuario_id, matricula_nacional, matricula_provincial, telefono, cupo_simultaneo)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
            [
                usuario.rows[0].id,
                matricula_nacional || null,
                matricula_provincial || null,
                telefono || null,
                cupo_simultaneo,
            ],
        );
        const profesionalId = profesional.rows[0].id;

        for (const especialidadId of especialidades) {
            await client.query(
                "INSERT INTO profesional_especialidades (profesional_id, especialidad_id) VALUES ($1, $2)",
                [profesionalId, especialidadId],
            );
        }

        await client.query("COMMIT");
        res.status(201).json({ id: profesionalId, nombre, email: email.toLowerCase(), especialidades });
    } catch (err) {
        await client.query("ROLLBACK");
        if (!responderErrorDb(err, res)) throw err;
    } finally {
        client.release();
    }
});

router.get("/:id/disponibilidad", permitir("admin", "recepcion", "kinesiologo"), async (req, res) => {
    const { rows } = await pool.query(
        `SELECT dia_semana, to_char(hora_inicio, 'HH24:MI') AS hora_inicio, to_char(hora_fin, 'HH24:MI') AS hora_fin
     FROM disponibilidades
     WHERE profesional_id = $1
     ORDER BY dia_semana, hora_inicio`,
        [req.params.id],
    );
    res.json(rows);
});

router.put("/:id/disponibilidad", permitir("admin"), async (req, res) => {
    const franjas = req.body?.franjas;
    const error = validarDisponibilidad(franjas);
    if (error) {
        return res.status(400).json({ error });
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query("DELETE FROM disponibilidades WHERE profesional_id = $1", [req.params.id]);
        for (const f of franjas) {
            await client.query(
                `INSERT INTO disponibilidades (profesional_id, dia_semana, hora_inicio, hora_fin)
         VALUES ($1, $2, $3, $4)`,
                [req.params.id, f.dia_semana, f.hora_inicio, f.hora_fin],
            );
        }
        await client.query("COMMIT");
        res.json({ profesional_id: Number(req.params.id), franjas });
    } catch (err) {
        await client.query("ROLLBACK");
        if (!responderErrorDb(err, res)) throw err;
    } finally {
        client.release();
    }
});

module.exports = router;
