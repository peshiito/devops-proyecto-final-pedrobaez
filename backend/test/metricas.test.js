process.env.JWT_SECRET = "clave-solo-para-tests";

const request = require("supertest");
const app = require("../src/app");
const { appMetricas } = require("../src/metricas");

describe("Métricas para Prometheus", () => {
    test("/metrics expone métricas del proceso Node", async () => {
        const res = await request(appMetricas).get("/metrics");
        expect(res.statusCode).toBe(200);
        expect(res.text).toContain("process_cpu_user_seconds_total");
    });

    test("cada request queda contado con su ruta y su código", async () => {
        await request(app).get("/health");
        const res = await request(appMetricas).get("/metrics");
        expect(res.text).toMatch(/http_requests_total\{method="GET",route="\/health",status="200"\}/);
    });

    test("las rutas con parámetros se guardan como patrón (no con el id real)", async () => {
        await request(app).get("/api/pacientes/12345");
        const res = await request(appMetricas).get("/metrics");
        expect(res.text).not.toContain("12345");
    });

    test("/metrics NO está en la API pública", async () => {
        const res = await request(app).get("/metrics");
        expect(res.statusCode).toBe(404);
    });
});
