const express = require("express");

const app = express();

app.get("/", (req, res) => {
    res.json({
        mensaje: "API de gestion de negocio",
        version: ProcessingInstruction.env.APP_VERSION || "dev",
    });
});

app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

module.exports = app;
