const express = require("express");
const multer = require("multer");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { esPacienteDelProfesional, pacienteDelUsuario } = require("../utils/accesos");
const { TIPOS_ESTUDIO, TAMANO_MAXIMO, validarArchivo } = require("../utils/archivos");

const router = express.Router();
router.use(autenticar);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: TAMANO_MAXIMO, files: 1 } });

function recibirArchivo(req, res, next) {
    upload.single("archivo")(req, res, err => {
        if (err) {
            const mensaje =
                err.code === "LIMIT_FILE_SIZE" ? "El archivo supera los 10 MB" : "Error al recibir el archivo";
            return res.status(400).json({ error: mensaje });
        }
        next();
    });
}

async function puedeAcceder(usuario, pacienteId, { paraSubir = false } = {}) {
    if (usuario.rol === "recepcion") return true;
    if (usuario.rol === "kinesiologo") return esPacienteDelProfesional(pacienteId, usuario.id);
    if (usuario.rol === "paciente" && !paraSubir) {
        return (await pacienteDelUsuario(usuario.id)) === Number(pacienteId);
    }
    return false;
}

router.get("/", async (req, res) => {
    let pacienteId = Number(req.query.paciente_id);
    if (req.usuario.rol === "paciente") {
        pacienteId = await pacienteDelUsuario(req.usuario.id);
    }
    if (!pacienteId) {
        return res.status(400).json({ error: "paciente_id es obligatorio" });
    }
    if (!(await puedeAcceder(req.usuario, pacienteId))) {
        return res.status(403).json({ error: "No tenés acceso a los estudios de este paciente" });
    }

    const { rows } = await pool.query(
        `SELECT e.id, e.tipo, e.fecha, e.nombre_archivo, e.tipo_mime, e.tamano_bytes, e.creado_en,
            u.nombre AS subido_por
     FROM estudios e
     JOIN usuarios u ON u.id = e.subido_por
     WHERE e.paciente_id = $1
     ORDER BY e.fecha DESC, e.id DESC`,
        [pacienteId],
    );
    res.json(rows);
});

router.post("/", permitir("recepcion", "kinesiologo"), recibirArchivo, async (req, res) => {
    const { paciente_id, tipo, fecha } = req.body || {};

    if (!req.file || !paciente_id || !tipo) {
        return res.status(400).json({ error: "archivo, paciente_id y tipo son obligatorios" });
    }
    if (!TIPOS_ESTUDIO.includes(tipo)) {
        return res.status(400).json({ error: `tipo inválido; opciones: ${TIPOS_ESTUDIO.join(", ")}` });
    }
    const errorArchivo = validarArchivo(req.file.buffer, req.file.mimetype);
    if (errorArchivo) {
        return res.status(400).json({ error: errorArchivo });
    }
    if (!(await puedeAcceder(req.usuario, paciente_id, { paraSubir: true }))) {
        return res.status(403).json({ error: "No podés subir estudios a este paciente" });
    }

    try {
        const { rows } = await pool.query(
            `INSERT INTO estudios (paciente_id, tipo, fecha, nombre_archivo, tipo_mime, tamano_bytes, contenido, subido_por)
       VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4, $5, $6, $7, $8)
       RETURNING id, tipo, fecha, nombre_archivo, tamano_bytes`,
            [
                paciente_id,
                tipo,
                fecha || null,
                req.file.originalname.slice(0, 255),
                req.file.mimetype,
                req.file.size,
                req.file.buffer,
                req.usuario.id,
            ],
        );
        res.status(201).json(rows[0]);
    } catch (err) {
        if (err.code === "23503") {
            return res.status(404).json({ error: "Paciente no encontrado" });
        }
        throw err;
    }
});

router.get("/:id/descarga", async (req, res) => {
    const { rows } = await pool.query(
        "SELECT paciente_id, nombre_archivo, tipo_mime, contenido FROM estudios WHERE id = $1",
        [req.params.id],
    );
    if (rows.length === 0) {
        return res.status(404).json({ error: "Estudio no encontrado" });
    }
    const estudio = rows[0];
    if (!(await puedeAcceder(req.usuario, estudio.paciente_id))) {
        return res.status(403).json({ error: "No tenés acceso a este estudio" });
    }

    res.setHeader("Content-Type", estudio.tipo_mime);
    res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(estudio.nombre_archivo)}`);
    res.send(estudio.contenido);
});

router.delete("/:id", permitir("recepcion"), async (req, res) => {
    const { rowCount } = await pool.query("DELETE FROM estudios WHERE id = $1", [req.params.id]);
    if (rowCount === 0) {
        return res.status(404).json({ error: "Estudio no encontrado" });
    }
    res.status(204).end();
});

module.exports = router;
