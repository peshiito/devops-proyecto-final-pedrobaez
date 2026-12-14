const app = require("./app");
const { appMetricas } = require("./metricas");

const PORT = process.env.PORT || 3000;
const PUERTO_METRICAS = process.env.PUERTO_METRICAS || 9464;

app.listen(PORT, () => {
    console.log(`API escuchando en el puerto ${PORT}`);
});

// Las metricas (solo lee Prometheus, dentro del cluster)
appMetricas.listen(PUERTO_METRICAS, () => {
    console.log(`Métricas en el puerto ${PUERTO_METRICAS} (/metrics)`);
});
