# AGENTS.md — Instrucciones obligatorias para IAs en el Portal de Estudio MUECTI

Este archivo define las reglas **innegociables** y el procedimiento exacto para mantener, ampliar y publicar unidades/audiolibros en este repositorio (`JhoanaLombana/muecti-nuevas-perspectivas-cti`). **No improvises ni cambies convenciones sin autorización explícita de Jhoana.**

---

## 1. Rama activa y despliegue (¡LEER PRIMERO!)

- **URL pública en producción:** `https://jhoanalombana.github.io/muecti-nuevas-perspectivas-cti/`
- **Rama publicada por GitHub Pages:** `codex/mobile-study-preview`
- Antes de editar o subir cambios, verifica siempre la rama configurada en GitHub Pages (`gh api repos/JhoanaLombana/muecti-nuevas-perspectivas-cti/pages`) y trabaja directamente sobre **`codex/mobile-study-preview`**.
- **Nota sobre GitHub Actions:** si el token OAuth de GitHub no tiene permiso `workflow`, **no modifiques** archivos dentro de `.github/workflows/` o el `git push` será rechazado. El despliegue a GitHub Pages igual se publica antes del paso de verificación del workflow.

---

## 2. Perfil de voz y calidad de audio (INNEGOCIABLE)

| Parámetro | Valor obligatorio |
| --- | --- |
| Motor TTS | Microsoft Neural mediante `edge-tts` |
| Voz exacta | **`es-ES-ElviraNeural`** (Elvira, español de España) |
| Velocidad de síntesis | **`+0%`** (normal; el ajuste de `0.8x` a `2.0x` se hace en el reproductor) |
| Método de sincronización | **Segmento por segmento (párrafo por párrafo)** (`precision_tiempo: "generado_por_segmento"`) |
| Unión de segmentos | `ffmpeg -y -v error -f concat -safe 0 -i concat.txt -c copy salida.mp3` |
| Verificación obligatoria | `ffmpeg -v error -xerror -i salida.mp3 -f null -` (debe salir con código `0`) |

- **Prohibido** cambiar de motor o de voz si falla `edge-tts`. Resuelve el error antes de entregar el audio.
- Cada segmento en JSON debe ser **estrictamente contiguo**: `Math.abs(segment.start - prev_end) <= 0.002` (validado por `herramientas_conceptuales.js`). Mide cada segmento real con `mutagen.mp3.MP3`.
- Referencia para WhatsApp: un MP3 `< 16 MB` pasa directo como mensaje de audio; si supera 16 MB pasa como Documento (hasta 2 GB).

---

## 3. Reglas académicas sobre el texto y el guion (¡CRÍTICO!)

1. **NUNCA elimines fechas, años, periodos históricos ni citas narrativas dentro del texto** (ej. `1945`, `Arrow (1962)`, `Nelson y Winter (1982)`, `Brian Wynne (1992)`, `Horizonte Europa (2021–2027)`, `OCDE (2025)`). Son información esencial para el aprendizaje académico-científico y para ubicar periodos históricos.
2. **Qué SÍ normalizar para lectura fluida (sin perder contenido):**
   - Rangos de años con guion: `2021–2027` → `2021 a 2027` (para pronunciación natural).
   - Siglas frecuentes: `I+D` → `investigación y desarrollo`, `EE. UU.` → `Estados Unidos`.
   - Unir palabras partidas por guion al final de línea y unir párrafos cortados entre páginas.
   - Quitar únicamente encabezados/pies repetitivos de página y números de página sueltos.
   - Asegurar punto final en títulos de sección para que Elvira haga una pausa natural.
3. **Bibliografía final:**
   - **En el PDF:** se conserva **completa al final** del documento.
   - **En el audiolibro (`.mp3` y `.txt`):** **NO se lee** la lista final de referencias bibliográficas; el audio concluye tras las *Conclusiones / Reflexiones finales* con una frase de cierre.

---

## 4. Arquitectura actual de los módulos

| Módulo | Asignatura | Carga en el portal | Números de unidad (`numero`) |
| --- | --- | --- | --- |
| Módulo 1 | Historia de la CTI | `historia_cti.js` (paquete privado local) | `7` |
| Módulo 2 | Nuevas perspectivas | `datos_unidades.js` (público en repo) | `1`–`6` |
| Módulo 3 | Herramientas CTI | `herramientas_cti.js` + `herramientas/` | `8`–`11` |
| Módulo 4 | Herramientas conceptuales y metodológicas | `herramientas_conceptuales.js` + `modulo4/` | `12`–`19`, `21` (+ `20` = Conversatorio en `Conversatorio_MECTI_sincronizado.*`) |

