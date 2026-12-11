process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const { validarEvolucion } = require("../src/utils/evoluciones");
const { validarArchivo } = require("../src/utils/archivos");

const tokenDe = rol => jwt.sign({ id: 1, nombre: "Test", rol }, process.env.JWT_SECRET, { expiresIn: "1h" });

describe("Reglas de las evoluciones", () => {
    test("el informe inicial sin texto es rechazado", () => {
        expect(validarEvolucion({ tipo: "inicial", dolor_eva: 7 })).toMatch(/requiere un texto/);
    });

    test("el informe de alta sin texto es rechazado", () => {
        expect(validarEvolucion({ tipo: "alta" })).toMatch(/requiere un texto/);
    });

    test("un seguimiento solo con el dolor es válido (carga rápida)", () => {
        expect(validarEvolucion({ tipo: "seguimiento", dolor_eva: 4 })).toBeNull();
    });

    test("un seguimiento vacío es rechazado", () => {
        expect(validarEvolucion({ tipo: "seguimiento" })).not.toBeNull();
    });

    test("el dolor debe estar entre 0 y 10", () => {
        expect(validarEvolucion({ tipo: "seguimiento", dolor_eva: 11 })).toMatch(/0 a 10/);
    });
});

describe("Validación de archivos", () => {
    const pdf = Buffer.from("%PDF-1.4 contenido de prueba");
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

    test("un PDF real es aceptado", () => {
        expect(validarArchivo(pdf, "application/pdf")).toBeNull();
    });

    test("un PNG real es aceptado", () => {
        expect(validarArchivo(png, "image/png")).toBeNull();
    });

    test("un archivo que dice ser PDF pero no lo es, es rechazado", () => {
        const falso = Buffer.from("MZ esto es un ejecutable");
        expect(validarArchivo(falso, "application/pdf")).toMatch(/no corresponde/);
    });

    test("un formato no permitido (zip) es rechazado", () => {
        expect(validarArchivo(pdf, "application/zip")).toMatch(/no permitido/);
    });
});

describe("Permisos de historia clínica y estudios", () => {
    test("recepción NO puede ver evoluciones (403)", async () => {
        const res = await request(app)
            .get("/api/evoluciones?tratamiento_id=1")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`);
        expect(res.statusCode).toBe(403);
    });

    test("el admin NO puede cargar evoluciones (403)", async () => {
        const res = await request(app)
            .post("/api/evoluciones")
            .set("Authorization", `Bearer ${tokenDe("admin")}`)
            .send({});
        expect(res.statusCode).toBe(403);
    });

    test("un paciente NO puede subir estudios (403)", async () => {
        const res = await request(app)
            .post("/api/estudios")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`);
        expect(res.statusCode).toBe(403);
    });

    test("un paciente NO puede borrar estudios (403)", async () => {
        const res = await request(app)
            .delete("/api/estudios/1")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`);
        expect(res.statusCode).toBe(403);
    });
});
