const express = require("express");
const authRoutes = require("./routes/auth.routes");
const usuariosRoutes = require("./routes/usuarios.routes");
const catalogosRoutes = require("./routes/catalogos.routes");
const profesionalesRoutes = require("./routes/profesionales.routes");

const app = express();

app.use(express.json());

// Ruta principal
app.get("/", (req, res) => {
    res.json({
        mensaje: "API de KinesioGest",
        version: process.env.APP_VERSION || "dev",
    });
});

// Ruta de salud: Kubernetes la usa para saber si la app está viva
app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

// Rutas de la API
app.use("/api/auth", authRoutes);
app.use("/api/usuarios", usuariosRoutes);
app.use("/api/catalogos", catalogosRoutes);
app.use("/api/profesionales", profesionalesRoutes);

// Ruta no encontrada
app.use((req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
});

module.exports = app;
