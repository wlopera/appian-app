# PROJECT_SPEC_aprobado.md - Alcance y Fases Aprobadas

## 1. Decisión Canónica
- **Fuente canónica de módulos, eventos y contratos:** `archivos.md`.
- `plan/PROJECT_SPEC.md` conserva el dominio y las reglas de negocio; sus campos `explicacion_hablada` y `codigo_appian` se mapean a `spokenSummary` y `codeOutput` en todos los contratos, prompts y skills.
- **Rutas:** `POST /api/process`, `GET|PUT /api/config`, `GET /api/rate-status`, `GET|DELETE /api/logs` (`backend/server.js` + `backend/aiRoutes.js`).
- **Módulos:** `ConfigModule`, `TrafficControlModule`, `PayloadNormalizerModule`, `AIOrchestratorModule`, `ObservabilityModule`, `IOMediaModule`, `UIThemeModule`.

## 2. Alcance Aprobado
Aplicación web local (**React + Vite + Tailwind**, **Node.js + Express + Multer**, `@google/genai`) para generar código **Appian SAIL** y diagnosticar errores por texto, `.txt` o imagen usando **Google Gemini Flash** (capa gratuita), con entrada/salida de voz (Web Speech API nativa).

Reglas de negocio (todos los umbrales viven en `backend/config/appConfig.json`, nunca hardcodeados):
- **Cuota:** máximo `maxRequestsPerMinute` (8) en ventana deslizante de 60s; exceso devuelve HTTP `429` con `resetInSeconds`.
- **Auto-TXT:** si el contenido supera `autoTxtLineThreshold` (150) o se activa el interruptor manual, `PayloadNormalizerModule` lo empaqueta como `.txt` en memoria y marca `usedAutoTxt`.
- **Salida estructurada:** `spokenSummary` (lenguaje natural sin símbolos de código, apto para TTS) y `codeOutput` (SAIL puro y funcional).
- **Dominio SAIL:** `a!localVariables()`, `local!`/`ri!`, `a!forEach()` y `property()` para acceso seguro a campos.

## 3. Mejoras Aprobadas
- Forzar JSON en Gemini con `responseMimeType: 'application/json'` y `responseJsonSchema` (`object` con `spokenSummary` y `codeOutput` requeridos), más limpieza de fences y validación del parseo.
- Reintento interno único ante JSON inválido o error transitorio del proveedor, sin consumir cupo local adicional; fallo persistente devuelve HTTP `502`/`503`.
- Sanitizar `spokenSummary` antes de TTS (eliminar `a!`, `local!`, `ri!` y símbolos de código); TTS lee únicamente `spokenSummary`.
- `GEMINI_API_KEY` desde variables de entorno; `apiKeyOverride` es de escritura y nunca se devuelve ni se registra en logs.
- Límites estrictos de tamaño y MIME en `upload.js` / `attachmentValidator.js` (compresión de imágenes pendiente como mejora opcional).
- Caché por huella SHA-256 del payload para evitar llamadas duplicadas a Gemini.
- Versión objetivo de Appian (`appianVersion`) configurable en caliente e inyectada en `systemInstruction`.
- Trazas operativas en memoria (`ObservabilityModule`: `GET|DELETE /api/logs`).

## 4. Invariantes y Decisiones por Defecto
- `ConfigModule` es la única fuente de `appianVersion`, `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel` y `ttsRate`; `updateConfig(partialData)` recarga en caliente sin reiniciar.
- `TrafficControlModule` se ejecuta **antes** de `AIOrchestratorModule`; ámbito del contador: global por instancia local, en memoria.
- `PayloadNormalizerModule` (backend) es la fuente de verdad de `usedAutoTxt`; el frontend solo previsualiza o activa el modo manual.
- Ninguna regla de dominio ni formato de salida se delega al criterio libre del modelo: se inyecta vía `systemInstruction` + schema.
- Todo archivo ≤ 150 líneas, toda función ≤ 30 líneas, cero hardcoding (según `AGENTS.md`).
- Modelo por defecto (`gemini-3.5-flash-lite`), `appianVersion` (`26.9`), límites MIME/bytes y suite de pruebas ya fijados en `backend/config/appConfig.json` y `backend/tests/`.

