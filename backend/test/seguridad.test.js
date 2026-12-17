process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const app = require("../src/app");

describe("Headers de seguridad (DAST)", () => {
    test("no revela que el servidor es Express", async () => {
        const res = await request(app).get("/health");
        expect(res.headers["x-powered-by"]).toBeUndefined();
    });

    test("envía los headers de seguridad básicos", async () => {
        const res = await request(app).get("/health");
        expect(res.headers["x-content-type-options"]).toBe("nosniff");
        expect(res.headers["x-frame-options"]).toBeDefined();
        expect(res.headers["content-security-policy"]).toBeDefined();
        expect(res.headers["permissions-policy"]).toContain("camera=()");
    });

    test("las respuestas no se guardan en caché (datos clínicos)", async () => {
        const res = await request(app).get("/api/auth/me");
        expect(res.headers["cache-control"]).toBe("no-store");
    });

    test("los errores 404 también llevan los headers", async () => {
        const res = await request(app).get("/no-existe");
        expect(res.statusCode).toBe(404);
        expect(res.headers["x-content-type-options"]).toBe("nosniff");
    });
});
