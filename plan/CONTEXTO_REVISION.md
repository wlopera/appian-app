# Contexto Completo del Proyecto — Appian SAIL Assistant (Appian-App)

> **Foto consolidada de solo lectura** (fecha: `2026-12-28`). Pensada para compartir con chats de IA externos (Gemini, ChatGPT, Claude, etc.) que solo revisarán o comentarán el proyecto sin editar archivos. No contiene credenciales ni secretos.

---

## 1. Propósito, Stack y Estado Actual
- **Propósito:** aplicación web local para generar código **Appian SAIL** y diagnosticar errores a partir de texto, archivos `.txt`, capturas de pantalla o URLs públicas, con depuración iterativa volátil en RAM, historial vertical tipo chat con inspector técnico (`meta.geminiTrace`), dictado/lectura por voz (STT/TTS) y **Dual Theme** (`dark` / `light`).
- **Stack:**
  - **Frontend:** React 19, Vite 8, Tailwind 4, Web Speech API.
  - **Backend:** Node.js, Express 5, Multer 2, `@google/genai` 3.
- **Estado de fases (todas completadas, sin pendientes técnicos conocidos):**
  - Fases `0–4`: Core backend/frontend y endurecimiento.
  - Fases `UI-1..UI-5`: Sistema Dual Theme (`dark` por defecto / `light`).
  - Fases `UD-1..UD-5`: Ingesta híbrida de URLs anti-SSRF con fallback `googleSearch` y depuración iterativa volátil en RAM.
  - Fases `HC-1..HC-4`: Traza sanitizada `meta.geminiTrace`, historial volátil por historia e imágenes en RAM, modal vertical tipo chat Gemini con inspector técnico y lightbox.
- **Comandos canónicos:**
  - Arranque local (Windows): `run.bat` (o `npm --prefix backend start` + `npm --prefix frontend run dev`).
  - Validación: `npm run lint`, `npm test` (incluye `backend/tests/lineAudit.test.js`) y `npm --prefix frontend run build`.

---

## 2. Arquitectura Modular (7 Módulos) y Mapa de Archivos

| Módulo | Responsabilidad |
| :--- | :--- |
| **`ConfigModule`** | Fuente única de configuración (`appConfig.json`) con recarga en caliente y validación; `apiKeyOverride` es solo escritura en `.secrets.json` (`0600`). |
| **`TrafficControlModule`** | Control de cuota por ventana deslizante de 60s; se ejecuta tras un miss de caché y antes de `urlExtractor` y la IA. |
| **`PayloadNormalizerModule`** | Valida MIME/bytes, fija `usedAutoTxt` (excluyendo contenido URL y `previousCode`), extrae URLs públicas anti-SSRF y soporta `mode` (`generate`/`debug`) y `previousCode`. |
| **`AIOrchestratorModule`** | Orquesta `@google/genai` (`temperature: 0.1`, `responseJsonSchema`), caché SHA-256 con TTL, fallback condicional `googleSearch`, reintento único con backoff, validación SAIL y `meta.geminiTrace`. |
| **`ObservabilityModule`** | Trazas en memoria (máx. 50 backend / 30 frontend) vía `GET\|DELETE /api/logs` y panel inferior `LogDrawer`. |
| **`IOMediaModule`** | STT/TTS nativos (Web Speech API), portapapeles y compresión de imágenes en cliente antes del envío; TTS lee solo `spokenSummary` sanitizado. |
| **`UIThemeModule`** | Dual Theme `dark` (defecto) / `light` con tokens CSS, `data-theme`, `localStorage` (`appian-sail-theme`) y script anti-FOUC. |

### Rutas principales del repositorio
- **Raíz:** `package.json`, `run.bat`, `README.md`.
- **Backend core:** `backend/server.js`, `backend/aiRoutes.js`, `backend/package.json`.
- **Backend config:** `backend/config/{appConfig.json,configModule.js,configValidator.js}` (`backend/.env` y `backend/config/.secrets.json` son locales y no versionados).
- **Backend lógica:**
  - `backend/middlewares/{rateLimiter.js,upload.js}`
  - `backend/services/{aiInstructions.js,aiService.js,urlExtractor.js}`
  - `backend/utils/{attachmentValidator.js,geminiTrace.js,htmlCleaner.js,logger.js,payloadCache.js,payloadNormalizer.js,sailValidator.js,urlSecurity.js}`
