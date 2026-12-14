const express = require("express");
const client = require("prom-client");

const registro = new client.Registry();

client.collectDefaultMetrics({ register: registro });

const peticionesTotales = new client.Counter({
    name: "http_requests_total",
    help: "Total de requests HTTP recibidos",
    labelNames: ["method", "route", "status"],
    registers: [registro],
});

const duracionPeticiones = new client.Histogram({
    name: "http_request_duration_seconds",
    help: "Duración de los requests HTTP en segundos",
    labelNames: ["method", "route", "status"],
    buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5],
    registers: [registro],
});

function nombreDeRuta(req) {
    if (req.route) return `${req.baseUrl}${req.route.path}`;
    if (req.baseUrl) return `${req.baseUrl}/*`;
    return "no_encontrada";
}

function medirPeticiones(req, res, next) {
    const terminar = duracionPeticiones.startTimer();
    res.on("finish", () => {
        const etiquetas = { method: req.method, route: nombreDeRuta(req), status: String(res.statusCode) };
        peticionesTotales.inc(etiquetas);
        terminar(etiquetas);
    });
    next();
}

const appMetricas = express();
appMetricas.get("/metrics", async (req, res) => {
    res.set("Content-Type", registro.contentType);
    res.end(await registro.metrics());
});

module.exports = { medirPeticiones, appMetricas };
