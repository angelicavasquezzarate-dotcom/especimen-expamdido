# Yarumo polifónico · Espécimen expandido del yarumo

Página interactiva en 3D con sonido que acompaña la obra *Yarumo polifónico* de Leonel Vásquez,
en la Sala Abierta del Parque Explora (Medellín). Investigación y curaduría de contenidos de
Angélica Vásquez Zárate. Audios masterizados por Carolina Ortiz.

El prototipo se creó en Google AI Studio. Este repositorio reúne el código fuente con todos los
cambios posteriores, que antes solo estaban en el HTML compilado.

## Cómo compilar

Requisitos: Node.js 20 o superior y `bun` (o `npm`).

```bash
bun install        # o npm install
bun run dev        # servidor local en http://localhost:3000
bun run build      # versión de producción en dist/
bun run lint       # revisión de tipos con TypeScript
```

`dist/` es un sitio estático. Se publica copiando todo su contenido al servidor. Las rutas son
relativas (`base: './'` en `vite.config.ts`), así que funciona en la raíz del dominio o en una
subcarpeta.

## Estructura

| Carpeta o archivo | Contenido |
| --- | --- |
| `src/App.tsx` | Estado general y navegación entre Inicio, El árbol, Escuchar y Componer |
| `src/components/` | Portada y encabezado (`Navegacion.tsx`), barra inferior (`BottomDock.tsx`), ficha de cada ser (`BeingDrawer.tsx`), ventana del árbol (`EditorialModal.tsx`), mezclador (`EyeMixer.tsx`) y panel de conexiones de Componer (`TuEspecimen.tsx`) |
| `src/data/seres.json` | Los 41 seres: nombre, especie, posición, textos y tipo |
| `src/data/relaciones.json` | Quién escucha a quién |
| `src/data/audios.ts` | Qué grabación corresponde a cada ser y su crédito |
| `src/data/yarumoData.ts` | Etapas, momentos, temporadas, filtros e invitaciones |
| `src/audio/soundEngine.ts` | Motor de sonido (Web Audio API) |
| `src/scene/` | Escena 3D (Three.js) |
| `public/audios/` | Grabaciones en MP3 |
| `public/espectros/` | Espectrogramas de cada grabación (banda de frecuencia en `src/data/bandas.json`) |

## Audios

Los archivos de `public/audios/` se publican tal como están. Los masterizados por Carolina Ortiz
no deben recomprimirse, recortarse ni normalizarse. Si el servidor optimiza medios de forma
automática, conviene desactivarlo para esta carpeta.

- La obra usa 46 grabaciones masterizadas por Carolina Ortiz, descritas en `src/data/audios.ts`.
  Solo suenan esas grabaciones. El yarumo es el único ser sin grabación propia y por eso no
  suena en la página.
- Cuando un ser tiene varias pistas (cigarra, ranas de charca, ranita nodriza, martín pescador),
  suenan por turnos. Las cuatro aguas y los dos vientos son seres distintos.
- Algunas grabaciones muy suaves (lluvia, hormigas, murciélago) se realzan al reproducirlas, con
  un limitador. El archivo no se modifica.
- Cada audio se descarga cuando el visitante toca el ser, no al abrir la página.
- Escuchar y Componer usan la misma salida, con un limitador de picos. Cada voz se ubica en 3D
  (izquierda o derecha y distancia a la cámara) sin filtrarla, y entra y sale con fundidos cortos.
- En Componer suenan siempre el viento, el agua (borboteo), la cigarra andina y la chinche de agua
  (`FONDO_COMPONER` en `src/data/audios.ts`). Se pueden sumar hasta 20 voces más. La lluvia no
  forma parte de ese fondo permanente; se puede sumar como una voz más.

## Servidor

- HTTPS.
- Tipo MIME `audio/mpeg` para los MP3.
- Compresión gzip o Brotli para HTML, JS y CSS.
- Caché larga para `assets/` y `audios/`, corta para `index.html`.
- Si se usa política de seguridad de contenido (CSP), permitir `fonts.googleapis.com` y
  `fonts.gstatic.com` para las tipografías.