**Regla de numeración:** jamás reutilices ni cambies el `numero` de una unidad existente, porque el progreso guardado de cada estudiante (`localStorage`) se indexa por `u.numero`. Para una nueva lectura, asigna el siguiente entero libre (`22`, `23`, …).

---

## 5. Checklist obligatorio para añadir una nueva lectura al Módulo 4

1. **Preparar archivos en `modulo4/`:**
   - `modulo4/fuentes/<id>.pdf`: PDF limpio con paginación fiel al documento original (incluyendo bibliografía al final). El `<id>` solo puede usar minúsculas y guiones (`^[a-z-]+$`).
   - `modulo4/<id>.txt`: guion limpio conservando **todas las fechas y periodos**, sin bibliografía final.
   - `modulo4/<id>.mp3`: sintetizado párrafo a párrafo con `es-ES-ElviraNeural` (`+0%`), concatenado y verificado con `ffmpeg -v error -xerror`.
2. **Registrar la lectura en `modulo4/lecturas.json`:**
   - Añadir objeto con: `id`, `numero` (entero libre), `unit` (número de unidad dentro del módulo), `title`, `pages`, `segments` (`[{page, text, start, end}]` estrictamente contiguos), `tamano_mb`.
3. **Actualizar `herramientas_conceptuales.js`:**
   - Agregar la pregunta de repaso/test/oral correspondiente en el arreglo `questions`.
   - Actualizar la validación de cantidad de lecturas (`pack.readings.length !== <nuevo_total>`).
   - Verificar que `expectedNum` en `prepare(record, index)` coincida con el `numero` asignado (respetando `20` para el Conversatorio).
4. **Actualizar la caché de la PWA en `sw.js` (¡OBLIGATORIO!):**
   - Cambiar `CORE_CACHE` a un identificador nuevo con fecha (ej. `muecti-core-modulo4-uX-tema-YYYYMMDD`). Sin este paso, los navegadores y teléfonos seguirán mostrando la versión anterior.
5. **Publicar y verificar en vivo:**
   - `git add` + `git commit` + `git push origin codex/mobile-study-preview`.
   - Esperar el despliegue de GitHub Pages y comprobar por HTTP contra `https://jhoanalombana.github.io/muecti-nuevas-perspectivas-cti/`:
     - `sw.js` devuelve el nuevo `CORE_CACHE`.
     - `modulo4/lecturas.json` incluye la nueva lectura.
     - `modulo4/<id>.mp3` responde HTTP `206` con cabecera `Range: bytes=0-4095`.
     - `modulo4/fuentes/<id>.pdf` empieza por `%PDF-`.
     - `modulo4/<id>.txt` contiene las fechas/periodos clave del documento.

*(Para un módulo nuevo, ej. Módulo 5, replicar el mismo patrón modular con su carpeta `modulo5/`, cargador JS dedicado, opción en `renderBarraUnidades()` de `index.html`, registro en `sw.js` y verificación en vivo).*

---

## 6. Reglas de memoria de reproducción y UX móvil (NO romper)

- `cargarProgresoLectura()` en `index.html` **debe aceptar cualquier número entero positivo de unidad** (`Number.isInteger(n) && n >= 1`). Nunca volver a listas fijas de números.
- `guardarProgresoLectura()` debe guardar al pausar (`pause`), durante reproducción (`timeupdate`), al buscar (`seeked`), al saltar `±10s`, al cambiar de pestaña/app (`visibilitychange` → `hidden`) y al salir (`pagehide`, `beforeunload`).
- **Protección móvil:** nunca sobrescribir una posición guardada `> 2s` con un `0:00` espurio al cargar o al volver del segundo plano. Si el sistema operativo reinicia `<audio>` a `0`, al volver o pulsar Play debe retomar automáticamente en el segundo guardado.

---

## 7. Guía humana complementaria

Consulta [FLUJO_AUDIO_MUECTI.md](FLUJO_AUDIO_MUECTI.md) para el paso a paso explicado en lenguaje claro, útil tanto para auditoría humana como para aprender el flujo completo del proyecto.
