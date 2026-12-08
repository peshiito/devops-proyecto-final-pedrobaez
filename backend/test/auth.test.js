process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");

const tokenDe = rol => jwt.sign({ id: 1, nombre: "Test", rol }, process.env.JWT_SECRET, { expiresIn: "1h" });

describe("Autenticación", () => {
    test("login sin email ni contraseña responde 400", async () => {
        const res = await request(app).post("/api/auth/login").send({});
        expect(res.statusCode).toBe(400);
    });

    test("ruta protegida sin token responde 401", async () => {
        const res = await request(app).get("/api/auth/me");
        expect(res.statusCode).toBe(401);
    });

    test("ruta protegida con token inválido responde 401", async () => {
        const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer token-trucho");
        expect(res.statusCode).toBe(401);
    });

    test("ruta protegida con token válido devuelve el usuario", async () => {
        const res = await request(app)
            .get("/api/auth/me")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`);
        expect(res.statusCode).toBe(200);
        expect(res.body.usuario.rol).toBe("recepcion");
    });
});

describe("Permisos por rol", () => {
    test("un paciente NO puede ver la lista de usuarios (403)", async () => {
        const res = await request(app)
            .get("/api/usuarios")
            .set("Authorization", `Bearer ${tokenDe("paciente")}`);
        expect(res.statusCode).toBe(403);
    });

    test("recepción NO puede crear usuarios del personal (403)", async () => {
        const res = await request(app)
            .post("/api/usuarios")
            .set("Authorization", `Bearer ${tokenDe("recepcion")}`)
            .send({ nombre: "X", email: "x@x.com", password: "12345678", rol: "admin" });
        expect(res.statusCode).toBe(403);
    });

    test("admin con datos incompletos recibe 400", async () => {
        const res = await request(app)
            .post("/api/usuarios")
            .set("Authorization", `Bearer ${tokenDe("admin")}`)
            .send({ nombre: "X" });
        expect(res.statusCode).toBe(400);
    });
});
