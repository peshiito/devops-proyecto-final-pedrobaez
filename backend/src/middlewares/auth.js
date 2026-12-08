const jwt = require("jsonwebtoken");

function autenticar(req, res, next) {
    const header = req.headers.authorization || "";
    const [tipo, token] = header.split(" ");

    if (tipo !== "Bearer" || !token) {
        return res.status(401).json({ error: "Token requerido" });
    }

    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: "Token inválido o vencido" });
    }
}

function permitir(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.usuario.rol)) {
            return res.status(403).json({ error: "No tenés permiso para esta acción" });
        }
        next();
    };
}

module.exports = { autenticar, permitir };