- **Backend tests:** `backend/tests/{aiService,config,debugMode,e2e,geminiTrace,lineAudit,payloadCache,payloadNormalizer,process,rateLimiter,sailValidator,uploadLimits,urlExtractor,urlIntegration}.test.js` + `backend/tests/helpers/{fixture.js,processForm.js}`.
- **Frontend base:** `frontend/index.html`, `frontend/vite.config.js`, `frontend/eslint.config.js`, `frontend/src/{main.jsx,App.jsx,index.css}`, `frontend/src/styles/themes.css`, `frontend/src/config/uiConfig.js`.
- **Frontend hooks/services/utils:**
  - `frontend/src/hooks/{useAppState,useMediaIO,useRateCountdown,useStoryHistory,useSystemLogs,useTheme}.js`
  - `frontend/src/services/apiService.js`
  - `frontend/src/utils/{debugSession,imageCompressor,imagePreview,storyHistory,ttsSanitizer,workspaceProps}.js` (+ sus `.test.js`: `debugSession`, `imageCompressor`, `imagePreview`, `storyHistory`, `ttsSanitizer`).
- **Frontend UI:** `frontend/src/components/{AppHeader,AppWorkspace,CodeEditorBox,ConfigModal,DebugModeBanner,EditableSelect,GeminiTracePanel,HistoryModal,HistoryTurnCard,ImagePreview,InputPanel,LogDrawer,OutputPanel,UiIcons}.jsx`.
- **Especificaciones históricas (`plan/`):** `PROJECT_SPEC_aprobado.md`, `UI_THEME_SPEC.md`, `SPEC_URL_Y_DEPURACION.md`, `SPEC_HISTORIAL_CHAT_GEMINI.md`.

---

## 3. Flujo Principal de Procesamiento (`POST /api/process`)
1. **Cliente:** si hay imagen adjunta, se comprime en cliente (`imageCompressor.js`) antes del envío y se crea `ObjectURL` seguro para vista previa e historial.
2. **Transporte:** envío `multipart/form-data` con `prompt`, adjuntos opcionales (`autoTxtFile`, `imageFile`), `autoTxtManual`, `mode` (`generate`/`debug`) y `previousCode` (solo en `debug`).
3. **`normalizePayload` (sin fetch):** valida límites MIME/bytes y calcula `usedAutoTxt` (excluyendo contenido URL y `previousCode` del umbral `autoTxtLineThreshold`).
4. **`payloadCache` (antes de red y cuota):** huella SHA-256 con `prompt` (incluyendo URL), `mode`, `previousCode`, adjuntos y config. Un **hit** responde de inmediato (0 ms red, 0 cuota) con `fromCache: true, attempts: 0, durationMs: 0`.
5. **`rateLimiter`:** si hubo miss de caché, valida la ventana deslizante de 60s (`maxRequestsPerMinute: 8`); si se excede, devuelve HTTP `429` + header `Retry-After`.
6. **`urlExtractor`:** si el prompt contiene una URL pública `http:`/`https:`, realiza fetch anti-SSRF (timeout 5s, máx. 1 MB, máx. 5 redirecciones, `text/html` o `text/plain`) y limpia el HTML nativamente preservando `<pre>`/`<code>`. Si falla o el contenido es insuficiente, marca `urlFallbackRequired = true`.
7. **`aiService` (`@google/genai`):** `temperature: 0.1` con `responseMimeType: 'application/json'` y `responseJsonSchema` (`spokenSummary` y `codeOutput` obligatorios). **Solo** si `urlFallbackRequired === true`, omite `responseJsonSchema`/`responseMimeType`, activa `tools: [{ googleSearch: {} }]` y parsea defensivamente. Realiza **1 reintento interno con backoff** sin descontar cuota local adicional.
8. **`sailValidator`:** verifica ausencia de claves legacy, `load(`/`with(`, paréntesis balanceados y tokens de código dentro de `spokenSummary`.
9. **Respuesta y UI:** devuelve resultado junto con `meta.urlExtractionStatus`, `meta.geminiTrace` y `rateLimit`. En frontend se renderiza la salida, se habilita TTS sanitizado solo sobre `spokenSummary`, se limpia `debugContext` si era iteración `debug` y se actualiza el turno en `useStoryHistory` (incluidos fallos `400`/`429`/`502`/`503`/red).

