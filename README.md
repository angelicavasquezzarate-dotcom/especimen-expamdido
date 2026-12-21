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
  Solo suenan esas grabaciones. Los seres sin grabación no tienen sonido.
- Cuando un ser tiene varias pistas (cigarra, ranas de charca, ranita nodriza, martín pescador),
  suenan por turnos. Las cuatro aguas y los dos vientos son seres distintos.
- Algunas grabaciones muy suaves (lluvia, hormigas, murciélago) se realzan al reproducirlas, con
  un limitador. El archivo no se modifica.
- Cada audio se descarga cuando el visitante toca el ser, no al abrir la página.
- Escuchar y Componer usan la misma salida, con un limitador de picos. Cada voz se ubica en 3D
  (izquierda o derecha y distancia a la cámara) sin filtrarla, y entra y sale con fundidos cortos.
- En Componer suenan siempre el viento, el agua, la cigarra andina y la chinche de agua, y se
  pueden sumar hasta 20 voces más.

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
