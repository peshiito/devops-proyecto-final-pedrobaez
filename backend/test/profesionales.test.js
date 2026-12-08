process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const { validarDisponibilidad } = require("../src/utils/validaciones");

const tokenDe = rol => jwt.sign({ id: 1, nombre: "Test", rol }, process.env.JWT_SECRET, { expiresIn: "1h" });

describe("Permisos de profesionales", () => {
    test("recepción NO puede dar de alta profesionales (403)", async () => {
        const res = await request(app)
            .post("/api/profesionales")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`)
            .send({});
        expect(res.statusCode).toBe(403);
    });

    test("un kinesiólogo NO puede ver la lista de profesionales (403)", async () => {
        const res = await request(app)
            .get("/api/profesionales")
            .set("Authorization", `Bearer ${tokenDe("kinesiologo")}`);
        expect(res.statusCode).toBe(403);
    });

    test("alta sin matrícula responde 400", async () => {
        const res = await request(app)
            .post("/api/profesionales")
            .set("Authorization", `Bearer ${tokenDe("admin")}`)
            .send({ nombre: "Ana", email: "ana@k.com", password: "12345678", especialidades: [1] });
        expect(res.statusCode).toBe(400);
        expect(res.body.error).toMatch(/matrícula/);
    });

    test("alta sin especialidades responde 400", async () => {
        const res = await request(app)
            .post("/api/profesionales")
            .set("Authorization", `Bearer ${tokenDe("admin")}`)
            .send({ nombre: "Ana", email: "ana@k.com", password: "12345678", matricula_nacional: "MN1" });
        expect(res.statusCode).toBe(400);
    });

    test("cargar agenda con franjas superpuestas responde 400", async () => {
        const res = await request(app)
            .put("/api/profesionales/1/disponibilidad")
            .set("Authorization", `Bearer ${tokenDe("admin")}`)
            .send({
                franjas: [
                    { dia_semana: 1, hora_inicio: "08:00", hora_fin: "13:00" },
                    { dia_semana: 1, hora_inicio: "12:00", hora_fin: "18:00" },
                ],
            });
        expect(res.statusCode).toBe(400);
    });
});

describe("Validación de la agenda semanal", () => {
    test("una agenda correcta no devuelve error", () => {
        const error = validarDisponibilidad([
            { dia_semana: 1, hora_inicio: "08:00", hora_fin: "13:00" },
            { dia_semana: 1, hora_inicio: "14:00", hora_fin: "18:00" },
            { dia_semana: 3, hora_inicio: "08:00", hora_fin: "13:00" },
        ]);
        expect(error).toBeNull();
    });

    test("franjas pegadas (13:00 a 13:00) se permiten", () => {
        const error = validarDisponibilidad([
            { dia_semana: 2, hora_inicio: "08:00", hora_fin: "13:00" },
            { dia_semana: 2, hora_inicio: "13:00", hora_fin: "17:00" },
        ]);
        expect(error).toBeNull();
    });

    test("el domingo (7) no es un día válido", () => {
        const error = validarDisponibilidad([{ dia_semana: 7, hora_inicio: "08:00", hora_fin: "12:00" }]);
        expect(error).toMatch(/dia_semana/);
    });

    test("la hora de fin debe ser posterior a la de inicio", () => {
        const error = validarDisponibilidad([{ dia_semana: 1, hora_inicio: "13:00", hora_fin: "08:00" }]);
        expect(error).toMatch(/posterior/);
    });

    test("una hora mal escrita es rechazada", () => {
        const error = validarDisponibilidad([{ dia_semana: 1, hora_inicio: "8hs", hora_fin: "12:00" }]);
        expect(error).toMatch(/HH:MM/);
    });
});
