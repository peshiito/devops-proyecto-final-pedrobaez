const fs = require("fs");
const path = require("path");
const pool = require("../src/db");

async function cargarCatalogos() {
    const sql = fs.readFileSync(path.join(__dirname, "../db/catalogos.sql"), "utf8");
    await pool.query(sql);
    console.log("Catálogos cargados (especialidades y coberturas)");
    await pool.end();
}

cargarCatalogos().catch(err => {
    console.error("Error cargando catálogos:", err.message);
    process.exit(1);
});
