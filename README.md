# APA Assistant

Extension de Chrome para generar, guardar y exportar referencias bibliograficas en formato APA 7 a partir de paginas web, articulos, blogs, noticias, documentos institucionales, revistas cientificas y PDFs.

## Que hace

- Extrae metadatos de la pestana activa: titulo, autores, fecha de publicacion, sitio, editorial, idioma y URL.
- Genera una referencia APA 7 completa.
- Genera citas en texto en formato narrativo y parentetico.
- Permite corregir manualmente los metadatos antes de copiar o guardar.
- Guarda referencias en una biblioteca local.
- Permite buscar, filtrar, marcar favoritos, editar y eliminar referencias guardadas.
- Exporta referencias en TXT, CSV, JSON y BibTeX.
- Funciona en modo extension con `chrome.storage.local` y en desarrollo con `localStorage`.

## Tecnologias

- React
- TypeScript
- Vite
- Tailwind CSS
- Chrome Extension Manifest V3
- lucide-react

## Estructura principal

```text
public/
  manifest.json              Configuracion de la extension Chrome
  favicon.svg                Icono usado por la extension

src/
  popup/Popup.tsx            Popup principal para escanear y generar citas
  options/Options.tsx        Biblioteca completa de referencias
  content/content.ts         Script que extrae metadatos desde paginas web
  background/background.ts   Service worker para tareas de extension
  services/
    apaGenerator.ts          Reglas para generar referencias y citas APA
    metadataExtractor.ts     Normalizacion de metadatos
    pdfParser.ts             Extraccion basica de metadatos para PDFs
    storageService.ts        Persistencia local de referencias e historial
    exportService.ts         Exportacion a TXT, CSV, JSON y BibTeX
  types/index.ts             Tipos compartidos
```

## Requisitos

- Node.js
- npm
- Google Chrome o un navegador compatible con extensiones Manifest V3

## Instalacion

Instala las dependencias:

```bash
npm install
```

## Desarrollo

Ejecuta la app con Vite:

```bash
npm run dev
```

En modo desarrollo, el popup usa datos de prueba cuando no esta corriendo dentro de Chrome como extension. Esto permite revisar la interfaz sin cargar la extension.

## Compilar la extension

Genera la carpeta `dist`:

```bash
npm run build
```

El build produce los archivos necesarios para Chrome, incluyendo:

- `index.html` para el popup.
- `options.html` para la biblioteca.
- `background.js` para el service worker.
- `content.js` para el content script.
- assets generados por Vite.

## Cargar en Chrome

1. Ejecuta `npm run build`.
2. Abre Chrome y entra a `chrome://extensions`.
3. Activa el modo desarrollador.
4. Haz clic en "Cargar descomprimida".
5. Selecciona la carpeta `dist`.
6. Abre una pagina web y usa el icono de APA Assistant.

## Uso

1. Abre una pagina web, articulo o PDF.
2. Abre el popup de la extension.
3. Revisa los metadatos detectados.
4. Corrige los campos si hace falta.
5. Copia la referencia o las citas.
6. Guarda la referencia en la biblioteca.
7. Desde la biblioteca puedes buscar, filtrar, editar, exportar o eliminar referencias.

## Tipos de fuente soportados

- Pagina web
- Articulo de blog
- Periodico o noticia
- Revista cientifica
- Documento institucional
- Documento PDF

## Scripts disponibles

```bash
npm run dev       # Servidor de desarrollo Vite
npm run build     # Compila TypeScript y genera dist
npm run lint      # Ejecuta ESLint
npm run preview   # Previsualiza el build de Vite
```

## Notas

- La extraccion automatica depende de los metadatos disponibles en cada sitio web.
- Cuando la extension no puede leer una pagina restringida de Chrome, permite completar los datos manualmente.
- Las referencias se almacenan localmente en el navegador.
- La implementacion cubre reglas comunes de APA 7, pero puede requerir revision manual para fuentes academicas complejas.
