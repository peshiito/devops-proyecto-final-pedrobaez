const TIPOS_EVOLUCION = ["inicial", "seguimiento", "alta"];

function validarEvolucion({ tipo, texto, dolor_eva }) {
    if (!TIPOS_EVOLUCION.includes(tipo)) {
        return `tipo inválido; opciones: ${TIPOS_EVOLUCION.join(", ")}`;
    }
    if (dolor_eva !== undefined && dolor_eva !== null) {
        if (!Number.isInteger(dolor_eva) || dolor_eva < 0 || dolor_eva > 10) {
            return "dolor_eva debe ser un número entero de 0 a 10";
        }
    }
    const tieneTexto = typeof texto === "string" && texto.trim().length > 0;
    if (tipo !== "seguimiento" && !tieneTexto) {
        return `La evolución "${tipo}" requiere un texto (es un informe obligatorio)`;
    }
    if (!tieneTexto && (dolor_eva === undefined || dolor_eva === null)) {
        return "Cargá al menos el dolor (0 a 10) o una nota";
    }
    return null;
}

module.exports = { TIPOS_EVOLUCION, validarEvolucion };
