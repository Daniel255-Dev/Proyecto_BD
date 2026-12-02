require("dotenv").config();
const mongoose = require("mongoose");

// 1. Configuracion de la conexion a Mongo(Local en Compas)
// En desarrollo Local (Mongo Compas) usa 127.0.0.1:27017
// En produccion (Mongo Atlas / Render) toma la variable MONGO_URi del .env

const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/tienda_nosql";

mongoose
  .connect(MONGO_URI)
  .then(() => {
    const modo = process.env.MONGO_URI ? "MongoDB Atlas" : "MongoDB Local";
    console.log(`Conexión exitosa con la BD de NoSql: ${modo}`);
  })
  .catch((error) => {
    console.error("Error al conectar con MongoDB", error.message);
  });

// 2. Definir el Esquema y modelo NoSql (Coleccion: "resenas")

const resenaSchema = new mongoose.Schema({
  producto: {
    type: String,
    require: true,
    trim: true,
  },
  cliente: {
    type: String,
    require: true,
    trim: true,
  },
  calificacion: {
    type: Number,
    require: true,
    min: 1,
    max: 5,
  },
  comentario: {
    type: String,
    require: true,
    trim: true,
  },
  etiquetas: {
    type: [String],
    default: [],
  },
  detalles: {
    pros: { type: String, default: "", trim: true },
    contras: { type: String, default: "", trim: true },
  },
  fecha: {
    type: Date,
    default: Date.now,
  },
});

// Creamos el modelo resenas que apuntará a la conexion de mongos
const Resena = mongoose.model("Resena", resenaSchema, "resena");

module.exports = Resena;