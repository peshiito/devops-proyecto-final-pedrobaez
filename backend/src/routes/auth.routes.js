const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db");
const { autenticar } = require("../middlewares/auth");
const { limiteLogin } = require("../limites");

const router = express.Router();

router.post("/login", limiteLogin, async (req, res) => {
    const { email, password } = req.body || {};

    if (!email || !password) {
        return res.status(400).json({ error: "Email y contraseña son obligatorios" });
    }

    const { rows } = await pool.query(
        "SELECT id, nombre, email, password_hash, rol, activo FROM usuarios WHERE email = $1",
        [email.toLowerCase()],
    );
    const usuario = rows[0];

    const valido = usuario && usuario.activo && (await bcrypt.compare(password, usuario.password_hash));
    if (!valido) {
        return res.status(401).json({ error: "Credenciales inválidas" });
    }

    const token = jwt.sign({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || "8h",
    });

    res.json({
        token,
        usuario: { id: usuario.id, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol },
    });
});

// GET /api/auth/me -> devuelve los datos del usuario logueado
router.get("/me", autenticar, (req, res) => {
    res.json({ usuario: req.usuario });
});

module.exports = router;
