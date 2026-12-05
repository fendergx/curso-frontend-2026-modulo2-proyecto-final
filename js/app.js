/**
 * Buscador de productos con la API pública de DummyJSON.
 *
 * Estado en memoria (se pierde al recargar la página):
 * - historial: términos recientes, el más reciente primero, máximo 5.
 * - cache: resultados por término con la forma { [terminoBusqueda]: { terminoBusqueda, results, total } }.
 */
const URL_BUSQUEDA = 'https://dummyjson.com/products/search'; //URL del endpoint de búsqueda de productos xd.
const PRODUCTOS_POR_PAGINA = 10; //Número de productos que se muestran por página
const MAX_HISTORIAL = 5; // Número máximo de términos en el historial
//Imagen de respaldo para productos sin imagen, en formato data URI (SVG). (Por si acaso no viene thumbnail ni images[0] de la API).
const IMAGEN_RESPALDO = 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">' +
    '<rect width="200" height="200" fill="#e5e7eb"/>' +
    '<text x="100" y="100" text-anchor="middle" dominant-baseline="middle" ' +
    'font-family="sans-serif" font-size="16" fill="#6b7280">Sin imagen</text></svg>'
);
const historial = []; //Términos recientes normalizados, el más reciente primero.
const cache = {}; //Caché de resultados por término: { [terminoBusqueda]: { terminoBusqueda, results, total } }.
let terminoBusquedaActual = ''; //Término de la búsqueda visible, normalizado y no vacío.
let paginaActual = 1; //Página visible de la búsqueda actual, empezando en 1.

// ==================== Referencias al DOM ====================
const formulario = document.getElementById('formulario-busqueda');
const campoBusqueda = document.getElementById('campo-busqueda');
const botonBuscar = document.getElementById('boton-buscar');
const mensaje = document.getElementById('mensaje');
const seccionHistorial = document.getElementById('seccion-historial');
const contenedorHistorial = document.getElementById('contenedor-historial');
const totalResultados = document.getElementById('total-resultados');
const paginacion = document.getElementById('paginacion');
const botonAnterior = document.getElementById('boton-anterior');
const botonSiguiente = document.getElementById('boton-siguiente');
const indicadorPagina = document.getElementById('indicador-pagina');
const contenedorResultados = document.getElementById('resultados');
const botonSubir = document.getElementById('boton-subir');

//Limpia el texto de búsqueda: quita espacios al inicio y al final, y lo pasa a minúsculas. */
function limpiarTerminoBusqueda(texto) {
    return texto.trim().toLowerCase();
}

// Crea un elemento con clase y texto. El texto se asigna con textContent para evitar XSS.
function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    elemento.textContent = texto;
    return elemento;
}

// ==================== Mensajes ====================
// Muestra un mensaje de estado debajo del formulario.
function mostrarMensaje(texto) {
    mensaje.textContent = texto;
    mensaje.hidden = false;
}
/** Oculta el mensaje de estado. */
function limpiarMensaje() {
    mensaje.textContent = '';
    mensaje.hidden = true;
}

// ==================== API ====================
// Convierte un producto de la API en el objeto con solo los 6 campos que usa la app.
function mapearProducto(producto) {
    return {
        id: producto.id,
        title: producto.title,
        category: producto.category,
        price: producto.price,
        stock: producto.stock,
        image: producto.thumbnail || IMAGEN_RESPALDO,
    };
}

//hace una petición GET a la API y devuelve el cuerpo en JSON.
async function peticionApi(url) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) {
        throw new Error(`La API respondió con estado ${respuesta.status}`);
    }
    return respuesta.json();
}

// Pide a la API todos los productos que coinciden con el término (limit=0 devuelve todos). Se usa en la primera búsqueda para llenar la caché.
async function obtenerProductos(terminoBusqueda) {
    const datos = await peticionApi(`${URL_BUSQUEDA}?q=${encodeURIComponent(terminoBusqueda)}&limit=0`);
    return {
        terminoBusqueda,
        results: datos.products.map(mapearProducto),
        total: datos.total,
    };
}

//Pide a la API una página de productos con limit=10 y skip.
async function obtenerPagina(terminoBusqueda, pagina) {
    const skip = (pagina - 1) * PRODUCTOS_POR_PAGINA;
    const datos = await peticionApi(
        `${URL_BUSQUEDA}?q=${encodeURIComponent(terminoBusqueda)}&limit=${PRODUCTOS_POR_PAGINA}&skip=${skip}`
    );
    return datos.products.map(mapearProducto);
}

// ==================== Historial de términos ====================
// Registra un término en el historial. Si ya existe, lo mueve al inicio sin duplicarlo. Si el historial supera MAX_HISTORIAL, expulsa el término más antiguo y su caché.
function registrarEnHistorial(terminoBusqueda) {
    const indice = historial.indexOf(terminoBusqueda);
    if (indice !== -1) {
        historial.splice(indice, 1);
    }
    historial.unshift(terminoBusqueda);
    while (historial.length > MAX_HISTORIAL) {
        const expulsado = historial.pop();
        delete cache[expulsado];
    }
    renderHistorial();
}

// Dibuja los términos recientes como botones debajo del formulario.Al hacer clic en uno, se vuelve a buscar desde la caché. Oculta la sección si no hay términos.
function renderHistorial() {
    contenedorHistorial.replaceChildren();
    seccionHistorial.hidden = historial.length === 0;
    historial.forEach((terminoBusqueda) => {
        const boton = crearElemento('button', 'termino-busqueda', terminoBusqueda);
        boton.type = 'button';
        boton.addEventListener('click', () => {
            campoBusqueda.value = terminoBusqueda;
            ejecutarBusqueda(terminoBusqueda);
        });
        contenedorHistorial.appendChild(boton);
    });
}

