const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

function aMinutos(hora) {
    const [h, m] = hora.split(":").map(Number);
    return h * 60 + m;
}

function validarDisponibilidad(franjas) {
    if (!Array.isArray(franjas) || franjas.length === 0) {
        return "La disponibilidad debe tener al menos una franja horaria";
    }

    for (const f of franjas) {
        if (!Number.isInteger(f.dia_semana) || f.dia_semana < 1 || f.dia_semana > 6) {
            return "dia_semana debe ser un número de 1 (lunes) a 6 (sábado)";
        }
        if (!HORA_VALIDA.test(f.hora_inicio) || !HORA_VALIDA.test(f.hora_fin)) {
            return "Las horas deben tener formato HH:MM (ej: 08:30)";
        }
        if (aMinutos(f.hora_fin) <= aMinutos(f.hora_inicio)) {
            return "hora_fin debe ser posterior a hora_inicio";
        }
    }

    for (let i = 0; i < franjas.length; i++) {
        for (let j = i + 1; j < franjas.length; j++) {
            const a = franjas[i];
            const b = franjas[j];
            const mismoDia = a.dia_semana === b.dia_semana;
            const sePisan =
                aMinutos(a.hora_inicio) < aMinutos(b.hora_fin) && aMinutos(b.hora_inicio) < aMinutos(a.hora_fin);
            if (mismoDia && sePisan) {
                return `Hay franjas superpuestas el día ${a.dia_semana}`;
            }
        }
    }

    return null;
}

module.exports = { validarDisponibilidad, aMinutos };
