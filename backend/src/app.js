const express = require("express");
const helmet = require("helmet");
const { limiteGeneral } = require("./limites");
const { medirPeticiones } = require("./metricas");
const authRoutes = require("./routes/auth.routes");
const usuariosRoutes = require("./routes/usuarios.routes");
const catalogosRoutes = require("./routes/catalogos.routes");
const profesionalesRoutes = require("./routes/profesionales.routes");
const pacientesRoutes = require("./routes/pacientes.routes");
const tratamientosRoutes = require("./routes/tratamientos.routes");
const turnosRoutes = require("./routes/turnos.routes");
const evolucionesRoutes = require("./routes/evoluciones.routes");
const estudiosRoutes = require("./routes/estudios.routes");

const app = express();

// La API está detrás de Traefik (Ingress): así se toma la IP real del cliente
app.set("trust proxy", 1);

app.use(helmet());

// Límite de requests por IP (corrige las alertas de CodeQL)
app.use(limiteGeneral);

app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
});

// Mide cada request (para Prometheus)
app.use(medirPeticiones);

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        mensaje: "API de KinesioGest",
        version: process.env.APP_VERSION || "dev",
    });
});

// Ruta de salud: Kubernetes Health
app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

// Rutas de la API
app.use("/api/auth", authRoutes);
app.use("/api/usuarios", usuariosRoutes);
app.use("/api/catalogos", catalogosRoutes);
app.use("/api/profesionales", profesionalesRoutes);
app.use("/api/pacientes", pacientesRoutes);
app.use("/api/tratamientos", tratamientosRoutes);
app.use("/api/turnos", turnosRoutes);
app.use("/api/evoluciones", evolucionesRoutes);
app.use("/api/estudios", estudiosRoutes);

// Ruta no encontrada
app.use((req, res) => {
    res.status(404).json({ error: "Ruta no encontrada" });
});

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: "Error interno del servidor" });
});

module.exports = app;
