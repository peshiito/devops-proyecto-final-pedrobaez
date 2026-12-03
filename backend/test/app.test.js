const request = require("supertest");
const app = require("../src/app");

describe("API básica", () => {
    test("GET / responde 200 con un mensaje", async () => {
        const res = await request(app).get("/");
        expect(res.statusCode).toBe(200);
        expect(res.body.mensaje).toBeDefined();
    });

    test("GET /health responde status ok", async () => {
        const res = await request(app).get("/health");
        expect(res.statusCode).toBe(200);
        expect(res.body.status).toBe("ok");
    });
});
