const pool = require("../db");

async function profesionalDelUsuario(usuarioId) {
    const { rows } = await pool.query("SELECT id FROM profesionales WHERE usuario_id = $1", [usuarioId]);
    return rows[0]?.id ?? null;
}

async function pacienteDelUsuario(usuarioId) {
    const { rows } = await pool.query("SELECT id FROM pacientes WHERE usuario_id = $1", [usuarioId]);
    return rows[0]?.id ?? null;
}

async function esPacienteDelProfesional(pacienteId, usuarioId) {
    const { rows } = await pool.query(
        `SELECT 1
     FROM tratamientos t
     JOIN ordenes_derivacion o ON o.id = t.orden_id
     JOIN profesionales p ON p.id = t.profesional_id
     WHERE o.paciente_id = $1 AND p.usuario_id = $2
     LIMIT 1`,
        [pacienteId, usuarioId],
    );
    return rows.length > 0;
}

module.exports = { profesionalDelUsuario, pacienteDelUsuario, esPacienteDelProfesional };