La página no usa cookies, analítica, registro de usuarios ni almacenamiento de datos del visitante.

## Notas para el mantenimiento

- `?modo=totem` al final de la dirección activa la variante para pantalla en sala.
- La página no usa la API de Gemini. Las dependencias `@google/genai`, `express` y `dotenv`, y el
  archivo `.env.example`, vienen de la plantilla de AI Studio y pueden retirarse.
- `bun run build:standalone` genera un único HTML con todo incluido, pero sin los audios de
  `public/audios/`. Para publicar se usa `bun run build`.

## Notas para el desarrollador

### Seguridad

- Es un sitio estático: no tiene servidor propio, formularios, inicio de sesión, cookies,
  analítica ni almacenamiento de datos del visitante. No hay variables de entorno ni claves.
- El único enlace externo es el formulario «Compartir mi experiencia» (Google Forms), que se
  abre en otra pestaña con `rel="noopener noreferrer"`.
- `dangerouslySetInnerHTML` se usa solo en `Navegacion.tsx` para dibujar íconos SVG fijos
  definidos en el código (`glifoSer` en `src/data/yarumoData.ts`). No recibe texto del visitante.
- Política de seguridad de contenido sugerida (ajustar si se agregan servicios):

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'none'
```

  `style-src 'unsafe-inline'` es necesario porque React aplica estilos en línea.
- Encabezados recomendados: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin` y
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- Antes de publicar conviene retirar `@google/genai`, `express` y `dotenv` (ver arriba) y correr
  `npm audit`.

### Audios y rutas

- `vite.config.ts` usa `base: './'`: todas las rutas son relativas (`assets/`, `audios/`,
  `espectros/`). No se necesitan reglas de redirección; basta con que esas carpetas queden junto a
  `index.html`.
- Si el servidor redirige todo a `index.html` (modo SPA), las rutas que empiezan por `audios/`,
  `espectros/` y `assets/` deben quedar excluidas de esa regla, o los MP3 llegarán como HTML.
- El navegador pide los audios por rangos (`Range`); el servidor debe aceptarlos (código 206).

### Celulares

- Cada audio se descarga solo cuando el visitante toca el ser (entre 0,25 y 2,6 MB cada uno).
- La escena detecta pantallas pequeñas o táctiles (`isCompactDevice` en `YarumoScene.ts`:
  menos de 900 px de ancho, o táctil con menos de 1100 px). En ese caso baja la densidad de la
  nube LiDAR, las hojas, los frutos y las hormigas del interior, quita sombras y antialias y
  limita la resolución a 1,5 veces.
- Por debajo de 640 px los paneles «Tu espécimen» y de volúmenes de Componer se pliegan.
- El audio arranca después del primer toque, como exigen los navegadores móviles.
- Conviene probar en un Android de gama baja y en un iPhone con Safari, en Escuchar y en
  Componer con 20 voces.

### Accesibilidad

Lo que tiene hoy:

- Documento en español (`lang="es"`).
- Botones con nombre accesible (`aria-label`) en la navegación, el mezclador y los controles.
- Las ventanas del árbol y de la ficha se anuncian como diálogos (`role="dialog"`,
  `aria-modal`); Escape cierra la ventana o el panel abierto.
- Texto alternativo en la fotografía del yarumo y en cada espectrograma.
- Cada ser tiene ficha en texto (qué es, dónde vive, cuándo suena y con quién se relaciona), de
  modo que la información no depende solo del sonido ni de la escena 3D.

Lo que falta revisar o completar:

- La escena 3D es un `canvas`: un lector de pantalla no recorre los seres dentro de ella. La
  alternativa es la lista de nombres en pantalla («Nombres»); conviene comprobar que se pueda
  recorrer con teclado y lector de pantalla.
- Orden del foco y foco visible en todas las secciones; que el foco quede dentro de los diálogos
  mientras están abiertos y vuelva al botón que los abrió.
- Contraste de los textos pequeños sobre el fondo oscuro.
- Respetar `prefers-reduced-motion` (hoy la escena siempre está animada).
- Revisión con un lector de pantalla real (VoiceOver o TalkBack) y con WCAG 2.2 nivel AA.
