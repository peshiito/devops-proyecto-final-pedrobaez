process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const app = require("../src/app");

describe("Límites de requests (rate limiting)", () => {
    test("la API informa el límite en los headers", async () => {
        const res = await request(app).get("/");
        expect(res.headers["ratelimit-policy"]).toBeDefined();
    });

    test("/health no tiene límite (lo usa Kubernetes)", async () => {
        const res = await request(app).get("/health");
        expect(res.headers["ratelimit-policy"]).toBeUndefined();
    });

    test("después de 5 logins fallidos con un email, el siguiente se bloquea con 429", async () => {
        for (let i = 0; i < 5; i++) {
            await request(app).post("/api/auth/login").send({ email: "atacante@mail.com" });
        }
        const res = await request(app).post("/api/auth/login").send({ email: "atacante@mail.com" });
        expect(res.statusCode).toBe(429);
    });

    test("el bloqueo de un email no bloquea a otro usuario de la misma IP", async () => {
        const res = await request(app).post("/api/auth/login").send({ email: "recepcion@mail.com" });
        expect(res.statusCode).toBe(400);
    });
});
