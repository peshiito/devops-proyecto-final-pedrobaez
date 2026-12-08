const bcrypt = require("bcryptjs");
const pool = require("../src/db");

async function crearAdmin() {
    const email = process.env.ADMIN_EMAIL;
    const password = process.env.ADMIN_PASSWORD;

    if (!email || !password) {
        throw new Error("Faltan ADMIN_EMAIL o ADMIN_PASSWORD en las variables de entorno");
    }

    const existe = await pool.query("SELECT id FROM usuarios WHERE email = $1", [email.toLowerCase()]);
    if (existe.rows.length > 0) {
        console.log("El admin ya existe, no se hace nada");
    } else {
        const hash = await bcrypt.hash(password, 10);
        await pool.query("INSERT INTO usuarios (nombre, email, password_hash, rol) VALUES ($1, $2, $3, 'admin')", [
            "Administrador",
            email.toLowerCase(),
            hash,
        ]);
        console.log(`Admin creado: ${email}`);
    }
    await pool.end();
}

crearAdmin().catch(err => {
    console.error("Error creando el admin:", err.message);
    process.exit(1);
});
