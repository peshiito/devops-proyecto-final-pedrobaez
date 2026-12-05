const fs = require("fs");
const path = require("path");
const pool = require("../src/db");

async function migrar() {
    const sql = fs.readFileSync(path.join(__dirname, "../db/schema.sql"), "utf8");
    await pool.query(sql);
    console.log("Tablas creadas o ya existentes");
    await pool.end();
}

migrar().catch(err => {
    console.error("Error en la migración:", err.message);
    process.exit(1);
});
