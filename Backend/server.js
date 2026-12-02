require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { timingSafeEqual } = require("crypto");
const conexion = require("./db"); // Importamos la conexión creada en db.js
const Resena = require("./mongo.js"); // Importamos la conexion de Mongo db creado de mongo.js
const { SubirImagenCloudinary } = require("./cloudinary"); // Servicio de imagenes en Cloudinary

const app = express();
const contrasenaAdministrador =
  process.env.ADMIN_PASSWORD || "1234";

// Middlewares globales
app.use(cors()); // Permitir peticiones desde el frontend

// Aplicar un límite a 10MB para el envío de imagenes en Base64 hacía Cloudinary
app.use(express.json({ limit: "10mb" })); // Habilitar la lectura de datos en formato JSON en el cuerpo (req.body)

function requiereAdministrador(req, res, next) {
  const contrasenaRecibida = req.get("X-Admin-Password");

  if (typeof contrasenaRecibida !== "string") {
    return res.status(401).json({
      mensaje: "Contraseña de administrador inválida",
    });
  }

  const esperada = Buffer.from(contrasenaAdministrador, "utf8");
  const recibida = Buffer.from(contrasenaRecibida, "utf8");

  if (
    esperada.length !== recibida.length ||
    !timingSafeEqual(esperada, recibida)
  ) {
    return res.status(401).json({
      mensaje: "Contraseña de administrador inválida",
    });
  }

  next();
}

// Verificar al iniciar que la tabla 'productos' en MySQL tenga la columna imagen_url
conexion.query(
  "SHOW COLUMNS FROM productos LIKE 'imagen_url'",
  (err, resultados) => {
    if (!err && Array.isArray(resultados) && resultados.length === 0) {
      conexion.query(
        "ALTER TABLE productos ADD COLUMN imagen_url VARCHAR(500) DEFAULT NULL",
        (errAlter) => {
          if (!errAlter) {
            console.log(
              "Columna 'imagen_url' verificada/agregada en la tabla 'productos'",
            );
          }
        },
      );
    }
  },
);

// Ruta de prueba
app.get("/", (req, res) => {
  res.send("Servidor funcionando correctamente");
});

// 1. Obtener todos los productos (READ)
app.get("/productos", (req, res) => {
  const sql = "SELECT * FROM productos";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al consultar:", error);
      return res
        .status(500)
        .json({ mensaje: "Error al consultar los productos" });
    }
    // Retornamos el array de productos como JSON al cliente
    res.json(resultados);
  });
});

// 2. Crear un nuevo producto (CREATE)
app.post("/productos", async (req, res) => {
  try {
    const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
    let urlImagenFinal = imagen_url || null;

    // Si el usuario seleccionó un archivo de imagen, la subimos a Cloudinary
    if (imagenBase64) {
      urlImagenFinal = await SubirImagenCloudinary(imagenBase64);
    }

    // Consulta parametrizada con '?' para prevenir inyección SQL
    const sql =
      "INSERT INTO productos (nombre, precio, stock, imagen_url) VALUES (?, ?, ?, ?)";
    const valores = [nombre, precio, stock, urlImagenFinal];

    conexion.query(sql, valores, (error, resultado) => {
      if (error) {
        console.error("Error al insertar:", error);
        return res.status(500).json({ mensaje: "Error al crear el producto" });
      }

      res.status(201).json({
        mensaje: "Producto creado correctamente",
        id: resultado.insertId,
      });
    });
  } catch (error) {
    console.error("Error al subir imagen o crear producto", error.message);
    res.status(500).json({
      mensaje: error.message || "Error al subir la imagen a Cloudinary",
    });
  }
});

// Crear un mensaje de contacto
app.post("/contactanos", (req, res) => {
  const { nombre, correo, asunto, mensaje } = req.body || {};
  const datos = [nombre, correo, asunto, mensaje];

  if (datos.some((valor) => typeof valor !== "string" || !valor.trim())) {
    return res
      .status(400)
      .json({ mensaje: "Todos los campos son obligatorios" });
  }

  const valores = datos.map((valor) => valor.trim());
  const [nombreLimpio, correoLimpio, asuntoLimpio, mensajeLimpio] = valores;

  if (
    nombreLimpio.length > 100 ||
    correoLimpio.length > 100 ||
    asuntoLimpio.length > 100 ||
    mensajeLimpio.length > 5000
  ) {
    return res
      .status(400)
      .json({ mensaje: "Verifica el correo y la longitud de los campos" });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correoLimpio)) {
    return res
      .status(400)
      .json({ mensaje: "Ingresa un correo electrónico válido" });
  }

  const sql =
    "INSERT INTO Contactanos (nombre, correo, asunto, mensaje) VALUES (?, ?, ?, ?)";

  conexion.query(sql, valores, (error, resultado) => {
    if (error) {
      console.error("Error al guardar el mensaje de contacto:", error);
      return res.status(500).json({ mensaje: "Error al enviar el mensaje" });
    }

    res.status(201).json({
      mensaje: "Mensaje enviado correctamente",
      id: resultado.insertId,
    });
  });
});

// Consultar mensajes protegidos por contraseña
app.get("/contactanos", requiereAdministrador, (req, res) => {
  const sql =
    "SELECT id, nombre, correo, asunto, mensaje FROM Contactanos ORDER BY id DESC";

  conexion.query(sql, (error, resultados) => {
    if (error) {
      console.error("Error al consultar los mensajes de contacto:", error);
      return res
        .status(500)
        .json({ mensaje: "Error al consultar los mensajes" });
    }
    res.json(resultados);
  });
});

