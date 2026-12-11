const TIPOS_ESTUDIO = ["radiografia", "resonancia", "ecografia", "tomografia", "informe", "orden_derivacion", "otro"];
const TAMANO_MAXIMO = 10 * 1024 * 1024; // 10 MB

const FORMATOS = {
    "application/pdf": [0x25, 0x50, 0x44, 0x46], // %PDF
    "image/png": [0x89, 0x50, 0x4e, 0x47], // .PNG
    "image/jpeg": [0xff, 0xd8, 0xff], // JPEG
};

function validarArchivo(contenido, tipoMime) {
    const firma = FORMATOS[tipoMime];
    if (!firma) {
        return "Formato no permitido: solo PDF, JPG o PNG";
    }
    if (!contenido || contenido.length === 0) {
        return "El archivo está vacío";
    }
    if (contenido.length > TAMANO_MAXIMO) {
        return "El archivo supera los 10 MB";
    }
    const coincide = firma.every((byte, i) => contenido[i] === byte);
    if (!coincide) {
        return "El contenido del archivo no corresponde a su formato";
    }
    return null;
}

module.exports = { TIPOS_ESTUDIO, TAMANO_MAXIMO, validarArchivo };