---

## 4. Contratos de API y Datos

### `GET /api/config` & `PUT /api/config`
```json
{ "appianVersion": "26.9", "maxRequestsPerMinute": 8, "autoTxtLineThreshold": 150, "aiModel": "gemini-3.5-flash-lite", "apiKeyOverride": null, "ttsRate": 1 }
```
- `apiKeyOverride` se guarda aparte en `backend/config/.secrets.json`; `GET` siempre devuelve `null`. Error de validación: HTTP `400` `{ "status": "invalid_config", "message": "..." }`.

### `POST /api/process` (`multipart/form-data`)
- **Entrada:** `prompt` (requerido), `autoTxtFile` (`.txt`, opc.), `imageFile` (`image/*`, opc.), `autoTxtManual` (`boolean`, opc.), `mode` (`"generate"|"debug"`, opc., defecto `"generate"`), `previousCode` (`string`, opc., solo si `mode === "debug"`).
- **`200 OK`:** `{ "status": "success", "data": { "spokenSummary": "...", "codeOutput": "...", "usedAutoTxt": true }, "meta": { "urlExtractionStatus": "none|extracted|fallback_search|failed", "geminiTrace": { ... } }, "rateLimit": { "remaining": 7, "limit": 8, "resetInSeconds": 58 } }`
- **`400`:** `{ "status": "invalid_request", "message": "...", "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }`
- **`429`:** `{ "status": "rate_limited", "message": "...", "rateLimit": { "remaining": 0, "limit": 8, "resetInSeconds": 24 }, "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }`
- **`502`/`503`:** `{ "status": "provider_error", "message": "No se pudo obtener una respuesta válida del proveedor de IA.", "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }`
- **`500`:** `{ "status": "internal_error", "message": "Error interno del servidor." }`
- **Campos canónicos de `meta.geminiTrace`:** `timestamp`, `model`, `appianVersion`, `temperature`, `mode`, `usedAutoTxt`, `urlExtractionStatus`, `usedGoogleSearchFallback`, `fromCache`, `attempts`, `durationMs`, `systemInstruction` y `parts` (las imágenes usan `{ kind: "image", mimeType, bytes, base64Length }` en vez de `base64` crudo; sin `?query` sensibles ni `apiKey`/`apiKeyOverride`).

### `GET /api/rate-status`
```json
{ "remaining": 8, "limit": 8, "resetInSeconds": 0 }
```

### `GET /api/logs` & `DELETE /api/logs`
- `GET`: `{ "logs": [{ "id": "...", "timestamp": "HH:MM:SS", "level": "INFO|WARN|ERROR", "source": "...", "message": "...", "detail": "string|null" }] }`
- `DELETE`: `{ "ok": true }`

### Tema UI (`localStorage`)
```json
{ "storageKey": "appian-sail-theme", "attribute": "data-theme", "values": ["dark", "light"], "defaultTheme": "dark" }
```

---

## 5. Configuración Operativa Actual (`backend/config/appConfig.json`)
- **IA y Appian:** `aiModel: "gemini-3.5-flash-lite"`, `appianVersion: "26.9"`, `ttsRate: 1`, `port: 3001`.
- **Cuota y Auto-TXT:** `maxRequestsPerMinute: 8` (ventana `60s`), `autoTxtLineThreshold: 150`.
- **Caché:** `enabled: true`, `maxEntries: 64`, `ttlSeconds: 300`.
- **Adjuntos:** máx. `1 MB` texto (`maxTextBytes`), `2 MB` archivo/imagen (`maxFileBytes` / `maxImageBytes`), `maxFiles: 2`.
- **Ingesta URL:** `urlFetchTimeoutMs: 5000`, `urlMaxBytes: 1 MB`, `urlMaxChars: 12000`, `urlMaxRedirects: 5`, `urlMinContentChars: 50`, `urlAllowedContentTypes: ["text/html", "text/plain"]`.
- **Traza:** `trace: { enabled: true, maxPartChars: 20000, maxSystemInstructionChars: 12000 }`.

