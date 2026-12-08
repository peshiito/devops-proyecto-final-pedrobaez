const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");

const router = express.Router();

router.use(autenticar, permitir("admin"));

const ROLES_PERSONAL = ["admin", "recepcion", "kinesiologo"];

router.get("/", async (req, res) => {
    const { rows } = await pool.query(
        "SELECT id, nombre, email, rol, activo, creado_en FROM usuarios WHERE rol <> 'paciente' ORDER BY id",
    );
    res.json(rows);
});

router.post("/", async (req, res) => {
    const { nombre, email, password, rol } = req.body || {};

    if (!nombre || !email || !password || !rol) {
        return res.status(400).json({ error: "nombre, email, password y rol son obligatorios" });
    }
    if (!ROLES_PERSONAL.includes(rol)) {
        return res.status(400).json({ error: `rol inválido; opciones: ${ROLES_PERSONAL.join(", ")}` });
    }
    if (password.length < 8) {
        return res.status(400).json({ error: "La contraseña debe tener al menos 8 caracteres" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    try {
        const { rows } = await pool.query(
            `INSERT INTO usuarios (nombre, email, password_hash, rol)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nombre, email, rol`,
            [nombre, email.toLowerCase(), passwordHash, rol],
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({ error: "Ya existe un usuario con ese email" });
        }
        throw err;
    }
});

module.exports = router;
