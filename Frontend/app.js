const API_URL =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:'
    ? 'http://localhost:3000'
    : 'https://proyecto-bd-origin.onrender.com';

const listaProductos = document.getElementById('listaProductos');
const formulario = document.getElementById('formularioProducto');
const btnGuardar = document.getElementById('btn-guardar');
const btnCancelar = document.getElementById('btn-Cancelar');
const imagenArchivoInput = document.getElementById('imagenArchivo');
const tituloFormulario = document.getElementById('TituloFormulario');
const productoId = document.getElementById('productoId');
const contenedorVistaPrevia = document.getElementById('contenedorVistaPrevia');
const vistaPreviaImagen = document.getElementById('vistaPreviaImagen');
const textoVistaPrevia = document.getElementById('textoVistaPrevia');
const imagenUrlActualInput = document.getElementById('imagenUrlActual');
const nombreInput = document.getElementById('nombre');
const precioInput = document.getElementById('precio');
const stockInput = document.getElementById('Stock');

const mensaje = document.createElement('p');
mensaje.setAttribute('role', 'status');
mensaje.setAttribute('aria-live', 'polite');
listaProductos.before(mensaje);

let productosMemoria = [];
let imagenSeleccionadaBase64 = '';

const IMAGEN_POR_DEFECTO =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="280" viewBox="0 0 400 280">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0f172a"/>
          <stop offset="100%" stop-color="#1e3a8a"/>
        </linearGradient>
      </defs>
      <rect width="400" height="280" fill="url(#bg)"/>
      <rect x="135" y="70" width="130" height="90" rx="10"
        fill="none" stroke="#60a5fa" stroke-width="4"/>
      <rect x="175" y="180" width="80" height="4" rx="2" fill="#60a5fa"/>
      <rect x="198" y="160" width="4" height="20" fill="#60a5fa"/>
      <text x="200" y="220" font-family="Arial, sans-serif"
        font-size="15" fill="#93c5fd" text-anchor="middle">
        Mi Tienda - Sin imagen
      </text>
    </svg>
  `);

function mostrarMensaje(texto, esError = false) {
  mensaje.textContent = texto;
  mensaje.setAttribute('role', esError ? 'alert' : 'status');
}

async function enviarSolicitud(url, opciones = {}) {
  const respuesta = await fetch(url, opciones);
  let resultado = {};

  try {
    resultado = await respuesta.json();
  } catch (error) {
    resultado = {};
  }

  if (!respuesta.ok) {
    throw new Error(
      resultado.mensaje ||
      resultado.error ||
      'No se pudo completar la operación.'
    );
  }

  return resultado;
}

function convertirArchivoBase64(archivo) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    lector.readAsDataURL(archivo);
  });
}

if (imagenArchivoInput && vistaPreviaImagen && contenedorVistaPrevia) {
  imagenArchivoInput.addEventListener('change', async (evento) => {
    const archivo = evento.target.files[0];

    if (!archivo) {
      imagenSeleccionadaBase64 = '';
      return;
    }

    try {
      imagenSeleccionadaBase64 = await convertirArchivoBase64(archivo);
      vistaPreviaImagen.src = imagenSeleccionadaBase64;
      contenedorVistaPrevia.style.display = 'flex';

      if (textoVistaPrevia) {
        textoVistaPrevia.textContent = 'Imagen seleccionada';
      }
    } catch (error) {
      imagenSeleccionadaBase64 = '';
      mostrarMensaje(error.message, true);
    }
  });
}

async function cargarProductos() {
  try {
    const productos = await enviarSolicitud(`${API_URL}/productos`);
    productosMemoria = Array.isArray(productos) ? productos : [];
    listaProductos.innerHTML = '';

    if (productosMemoria.length === 0) {
      listaProductos.innerHTML =
        "<p style='color: #64748b;'>No hay productos registrados.</p>";
      return;
    }

    productosMemoria.forEach((producto) => {
      const elemento = document.createElement('div');
      elemento.classList.add('producto');

      const contenido = document.createElement('div');
      contenido.classList.add('producto-cuerpo');

      const contenedorImagen = document.createElement('div');
      contenedorImagen.classList.add('producto-imagen-box');

      const imagen = document.createElement('img');
      imagen.src = producto.imagen_url || IMAGEN_POR_DEFECTO;
      imagen.alt = producto.nombre;
      imagen.classList.add('producto-img');
      contenedorImagen.appendChild(imagen);
      elemento.appendChild(contenedorImagen);

      const datos = document.createElement('div');

      const nombreProducto = document.createElement('h3');
      nombreProducto.textContent = producto.nombre;

      const precioProducto = document.createElement('p');
      precioProducto.classList.add('producto-precio');
      precioProducto.textContent = `Precio: $${producto.precio}`;

      const stockProducto = document.createElement('p');
      stockProducto.textContent = `Stock: ${producto.stock} unidades`;

      datos.append(nombreProducto, precioProducto, stockProducto);

      const acciones = document.createElement('div');
      acciones.classList.add('acciones');

      const btnEditar = document.createElement('button');
      btnEditar.type = 'button';
      btnEditar.className = 'btn btn-editar';
      btnEditar.textContent = 'Editar';
      btnEditar.addEventListener('click', () => {
        cargarEnFormulario(producto);
        formulario.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });

      const btnEliminar = document.createElement('button');
      btnEliminar.type = 'button';
      btnEliminar.className = 'btn btn-eliminar';
      btnEliminar.textContent = 'Eliminar';
      btnEliminar.addEventListener('click', () => {
        eliminarProducto(producto.id);
      });

      acciones.append(btnEditar, btnEliminar);
      contenido.append(datos, acciones);
      elemento.appendChild(contenido);
      listaProductos.appendChild(elemento);
    });
  } catch (error) {
    console.error('Error al obtener productos:', error);
    listaProductos.textContent =
      `Error al cargar productos: ${error.message}`;
  }
}

function cargarEnFormulario(producto) {
  if (typeof producto !== 'object') {
    producto = productosMemoria.find((item) => item.id == producto);
  }

  if (!producto) {
    mostrarMensaje('No se encontró el producto seleccionado.', true);
    return;
  }

  productoId.value = producto.id;
  nombreInput.value = producto.nombre;
  precioInput.value = producto.precio;
  stockInput.value = producto.stock;
  imagenSeleccionadaBase64 = '';

  if (imagenUrlActualInput) {
    imagenUrlActualInput.value = producto.imagen_url || '';
  }

  if (imagenArchivoInput) {
    imagenArchivoInput.value = '';
  }

  if (producto.imagen_url && contenedorVistaPrevia) {
    vistaPreviaImagen.src = producto.imagen_url;
    contenedorVistaPrevia.style.display = 'flex';

    if (textoVistaPrevia) {
      textoVistaPrevia.textContent =
        'Imagen actual en Cloudinary. Elige otra si deseas cambiarla.';
    }
  } else if (contenedorVistaPrevia) {
    contenedorVistaPrevia.style.display = 'none';
  }

  tituloFormulario.textContent = 'Editar Producto';
  btnGuardar.textContent = 'Actualizar Producto';
  btnCancelar.style.display = 'block';
  mostrarMensaje(
    `Editando "${producto.nombre}". Cambia los datos y pulsa "Actualizar Producto".`
  );
  nombreInput.focus();
}

function cancelarEdicion() {
  formulario.reset();
  productoId.value = '';
  imagenSeleccionadaBase64 = '';

  if (imagenUrlActualInput) {
    imagenUrlActualInput.value = '';
  }

  if (contenedorVistaPrevia) {
    contenedorVistaPrevia.style.display = 'none';
  }

  tituloFormulario.textContent = 'Registrar Productos';
  btnGuardar.textContent = 'Guardar Producto';
  btnCancelar.style.display = 'none';
  mostrarMensaje('');
}

formulario.addEventListener('submit', async (evento) => {
  evento.preventDefault();

  const nombre = nombreInput.value.trim();
  const precio = Number(precioInput.value);
  const stock = Number(stockInput.value);

  if (
    !nombre ||
    !Number.isFinite(precio) ||
    precio < 0 ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    window.alert(
      'Ingresa un nombre, un precio válido y un stock entero no negativo.'
    );
    return;
  }

  const editando = productoId.value !== '';
  const url = editando
    ? `${API_URL}/productos/${encodeURIComponent(productoId.value)}`
    : `${API_URL}/productos`;

  btnGuardar.disabled = true;
  btnGuardar.textContent = editando
    ? 'Actualizando...'
    : 'Guardando...';

  try {
    const datosProducto = {
      nombre,
      precio,
      stock,
      imagen_url: imagenUrlActualInput
        ? imagenUrlActualInput.value
        : null
    };

    if (imagenSeleccionadaBase64) {
      datosProducto.imagenBase64 = imagenSeleccionadaBase64;
    }

    await enviarSolicitud(url, {
      method: editando ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datosProducto)
    });

    cancelarEdicion();
    await cargarProductos();
    mostrarMensaje(
      editando
        ? 'Producto actualizado correctamente.'
        : 'Producto creado correctamente.'
    );
  } catch (error) {
    console.error('Error al guardar el producto:', error);
    mostrarMensaje(
      `No se pudo guardar el producto: ${error.message}`,
      true
    );
  } finally {
    btnGuardar.disabled = false;
    if (productoId.value !== '') {
      btnGuardar.textContent = 'Actualizar Producto';
    } else {
      btnGuardar.textContent = 'Guardar Producto';
    }
  }
});

btnCancelar.addEventListener('click', cancelarEdicion);

async function eliminarProducto(id) {
  if (!window.confirm('¿Seguro que deseas eliminar este producto?')) {
    return;
  }

  try {
    await enviarSolicitud(
      `${API_URL}/productos/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
    await cargarProductos();
    mostrarMensaje('Producto eliminado correctamente.');
  } catch (error) {
    console.error('Error al eliminar el producto:', error);
    mostrarMensaje(
      `No se pudo eliminar el producto: ${error.message}`,
      true
    );
  }
}

cargarProductos();
