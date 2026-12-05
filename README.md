# curso-frontend-2026-modulo2-proyecto-final


## Repositorio:
https://github.com/fendergx/curso-frontend-2026-modulo2-proyecto-final

## Página web:
https://fendergx.github.io/curso-frontend-2026-modulo2-proyecto-final/

## Resumen del examen

Aplicación web de búsqueda de productos con **HTML, CSS y JavaScript puro**, que consume la API pública [DummyJSON Products](https://dummyjson.com/products/search).

- Búsqueda por texto y paginación de 10 productos por página.
- Se conservan solo 6 campos por producto: id, título, categoría, precio, stock e imagen.
- El texto se normaliza (sin espacios al inicio y al final, en minúsculas) y no se permiten búsquedas vacías.
- Historial de los 5 términos más recientes y caché de resultados en memoria.
- Manejo de errores con `try / catch / finally`, validación de `response.ok` y mensajes para errores de red o búsquedas sin resultados.
- Textos renderizados con `textContent` para evitar XSS.
- Publicación en GitHub Pages.
- Extra: se agregó un botón «Subir arriba», que aparece al bajar la página y vuelve al inicio con desplazamiento suave.

Para la guía completa, abre el [PDF del proyecto final](Proyecto-final-buscador-productos-js-M2.pdf).
