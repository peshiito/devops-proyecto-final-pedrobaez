const express = require("express");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { responderErrorDb } = require("../utils/errores-db");

const router = express.Router();

router.use(autenticar);

router.get("/especialidades", async (req, res) => {
    const { rows } = await pool.query("SELECT id, nombre FROM especialidades ORDER BY nombre");
    res.json(rows);
});

router.get("/coberturas", async (req, res) => {
    const { rows } = await pool.query(
        "SELECT id, nombre, tipo, requiere_autorizacion FROM coberturas WHERE activa ORDER BY nombre",
    );
    res.json(rows);
});

router.post("/coberturas", permitir("admin"), async (req, res) => {
    const { nombre, tipo, requiere_autorizacion = true } = req.body || {};

    if (!nombre || !tipo) {
        return res.status(400).json({ error: "nombre y tipo son obligatorios" });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO coberturas (nombre, tipo, requiere_autorizacion)
       VALUES ($1, $2, $3)
       RETURNING id, nombre, tipo, requiere_autorizacion`,
            [nombre, tipo, requiere_autorizacion],
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        if (!responderErrorDb(err, res)) throw err;
    }
});

module.exports = router;
