process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");

const tokenDe = rol => jwt.sign({ id: 1, nombre: "Test", rol }, process.env.JWT_SECRET, { expiresIn: "1h" });

describe("Reglas de turnos y tratamientos", () => {
    test("un PACIENTE no puede crear un tratamiento ni sacar turnos (403)", async () => {
        const res = await request(app)
            .post("/api/tratamientos")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`)
            .send({});
        expect(res.statusCode).toBe(403);
    });

    test("un KINESIÓLOGO no puede crear un tratamiento (403)", async () => {
        const res = await request(app)
            .post("/api/tratamientos")
            .set("Authorization", `Bearer ${tokenDe("kinesiologo")}`)
            .send({});
        expect(res.statusCode).toBe(403);
    });

    test("un paciente no puede hacer check-in (403)", async () => {
        const res = await request(app)
            .patch("/api/turnos/1/checkin")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`);
        expect(res.statusCode).toBe(403);
    });

    test("un paciente no puede registrar pacientes (403)", async () => {
        const res = await request(app)
            .post("/api/pacientes")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`)
            .send({});
        expect(res.statusCode).toBe(403);
    });

    test("tratamiento con fecha mal escrita responde 400", async () => {
        const res = await request(app)
            .post("/api/tratamientos")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`)
            .send({ orden_id: 1, profesional_id: 1, fecha_inicio: "14/12/2026", horarios: [] });
        expect(res.statusCode).toBe(400);
    });

    test("cambiar un turno a un estado inválido responde 400", async () => {
        const res = await request(app)
            .patch("/api/turnos/1/estado")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`)
            .send({ estado: "borrado" });
        expect(res.statusCode).toBe(400);
    });
});
