// Traduce errores de PostgreSQL a respuestas HTTP claras
function responderErrorDb(err, res) {
    if (err.code === "23505") {
        return res
            .status(409)
            .json({ error: "Ya existe un registro con esos datos (por ejemplo, email, matrícula o nombre repetido)" });
    }
    if (err.code === "23503") {
        return res
            .status(400)
            .json({ error: "Alguno de los datos relacionados no existe (por ejemplo, una especialidad)" });
    }
    if (err.code === "23514") {
        return res.status(400).json({ error: "Algún dato no cumple las reglas (por ejemplo, el cupo)" });
    }
    return null;
}

module.exports = { responderErrorDb };
