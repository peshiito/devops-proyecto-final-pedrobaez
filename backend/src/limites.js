const { rateLimit, ipKeyGenerator } = require("express-rate-limit");

// Límite general: cuántos requests puede hacer una misma IP por minuto.
// Corrige las alertas "Missing rate limiting" de CodeQL (ataques de denegación de servicio).
// 300 por minuto (5 por segundo) alcanza para usar la app normalmente.
// /health queda afuera porque Kubernetes lo consulta todo el tiempo.
const limiteGeneral = rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.LIMITE_REQUESTS_MINUTO) || 300,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    skip: req => req.path === "/health",
    message: { error: "Demasiadas solicitudes, probá de nuevo en un minuto" },
});

// Límite del login: 5 intentos FALLIDOS cada 15 minutos, por IP y por email.
// - Contra fuerza bruta: nadie puede probar más de 5 contraseñas seguidas en una cuenta.
// - Por email: si en la clínica todos salen por la misma IP, los errores de una persona
//   no bloquean al resto.
// - Los logins correctos no cuentan.
const limiteLogin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    keyGenerator: req => `${ipKeyGenerator(req.ip)}:${String(req.body?.email || "").toLowerCase()}`,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Demasiados intentos de login, probá de nuevo en 15 minutos" },
});

module.exports = { limiteGeneral, limiteLogin };
