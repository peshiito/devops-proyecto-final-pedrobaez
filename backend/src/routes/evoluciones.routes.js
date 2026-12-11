const express = require("express");
const pool = require("../db");
const { autenticar, permitir } = require("../middlewares/auth");
const { profesionalDelUsuario } = require("../utils/accesos");
const { validarEvolucion } = require("../utils/evoluciones");

const router = express.Router();

router.use(autenticar, permitir("kinesiologo"));

router.post("/", async (req, res) => {
    const { tratamiento_id, turno_id, tipo, texto, dolor_eva } = req.body || {};

    if (!tratamiento_id) {
        return res.status(400).json({ error: "tratamiento_id es obligatorio" });
    }
    const error = validarEvolucion({ tipo, texto, dolor_eva });
    if (error) {
        return res.status(400).json({ error });
    }

    const miProfesionalId = await profesionalDelUsuario(req.usuario.id);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const trat = await client.query(
            "SELECT id, profesional_id, estado FROM tratamientos WHERE id = $1 FOR UPDATE",
            [tratamiento_id],
        );
        if (trat.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(404).json({ error: "Tratamiento no encontrado" });
        }
        if (trat.rows[0].profesional_id !== miProfesionalId) {
            await client.query("ROLLBACK");
            return res.status(403).json({ error: "Solo podés cargar evoluciones de tus tratamientos" });
        }
        if (trat.rows[0].estado !== "activo") {
            await client.query("ROLLBACK");
            return res.status(409).json({ error: "El tratamiento ya no está activo" });
        }

        if (tipo !== "inicial") {
            const inicial = await client.query(
                "SELECT 1 FROM evoluciones WHERE tratamiento_id = $1 AND tipo = 'inicial'",
                [tratamiento_id],
            );
            if (inicial.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(409).json({ error: "Primero hay que cargar la evaluación inicial" });
            }
        }

        if (turno_id) {
            const turno = await client.query("SELECT 1 FROM turnos WHERE id = $1 AND tratamiento_id = $2", [
                turno_id,
                tratamiento_id,
            ]);
            if (turno.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ error: "El turno no pertenece a este tratamiento" });
            }
        }

        const { rows } = await client.query(
            `INSERT INTO evoluciones (tratamiento_id, turno_id, profesional_id, tipo, texto, dolor_eva)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, tipo, texto, dolor_eva, creado_en`,
            [tratamiento_id, turno_id || null, miProfesionalId, tipo, texto?.trim() || null, dolor_eva ?? null],
        );

        let turnosCancelados = 0;
        if (tipo === "alta") {
            await client.query("UPDATE tratamientos SET estado = 'finalizado' WHERE id = $1", [tratamiento_id]);
            const cancelados = await client.query(
                `UPDATE turnos SET estado = 'cancelado'
         WHERE tratamiento_id = $1 AND estado IN ('pendiente', 'confirmado') AND inicio > NOW()`,
                [tratamiento_id],
            );
            turnosCancelados = cancelados.rowCount;
        }

        await client.query("COMMIT");
        res.status(201).json({
            ...rows[0],
            ...(tipo === "alta" && { tratamiento_finalizado: true, turnos_cancelados: turnosCancelados }),
        });
    } catch (err) {
        await client.query("ROLLBACK");
        if (err.code === "23505") {
            return res.status(409).json({
                error: "Ya existe esa evolución (informe inicial o de alta repetido, o el turno ya tiene evolución)",
            });
        }
        throw err;
    } finally {
        client.release();
    }
});

router.get("/", async (req, res) => {
    const tratamientoId = Number(req.query.tratamiento_id);
    if (!tratamientoId) {
        return res.status(400).json({ error: "tratamiento_id es obligatorio" });
    }

    const miProfesionalId = await profesionalDelUsuario(req.usuario.id);
    const trat = await pool.query("SELECT profesional_id FROM tratamientos WHERE id = $1", [tratamientoId]);
    if (trat.rows.length === 0) {
        return res.status(404).json({ error: "Tratamiento no encontrado" });
    }
    if (trat.rows[0].profesional_id !== miProfesionalId) {
        return res.status(403).json({ error: "Solo podés ver tus tratamientos" });
    }

    const { rows } = await pool.query(
        `SELECT e.id, e.tipo, e.texto, e.dolor_eva, e.creado_en, t.numero_sesion
     FROM evoluciones e
     LEFT JOIN turnos t ON t.id = e.turno_id
     WHERE e.tratamiento_id = $1
     ORDER BY e.creado_en`,
        [tratamientoId],
    );
    res.json(rows);
});

module.exports = router;