## 5. Fases a Desarrollar
Ejecución incremental: una fase a la vez y detención para validación antes de avanzar.

- **Fase 0 (completada):** contrato canónico aprobado y documentos sincronizados (`PROJECT_SPEC_aprobado.md`, `archivos.md`, skills).
- **Fase 1 (completada):** `appConfig.json`, `ConfigModule`, `rateLimiter` (8 RPM), `/api/config`, `/api/rate-status` y tests de contrato/cuota.
- **Fase 2 (completada):** `payloadNormalizer`, `aiService` (schema + reintento), `server.js` + `aiRoutes.js` con `POST /api/process` (texto, `.txt`, imagen) y tests.
- **Fase 3 (completada):** Frontend base, `ConfigModal.jsx`, `useMediaIO`, `InputPanel.jsx`, `CodeEditorBox.jsx`, `OutputPanel.jsx` y cuenta regresiva de `429`.
- **Fase 4 (completada):** Endurecimiento (validación SAIL, caché, backoff del proveedor, límites Multer, sanitización TTS, trazas `/api/logs`, E2E y auditoría de líneas).

## 6. Rediseño UI Dual Theme (`plan/UI_THEME_SPEC.md`) — Decisiones y Fases
Cambio exclusivamente de capa visual en frontend (sin impacto en backend, motores caja negra ni contratos de `archivos.md`).

### Decisiones Aprobadas
- **Temas y defecto:** `data-theme="dark"` (*Estilo Raycast*) por defecto y `data-theme="light"` (*Estudio Flotante*), persistidos en `localStorage` con script anti-FOUC.
- **Cabecera:** icono minimalista a la izquierda del título; botón toggle **Sol / Luna** accesible entre el badge de cuota/estado y `Ajustes`.
- **Salida y `Copiar Respuesta`:** mantener comportamiento actual de la UI (solo ajuste de estilos y colores); `Copiar Respuesta` dentro del bloque de respuesta solo cuando hay salida, preservando `spokenSummary`, TTS y `codeOutput`.
- **Trazas flotantes:** pestaña colapsable inferior izquierda con altura máxima, `z-index` menor al modal de `Ajustes` y cierre por clic fuera o `Escape`.
- **Modal de `Ajustes` y estados:** adaptados a ambos temas con estética minimalista y moderna.

### Fases de Implementación UI
- **Fase UI-1 (completada):** Tokens CSS (`themes.css`), `color-scheme`, constante `THEME` en `uiConfig.js`, script anti-FOUC en `index.html` y hook `useTheme.js`.
- **Fase UI-2 (completada):** Rediseño de `AppHeader.jsx`, `UiIcons.jsx`, botón toggle Sol/Luna y conexión en `App.jsx`.
- **Fase UI-3 (completada):** Rediseño de paneles `Entrada` y `Salida` (`AppWorkspace`, `InputPanel`, `OutputPanel`, `CodeEditorBox`, `ImagePreview`).
- **Fase UI-4 (completada):** Consola de `Trazas` flotante (`LogDrawer.jsx`) y tematización del Modal de `Ajustes` (`ConfigModal.jsx`, `EditableSelect.jsx`) + estados de error/cuota.
- **Fase UI-5 (completada):** Verificación visual en ambos temas (`light`/`dark`), contraste, responsive, atajos (`Ctrl + V`, `Ctrl + Enter`), límite ≤ 150 líneas/archivo y regresión.

## 7. Ingesta Híbrida de URLs y Depuración Iterativa Stateless (`plan/SPEC_URL_Y_DEPURACION.md`)

