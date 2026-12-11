const { aMinutos } = require("./validaciones");

const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FECHA_VALIDA = /^\d{4}-\d{2}-\d{2}$/;

function diaSemana(fecha) {
    const [a, m, d] = fecha.split("-").map(Number);
    const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    return dia === 0 ? 7 : dia;
}
function sumarDias(fecha, dias) {
    const [a, m, d] = fecha.split("-").map(Number);
    const nueva = new Date(Date.UTC(a, m - 1, d + dias));
    return nueva.toISOString().slice(0, 10);
}
function validarHorarios(horarios) {
    if (!Array.isArray(horarios) || horarios.length === 0) {
        return "El plan debe tener al menos un día";
    }
    const dias = new Set();
    for (const h of horarios) {
        if (!Number.isInteger(h.dia_semana) || h.dia_semana < 1 || h.dia_semana > 6) {
            return "dia_semana debe ser un número de 1 (lunes) a 6 (sábado)";
        }
        if (!HORA_VALIDA.test(h.hora_inicio)) {
            return "hora_inicio debe tener formato HH:MM";
        }
        if (dias.has(h.dia_semana)) {
            return "No se puede repetir un día en el plan";
        }
        dias.add(h.dia_semana);
    }
    return null;
}

function validarContraAgenda(horarios, franjas, duracionMinutos) {
    for (const h of horarios) {
        const inicio = aMinutos(h.hora_inicio);
        const fin = inicio + duracionMinutos;
        const entra = franjas.some(
            f => f.dia_semana === h.dia_semana && inicio >= aMinutos(f.hora_inicio) && fin <= aMinutos(f.hora_fin),
        );
        if (!entra) {
            return `El profesional no atiende el día ${h.dia_semana} a las ${h.hora_inicio} (sesión de ${duracionMinutos} min)`;
        }
    }
    return null;
}

function planificarSesiones(fechaInicio, horarios, cantidad) {
    const horaPorDia = new Map(horarios.map(h => [h.dia_semana, h.hora_inicio]));
    const sesiones = [];
    let fecha = fechaInicio;

    for (let i = 0; i < 366 && sesiones.length < cantidad; i++) {
        const dia = diaSemana(fecha);
        if (horaPorDia.has(dia)) {
            sesiones.push({ numero: sesiones.length + 1, fecha, hora: horaPorDia.get(dia) });
        }
        fecha = sumarDias(fecha, 1);
    }
    return sesiones;
}

module.exports = {
    FECHA_VALIDA,
    diaSemana,
    sumarDias,
    validarHorarios,
    validarContraAgenda,
    planificarSesiones,
};