// Eliminar un mensaje protegido por contraseña
app.delete("/contactanos/:id", requiereAdministrador, (req, res) => {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res
      .status(400)
      .json({ mensaje: "El identificador del mensaje no es válido" });
  }

  const sql = "DELETE FROM Contactanos WHERE id = ?";
  conexion.query(sql, [req.params.id], (error, resultado) => {
    if (error) {
      console.error("Error al eliminar el mensaje de contacto:", error);
      return res.status(500).json({ mensaje: "Error al eliminar el mensaje" });
    }
    if (resultado.affectedRows === 0) {
      return res.status(404).json({ mensaje: "No se encontró el mensaje" });
    }
    res.json({ mensaje: "Mensaje eliminado correctamente" });
  });
});

// 3. Actualizar un producto existente (UPDATE)
app.put("/productos/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { nombre, precio, stock, imagenBase64, imagen_url } = req.body;
    let urlImagenFinal = imagen_url || null;

    // Si el usuario escogió una nueva imagen al editar, la subimos a Cloudinary y reemplazamos el enlace
    if (imagenBase64) {
      urlImagenFinal = await SubirImagenCloudinary(imagenBase64);
    }

    const sql =
      "UPDATE productos SET nombre = ?, precio = ?, stock = ?, imagen_url = COALESCE(?, imagen_url) WHERE id = ?";
    const valores = [nombre, precio, stock, urlImagenFinal, id];

    conexion.query(sql, valores, (error, resultado) => {
      if (error) {
        console.error("Error al actualizar:", error);
        return res
          .status(500)
          .json({ mensaje: "Error al actualizar el producto" });
      }
      res.json({
        mensaje: "Producto actualizado correctamente",
        imagen_url: urlImagenFinal,
      });
    });
  } catch (error) {
    console.error("Error al actualizar producto o imagen", error.message);
    res.status(500).json({
      mensaje: error.message || "Error al actualizar la imagen en Cloudinary",
    });
  }
});

// 4. Eliminar un producto (DELETE)
app.delete("/productos/:id", (req, res) => {
  const id = req.params.id;
  const sql = "DELETE FROM productos WHERE id = ?";

  conexion.query(sql, [id], (error, resultado) => {
    if (error) {
      console.error("Error al eliminar:", error);
      return res.status(500).json({ mensaje: "Error al eliminar el producto" });
    }
    res.json({ mensaje: "Producto eliminado correctamente" });
  });
});

//================================================//
// RUTAS DE RESEÑAS DE PRODUCTOS (MONGODB -NoSql) //
//================================================//

// 5 Obtener todas las reseñas (Read)

app.get("/resenas", async (req, res) => {
  try {
    const resenas = await Resena.find().sort({ fecha: -1 });
    res.json(resenas);
  } catch (error) {
    console.error("Error al consultar las reseñas", error);
    res.status(500).json({ mensaje: "Error al consultar las reseñas" });
  }
});

// Crear una nueva reseñas

app.post("/resenas", async (req, res) => {
  try {
    const { producto, cliente, calificacion, comentario, etiquetas, detalles } =
      req.body;

    if (!producto || !cliente || !calificacion || !comentario) {
      return res.status(400).json({
        mensaje:
          "Producto, cliente, calificacion y comentario son oblogatorios",
      });
    }
    const etiquetasNormalizadas = Array.isArray(etiquetas)
      ? etiquetas
      : typeof etiquetas === "string"
        ? etiquetas
            .split(",")
            .map((etiqueta) => etiqueta.trim())
            .filter(Boolean)
        : [];

    const nuevaResena = new Resena({
      producto,
      cliente,
      calificacion: Number(calificacion),
      comentario,
      etiquetas: etiquetasNormalizadas,
      detalles: {
        pros: detalles?.pros || "",
        contras: detalles?.contras || "",
      },
    });
    const resenaGuardada = await nuevaResena.save();

    res.status(201).json({
      mensaje: "Reseña registrada correctamente",
      id: resenaGuardada._id,
      documento: resenaGuardada,
    });
  } catch (error) {
    console.error("Error al crear Reseña", error);
    res.status(500).json({ mensaje: "Error al guardar la reseña" });
  }
});

// 10: Actualizar una reseña existente or su _id (UPDATE)

app.put("/resenas/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { producto, cliente, calificacion, comentario, etiquetas, detalles } =
      req.body;
    const resenaActualizada = await Resena.findByIdAndUpdate(
      id,
      {
        producto,
        cliente,
        calificacion: Number(calificacion),
        comentario,
        etiquetas: Array.isArray(etiquetas) ? etiquetas : [],
        detalles: {
          pros: detalles?.pros || "",
          contras: detalles?.contras || "",
        },
      },
      { new: true, runValidators: true },
    );
    if (!resenaActualizada) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }

    res.json({
      mensaje: "Reseña actualizada correctamente",
      documento: resenaActualizada,
    });
  } catch (error) {
    console.error("Error al actualizar reseña", error);
    res.status(500).json({ mensaje: "Error al actualizar la reseña" });
  }
});

// Eliminar una reseña existente por su _id (DELETE)

app.delete("/resenas/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const resenaEliminada = await Resena.findByIdAndDelete(id);
    if (!resenaEliminada) {
      return res.status(404).json({ mensaje: "Reseña no encontrada" });
    }
    res.json({
      mensaje: "Reseña eliminada correctamente",
      documento: resenaEliminada,
    });
  } catch (error) {
    console.error("Error al eliminar reseña", error);
    res.status(500).json({ mensaje: "Error al eliminar la reseña" });
  }
});

// Local: inicia el puerto 3000. Vercel: exporta la aplicación Express.
const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Servidor ejecutándose en http://localhost:${PORT}`);
  });
}

module.exports = app;