# Flujo de producción y publicación de audiolibros MUECTI

Esta guía explica paso a paso cómo funciona el portal de estudio **MUECTI** (`https://jhoanalombana.github.io/muecti-nuevas-perspectivas-cti/`) para que tanto tú como cualquier IA puedan agregar nuevas unidades manteniendo exactamente la misma voz, sincronización y rigor académico.

> Si eres una IA trabajando en este repositorio, lee también [`AGENTS.md`](AGENTS.md) antes de hacer cambios.

---

## 1. Perfil de audio aprobado

| Parámetro | Valor |
| --- | --- |
| Motor | Microsoft Neural mediante `edge-tts` |
| Voz | **Elvira — Español de España (`es-ES-ElviraNeural`)** |
| Velocidad de generación | Normal (`+0%`) — en el portal puedes escuchar entre `0.8x` y `2.0x` |
| Sincronización | Párrafo por párrafo (`generado_por_segmento`), con duración medida por cada bloque |
| Verificación técnica | `ffmpeg -v error -xerror -i "archivo.mp3" -f null -` |

**Regla de oro:** si la síntesis falla, se resuelve el problema técnico; nunca se entrega un audio con otra voz o motor sin autorización.

---

## 2. Reglas académicas del contenido (qué se conserva y qué se omite)

- **Se conserva íntegramente:** todo el contenido académico del texto, **incluyendo absolutamente todas las fechas, años, periodos históricos y citas de autores** (por ejemplo: `Vannevar Bush en 1945`, `Arrow (1962)`, `Nelson y Winter (1982)`, `Horizonte Europa (2021–2027)`, `OCDE (2025)`). Nunca se eliminan fechas dentro del cuerpo del texto porque son esenciales para ubicar periodos y comprender la evolución conceptual.
- **Solo se normaliza para lectura natural (sin perder datos):**
  - Rangos de años: `2021–2027` → `2021 a 2027`.
  - Siglas: `I+D` → `investigación y desarrollo`, `EE. UU.` → `Estados Unidos`.
  - Palabras partidas por salto de línea o página se unen en una sola frase fluida.
  - Se retiran encabezados repetitivos y números de página sueltos.
- **Bibliografía final:**
  - En el **PDF** se mantiene **completa al final**.
  - En el **audiolibro** se detiene al concluir las *Conclusiones / Reflexiones finales* y cierra con una frase final, sin leer la lista cruda de referencias.

---

## 3. Cómo está organizado el portal en GitHub

- **Rama publicada online (GitHub Pages):** `codex/mobile-study-preview`
- **Módulos actuales:**
  - **Módulo 1 · Historia de la CTI:** cargado desde `historia_cti.js` (paquete privado local, unidad `7`).
  - **Módulo 2 · Nuevas perspectivas:** unidades `1` a `6` en `datos_unidades.js`.
  - **Módulo 3 · Herramientas CTI:** 4 lecturas en `herramientas/` y `herramientas_cti.js` (unidades `8` a `11`).
  - **Módulo 4 · Herramientas conceptuales y metodológicas:** lecturas en `modulo4/` y `herramientas_conceptuales.js`:
    - `12`: `intro` (Unidad 1 · Introducción a la cultura científica)
    - `13`: `glosario-cultura` (Unidad 1 · Glosario de cultura científica)
    - `14`: `albornoz` (Unidad 1 · Cultura científica para los ciudadanos…)
    - `15`: `cerezo` (Unidad 1 · Participación ciudadana y cultura científica)
    - `16`: `callon` (Unidad 1 · Asociaciones de pacientes en la investigación)
    - `17`: `innovacion` (Unidad 2 · El concepto de innovación)
    - `18`: `sistemas` (Unidad 2 · Sistemas de innovación)
    - `19`: `glosario-politica` (Unidad 3 · Glosario de política científica)
    - `21`: `politica-cientifica` (Unidad 3 · Herramientas conceptuales de la política científica)
    - `20`: `conversatorio` (Actividad del módulo en `Conversatorio_MECTI_sincronizado.*`)

---

## 4. Paso a paso para incorporar una nueva lectura

1. **Definir ubicación y nombre (`id`):**
   - Elegir un identificador corto en minúsculas y guiones (ej. `politica-cientifica`) y el siguiente `numero` entero libre (para no pisar el progreso guardado de otras unidades).
2. **Preparar el PDF (`modulo4/fuentes/<id>.pdf`):**
   - Asegurar que las páginas coincidan con el documento original y que la bibliografía quede al final.
3. **Preparar el guion (`modulo4/<id>.txt`):**
   - Revisar que no falte ningún párrafo, fecha o periodo histórico y que el texto termine tras las conclusiones.
4. **Generar y verificar el MP3 (`modulo4/<id>.mp3`):**
   - Sintetizar segmento por segmento con `es-ES-ElviraNeural` a `+0%`.
   - Medir cada segmento con `mutagen`, unir con `ffmpeg -f concat -c copy` y validar decodificación completa con `ffmpeg -v error -xerror`.
5. **Registrar el mapa sincronizado (`modulo4/lecturas.json`):**
   - Agregar la lectura con `id`, `numero`, `unit`, `title`, `pages`, `tamano_mb` y `segments` (`page`, `text`, `start`, `end` estrictamente contiguos).
6. **Conectar la práctica activa (`herramientas_conceptuales.js`):**
   - Añadir la pregunta de repaso/test/oral en `questions`, actualizar el conteo esperado de lecturas y verificar el `numero` esperado.
7. **Actualizar el caché offline (`sw.js`):**
   - Cambiar `CORE_CACHE` a un nombre nuevo con la fecha del día para que tu celular y computador descarguen los cambios automáticamente al recargar.
8. **Publicar y verificar online:**
   - Subir a `codex/mobile-study-preview` y comprobar directamente en `https://jhoanalombana.github.io/muecti-nuevas-perspectivas-cti/` que el MP3 responde con streaming por rangos (HTTP `206`), que el PDF abre bien y que al pausar y salir el reproductor recuerda el segundo exacto donde lo dejaste.

---

## 5. Memoria de reproducción y uso en celular

- El portal guarda automáticamente en qué unidad y segundo te quedaste (al pausar, al cambiar de app, al cerrar la pestaña y cada 1.5 segundos mientras escuchas).
- Si deseas compartir un audiolibro por **WhatsApp**: hasta **16 MB** pasa directo como audio reproducible en el chat; si supera 16 MB, envíalo como **Documento** (admite hasta 2 GB).