---

## 6. Reglas de Ingeniería, Dominio SAIL, UI y Seguridad
- **Modularidad:** máximo **150 líneas por archivo** y **30 líneas por función** (auditado por `backend/tests/lineAudit.test.js`); cero hardcoding.
- **Dominio SAIL:** compatible con `appianVersion`; usar `a!localVariables()`, `local!`/`ri!`, `a!forEach()` y `property()`. Prohibidos `load()`, `with()`, claves legacy (`explicacion_hablada`, `codigo_appian`) y tokens de código dentro de `spokenSummary`. En `mode: "debug"`, corrección quirúrgica sobre `previousCode`; el contenido URL se trata como dato externo no confiable (anti-prompt-injection).
- **Estado volátil y seguridad:**
  - Backend *stateless* (sin historial en disco ni RAM).
  - `debugContext` e historial (`useStoryHistory`) viven exclusivamente en React `useState` (prohibido `localStorage`/`sessionStorage`); `generate` reinicia la historia revocando `ObjectURL`s, `debug` acumula turnos, con revocación segura para React StrictMode.
  - Anti-SSRF bloqueando protocolos no `http:`/`https:`, hosts/IPs privadas, loopback y link-local, validando el destino final ante redirecciones.
  - Prohibido exponer `GEMINI_API_KEY`, `backend/.env`, `backend/config/.secrets.json`, `apiKeyOverride`, parámetros `?query` sensibles o `base64` crudo.
- **Dual Theme y capas UI:** uso exclusivo de tokens CSS en `frontend/src/styles/themes.css` (cero hex literales), script anti-FOUC en `frontend/index.html`, `LogDrawer` pegado al margen inferior a ancho completo (`z-40`) < `ConfigModal` / `HistoryModal` (`z-50`) < lightbox interno (`z-[60]`).
  - Nota de margen ajustado (≤ 150 líneas): `ConfigModal.jsx` (140), `GeminiTracePanel.jsx` (144), `HistoryTurnCard.jsx` (148) y `UiIcons.jsx` (148).

---

## 7. Resumen de Ajustes y Evolución Reciente
- **Core Fases 0–4:** arquitectura modular, `ConfigModule` en caliente, `rateLimiter`, Auto-TXT, `responseJsonSchema`, validación SAIL, caché SHA-256, reintentos con backoff, sanitización TTS, `/api/logs` y auditoría de líneas.
- **Dual Theme (`UI-1..UI-5`):** rediseño completo `dark` (*Raycast*, defecto) / `light` (*Estudio Flotante*) con tokens CSS, anti-FOUC y toggle en cabecera.
- **Caché y media:** evaluación de `payloadCache` antes de `rateLimiter` y compresión de imágenes en cliente (`imageCompressor.js`).
- **URLs y depuración (`UD-1..UD-5`):** extractor híbrido anti-SSRF con limpieza HTML nativa y fallback `googleSearch`, más depuración iterativa volátil en RAM (`DebugModeBanner`, `mode: "debug"` y `previousCode`).
- **Refinamientos UI:** aclaradas superficies internas de texto en modo oscuro (`Entrada`, `Salida`, `Trazas`) con contraste WCAG AA; eliminado el interruptor manual Auto-TXT en `InputPanel` (manteniendo detección automática por umbral); corregida vista previa de imagen en React StrictMode (`ImagePreview.jsx` / `imagePreview.js`).
- **Historial chat Gemini e inspector técnico (`HC-1..HC-4`):** traza sanitizada `meta.geminiTrace` en `POST /api/process`, `useStoryHistory` / `storyHistory.js` volátil en RAM, propagación de `httpStatus`/`meta` en errores desde `apiService.js`, botón **Historial** en `AppHeader`, `HistoryModal`, `HistoryTurnCard`, `GeminiTracePanel` y lightbox `z-[60]`.
- **Rediseño `LogDrawer`:** barra inferior fija a ancho completo clicable en toda el área con ícono de maximizar a la derecha y panel expandido con `×`, cierre por clic fuera/`Escape` y soporte Dual Theme.
