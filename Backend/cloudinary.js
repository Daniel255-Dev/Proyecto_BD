require("dotenv").config();
const cloudinary = require("cloudinary").v2;

// configuracion del almacenamiento de la nube

// usamos .trim() para eliminar espacios accidentales al final de cada linea en .env

const cloudinary = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
const api_key = (process.env.CLOUDINARY_API_KEY || "").trim();
const api_secret = (process.env.CLOUDINARY_API_SECRET || "").trim();

