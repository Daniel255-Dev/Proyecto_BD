require("dotenv").config();
const cloudinaryClient = require("cloudinary").v2;

// configuracion del almacenamiento de la nube

// usamos .trim() para eliminar espacios accidentales al final de cada linea en .env

const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();

cloudinaryClient.config({
  cloud_name: cloudName,
  api_key: apiKey,
  api_secret: apiSecret,
});

// recibe una imgen en formato Base64 desde el fontend, la sube a cloudinary
// en la carpeta "tienda" y retorna un enlace seguro (https).

async function SubirImagenCloudinary(imagenBase64) {
    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error(
            "Faltan las credenciales de Cloudinary en el archivo .env"
        );
    }

// detectar si el API Secret se copio truncado "..." desde la tabla de cloudinary
    if (apiSecret.includes("...")) {
        throw new Error(
            "Tu API Secret en .env esta incompleta."
        );
    }

    const resultado = await cloudinaryClient.uploader.upload(imagenBase64, {
        folder: "tienda",
        resource_type: "image",
    });

    // Retorna la URL publica segura (https://........)
    return resultado.secure_url;
}

module.exports = { cloudinary: cloudinaryClient, SubirImagenCloudinary };