// ==================== Búsqueda ====================
// Ejecuta una búsqueda con un término ya normalizado y no vacío.
async function ejecutarBusqueda(terminoBusqueda) {
    // Object.hasOwn evita confundir términos como "constructor" con propiedades heredadas del objeto
    if (Object.hasOwn(cache, terminoBusqueda)) {
        registrarEnHistorial(terminoBusqueda);
        mostrarBusqueda(terminoBusqueda);
        return;
    }
    botonBuscar.disabled = true;
    mostrarMensaje('Buscando productos...');

    try {
        const entrada = await obtenerProductos(terminoBusqueda);
        if (entrada.results.length === 0) {
            limpiarResultados();
            mostrarMensaje(`No se encontraron productos para "${terminoBusqueda}".`);
            return;
        }
        cache[terminoBusqueda] = entrada;
        registrarEnHistorial(terminoBusqueda);
        mostrarBusqueda(terminoBusqueda);
    } catch (error) {
        console.error(error);
        limpiarResultados();
        mostrarMensaje('No se pudieron cargar los productos. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
        botonBuscar.disabled = false;
    }
}

// Muestra la primera página de una búsqueda que ya está en caché.
function mostrarBusqueda(terminoBusqueda) {
    terminoBusquedaActual = terminoBusqueda;
    paginaActual = 1;
    limpiarMensaje();
    renderPagina(cache[terminoBusqueda].results.slice(0, PRODUCTOS_POR_PAGINA));
}

// Dibuja los productos recibidos, el total de resultados y los controles de paginación.
function renderPagina(productos) {
    contenedorResultados.replaceChildren(...productos.map(crearTarjeta));
    totalResultados.textContent = `${cache[terminoBusquedaActual].total} resultados para «${terminoBusquedaActual}»`;
    totalResultados.hidden = false;
    actualizarPaginacion();
}

// Actualiza el indicador "Página X de Y" y habilita o deshabilita Anterior y Siguiente.
function actualizarPaginacion() {
    const totalPaginas = Math.ceil(cache[terminoBusquedaActual].total / PRODUCTOS_POR_PAGINA);
    paginacion.hidden = false;
    indicadorPagina.textContent = `Página ${paginaActual} de ${totalPaginas}`;
    botonAnterior.disabled = paginaActual <= 1;
    botonSiguiente.disabled = paginaActual >= totalPaginas;
}

// Pide a la API la página indicada (limit=10 y skip) y la muestra.
async function cambiarPagina(pagina) {
    botonAnterior.disabled = true;
    botonSiguiente.disabled = true;
    mostrarMensaje('Buscando productos...');
    try {
        const productos = await obtenerPagina(terminoBusquedaActual, pagina);
        paginaActual = pagina;
        limpiarMensaje();
        renderPagina(productos);
    } catch (error) {
        console.error(error);
        mostrarMensaje('No se pudo cargar la página. Inténtalo de nuevo.');
        actualizarPaginacion();
    }
}

// Vacía el grid de resultados, oculta el total y la paginación.
function limpiarResultados() {
    contenedorResultados.replaceChildren();
    totalResultados.hidden = true;
    paginacion.hidden = true;
}

// ==================== Tarjetas ====================
// Devuelve la cantidad en stock con la palabra en singular solo cuando es 1.
function textoUnidades(cantidad) {
    return cantidad === 1 ? '1 unidad' : `${cantidad} unidades`;
}

// Crea la tarjeta de un producto con ID, imagen, título, precio, categoría y stock.
function crearTarjeta(producto) {
    const tarjeta = document.createElement('article');
    tarjeta.className = 'tarjeta';
    const imagen = document.createElement('img');
    imagen.src = producto.image;
    imagen.alt = producto.title;
    imagen.loading = 'lazy';
    tarjeta.append(
        crearElemento('p', 'tarjeta-id', `ID: ${producto.id}`),
        imagen,
        crearElemento('h3', 'tarjeta-titulo', producto.title),
        crearElemento('p', 'tarjeta-dato', `$${producto.price.toFixed(2)}`),
        crearElemento('p', 'tarjeta-dato', `Categoría: ${producto.category}`),
        crearElemento('p', 'tarjeta-dato', `Stock: ${textoUnidades(producto.stock)}`)
    );
    return tarjeta;
}

// ==================== Eventos ====================
// Maneja el envío del formulario, tanto por clic en "Buscar" como por Enter.
formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const terminoBusqueda = limpiarTerminoBusqueda(campoBusqueda.value);
    if (terminoBusqueda === '') {
        alert('Escribe un término para buscar.');
        campoBusqueda.focus();
        return;
    }
    ejecutarBusqueda(terminoBusqueda);
});

// Pide a la API la página anterior de la búsqueda visible.
botonAnterior.addEventListener('click', () => {
    cambiarPagina(paginaActual - 1);
});

// Pide a la API la página siguiente de la búsqueda visible.
botonSiguiente.addEventListener('click', () => {
    cambiarPagina(paginaActual + 1);
});

// Muestra el botón "Subir arriba" solo cuando la página está bajada más de 300 px.
window.addEventListener('scroll', () => {
    botonSubir.hidden = window.scrollY < 300;
});

// BOTON SUBIR - Vuelve al inicio de la página con desplazamiento suave.
botonSubir.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});
