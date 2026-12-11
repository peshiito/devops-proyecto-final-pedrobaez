const { diaSemana, validarHorarios, validarContraAgenda, planificarSesiones } = require("../src/utils/planificador");

describe("Día de la semana", () => {
    test("el 14/12/2026 es lunes (1)", () => {
        expect(diaSemana("2026-12-14")).toBe(1);
    });
    test("el 20/12/2026 es domingo (7)", () => {
        expect(diaSemana("2026-12-20")).toBe(7);
    });
});

describe("Generación de sesiones", () => {
    const lunMieVie = [
        { dia_semana: 1, hora_inicio: "10:00" },
        { dia_semana: 3, hora_inicio: "10:00" },
        { dia_semana: 5, hora_inicio: "18:00" },
    ];

    test("12 sesiones lunes/miércoles/viernes generan 12 turnos en 4 semanas", () => {
        const sesiones = planificarSesiones("2026-12-14", lunMieVie, 12);
        expect(sesiones).toHaveLength(12);
        expect(sesiones[0]).toEqual({ numero: 1, fecha: "2026-12-14", hora: "10:00" });
        expect(sesiones[2]).toEqual({ numero: 3, fecha: "2026-12-18", hora: "18:00" });
        expect(sesiones[11].fecha).toBe("2027-01-08");
    });

    test("todas las sesiones caen en los días elegidos", () => {
        const sesiones = planificarSesiones("2026-12-14", lunMieVie, 12);
        sesiones.forEach(s => expect([1, 3, 5]).toContain(diaSemana(s.fecha)));
    });

    test("si la fecha de inicio es domingo, arranca el próximo día elegido", () => {
        const sesiones = planificarSesiones("2026-12-20", [{ dia_semana: 2, hora_inicio: "09:00" }], 2);
        expect(sesiones.map(s => s.fecha)).toEqual(["2026-12-22", "2026-12-29"]);
    });
});

describe("Validación del plan semanal", () => {
    test("no se puede repetir un día", () => {
        const error = validarHorarios([
            { dia_semana: 1, hora_inicio: "10:00" },
            { dia_semana: 1, hora_inicio: "15:00" },
        ]);
        expect(error).toMatch(/repetir/);
    });

    test("un plan vacío es rechazado", () => {
        expect(validarHorarios([])).not.toBeNull();
    });
});

describe("Plan contra la agenda del profesional", () => {
    const agenda = [
        { dia_semana: 1, hora_inicio: "08:00", hora_fin: "13:00" },
        { dia_semana: 5, hora_inicio: "14:00", hora_fin: "20:00" },
    ];

    test("un horario dentro de la agenda es válido", () => {
        expect(validarContraAgenda([{ dia_semana: 1, hora_inicio: "10:00" }], agenda, 45)).toBeNull();
    });

    test("un día que el profesional no atiende es rechazado", () => {
        expect(validarContraAgenda([{ dia_semana: 2, hora_inicio: "10:00" }], agenda, 45)).toMatch(/no atiende/);
    });

    test("una sesión que termina después del horario es rechazada (12:30 + 45 min > 13:00)", () => {
        expect(validarContraAgenda([{ dia_semana: 1, hora_inicio: "12:30" }], agenda, 45)).not.toBeNull();
    });
});