### Decisiones Aprobadas
- **Transporte (`POST /api/process`):** mantiene `multipart/form-data` (`Multer 2` + `imageFile` comprimido en cliente); añade únicamente los campos de texto `mode` (`"generate"` | `"debug"`, defecto `"generate"`) y `previousCode` (presente solo si `mode === "debug"`). Se descartan imágenes en Base64.
- **Política anti-SSRF y config (`backend/config/appConfig.json`):** permite cualquier URL pública `http:`/`https:` (sin *allowlist*), bloqueando otros protocolos, hosts/IPs privadas, loopback y link-local (`localhost`, `127.0.0.1`, `::1`, `10.*`, `172.16-31.*`, `192.168.*`, `169.254.*`) y validando el destino final ante redirecciones. Nuevas claves: `urlFetchTimeoutMs: 5000`, `urlMaxBytes: 1048576` (1 MB) y `urlMaxChars: 12000`; solo `Content-Type` `text/html` o `text/plain`.
- **Parseo HTML nativo (sin dependencias):** sin `cheerio` ni librerías externas; extrae y preserva primero `<pre>`/`<code>` como bloques Markdown, elimina `<script>`, `<style>`, `<nav>`, `<header>`, `<footer>` y resto de tags HTML mediante regex limpias, decodifica entidades básicas y trunca a `urlMaxChars` (`12000`).
- **Orden caché vs. red:** consultar `payloadCache` **antes** del `fetch` de red y de `rateLimiter` (huella con `prompt` con URL, `mode`, `previousCode`, adjuntos y config) para hits instantáneos (0 ms red, 0 cuota durante 300s). En miss de caché, `rateLimiter` corre antes del `fetch` saliente.
- **Fallback `googleSearch`:** omitir `responseJsonSchema` y `responseMimeType: 'application/json'` **únicamente** cuando `urlFallbackRequired === true` con `tools: [{ googleSearch: {} }]`; exigir JSON estricto en prompt, parsear defensivamente (limpiando cercas ```` ```json ````) y validar con `sailValidator`. En flujo normal se mantiene `responseJsonSchema` sin cambios.
- **Depuración iterativa volátil (RAM):** `debugContext` (`{ previousCode, previousExplanation, iteration }` o `null`) solo en `useState` (prohibido `localStorage`/`sessionStorage`). Botón único dinámico (*"Enviar corrección"* en modo debug), cancelación con `×` o *"Limpiar"*, reset automático `debugContext = null` tras respuesta exitosa y `previousExplanation` exclusivo de UI (no viaja al backend).
- **Auto-TXT y `meta`:** el contenido extraído de URL y `previousCode` no cuentan para `autoTxtLineThreshold: 150`. La respuesta `200 OK` incluye `"meta": { "urlExtractionStatus": "none" | "extracted" | "fallback_search" | "failed" }` para trazas en `LogDrawer` e indicador discreto en `OutputPanel`.

### Fases de Implementación (URL y Depuración)
- **Fase UD-1 (completada):** Config (`urlFetchTimeoutMs`, `urlMaxBytes`, `urlMaxChars`) + extractor aislado anti-SSRF y limpieza HTML nativa (`backend/utils/urlSecurity.js`, `backend/utils/htmlCleaner.js`, `backend/services/urlExtractor.js`) + `backend/tests/urlExtractor.test.js`.
- **Fase UD-2 (completada):** Integración de ingesta híbrida de URLs y fallback `googleSearch` en `aiRoutes.js`, `payloadNormalizer.js`, `aiInstructions.js`, `aiService.js` y `logger.js`, devolviendo `meta.urlExtractionStatus` + tests unitarios y E2E.
- **Fase UD-3 (completada):** Soporte `mode: "debug"` y `previousCode` en `POST /api/process`, `payloadNormalizer.js`, `aiInstructions.js` y `payloadCache.js` + tests de caché, cuota y regresión.
- **Fase UD-4 (completada):** Depuración iterativa volátil en frontend (`useAppState.js`, `apiService.js`, `OutputPanel.jsx`, `InputPanel.jsx`, `DebugModeBanner.jsx`) e indicador discreto `meta.urlExtractionStatus` con tokens Dual Theme + tests frontend.
- **Fase UD-5 (completada):** Validación integral (`npm run lint`, `npm test` incl. `lineAudit.test.js`, `npm --prefix frontend run build`) y cierre documental (`resumen.md`, `archivos.md`, skills, `README.md`).
