# archivos.md - Mapa de Arquitectura, Rutas y Contratos

## 1. Arquitectura Modular (≤ 150 líneas/archivo, ≤ 30 líneas/función)
1. **`ConfigModule`** (`backend/config/{appConfig.json,configModule.js,configValidator.js}` + `.secrets.json` `0600`): `getConfig()` y `updateConfig(partialData)` para `appianVersion` (opcional, `string | null`), `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel`, `ttsRate` y `officialDocs` (`enabled`, `restrictToAllowedDomains`, `allowedDomains`, `docPathSegment`, `fallbackToAnyVersion`); `apiKeyOverride` es solo escritura (nunca se devuelve ni registra).
2. **`TrafficControlModule`** (`backend/middlewares/rateLimiter.js`): ventana deslizante de 60s ejecutada tras un miss de `payloadCache` y antes de `urlExtractor` y la IA; hits de caché y reintentos internos no consumen cuota.
3. **`PayloadNormalizerModule`** (`backend/middlewares/upload.js`, `backend/utils/{attachmentValidator.js,payloadNormalizer.js}`, `backend/services/urlExtractor.js`, `backend/utils/{urlSecurity.js,htmlCleaner.js,appianDocCleaner.js,debugReferenceProcessor.js}`): valida límites MIME/bytes de `appConfig.json` (`maxTextBytes` cubre `prompt + previousCode + debugDocReference`), fija `usedAutoTxt` excluyendo contenido URL, `previousCode` y `debugDocReference`, integra extracción híbrida de URLs (con limpieza priorizada vía `appianDocCleaner.js` cuando coincide dinámicamente con `officialDocs`) y soporte para `mode` (`generate`/`debug`), `previousCode` y `debugDocReference` (solo `mode: "debug"`, ignorado silenciosamente en `generate`, `payloadNormalizer.js` 100% síncrono/sin red). `debugReferenceProcessor.js` extrae hasta 2 URLs válidas post-caché/post-`rateLimiter` con prioridad de texto Designer bajo `urlMaxChars`.
4. **`AIOrchestratorModule`** (`backend/services/{aiInstructions.js,aiService.js}`, `backend/utils/{aiResilience.js,sailValidator.js,payloadCache.js,geminiTrace.js,groundingHelper.js}`): `@google/genai` (`temperature: 0.1`, `responseMimeType: 'application/json'`, `responseJsonSchema`), validación SAIL (sin `load(`/`with(`, paréntesis balanceados, sin claves legacy), caché SHA-256 con TTL evaluada **antes** del `fetch` de URL (incluyendo `mode`, `previousCode`, `debugDocReference` normalizado solo en `mode: "debug"`, `officialDocs` y `appianVersion` normalizado en la huella), `tools: [{ googleSearch: {} }]` por fallback URL o grounding proactivo (`officialDocs.enabled`), salvo en `mode: "debug"` sin URL en `prompt` cuando el texto Designer alcanza `urlMinContentChars` (no se activa `googleSearch`, ni proactivo ni fallback, para preservar `responseJsonSchema`), omitiendo `responseJsonSchema`/`responseMimeType` con parseo defensivo + `sailValidator`, timeout configurable (`ai.requestTimeoutMs: 60000`, `abortSignal` + `Promise.race`, HTTP `504` sin reintento), degradación única sin `googleSearch` ante `429 RESOURCE_EXHAUSTED`, reintento único con backoff, `publicMessage` claro para timeout/cuota externa y traza sanitizada `meta.geminiTrace` (incluyendo bloques `grounding` y `debugReference` sin resolver redirects con `HEAD`, sin secretos, sin texto crudo de referencia, sin `base64` crudo ni `?query`).
5. **`ObservabilityModule`** (`backend/utils/logger.js`, `frontend/src/hooks/useSystemLogs.js`, `frontend/src/components/LogDrawer.jsx`): trazas en memoria (máx. 50 backend / 30 frontend) vía `GET|DELETE /api/logs`.
6. **`IOMediaModule`** (`frontend/src/hooks/useMediaIO.js`, `frontend/src/utils/ttsSanitizer.js`, `frontend/src/utils/imageCompressor.js`): STT/TTS nativos (Web Speech API), portapapeles y compresión de imágenes en cliente antes del envío; TTS lee solo `spokenSummary` sanitizado.
7. **`UIThemeModule`** (`frontend/index.html`, `frontend/src/styles/themes.css`, `frontend/src/hooks/useTheme.js`, `frontend/src/config/uiConfig.js`, `frontend/src/components/UiIcons.jsx`): Dual Theme `dark` (defecto) / `light`, persistido en `localStorage` (`appian-sail-theme`) con anti-FOUC.

## 2. Mapa Completo de Rutas Canónicas
- **Raíz:** `package.json`, `run.bat`, `AGENTS.md`, `rules.md`, `resumen.md`, `archivos.md`, `guia_optimizada.md`, `README.md`.
- **Backend core:** `backend/server.js`, `backend/aiRoutes.js`, `backend/package.json`.
- **Backend config:** `backend/config/appConfig.json`, `backend/config/configModule.js`, `backend/config/configValidator.js` (y `.secrets.json` local, no versionado).
- **Backend lógica:** `backend/middlewares/{rateLimiter.js,upload.js}`, `backend/services/{aiInstructions.js,aiService.js,urlExtractor.js}`, `backend/utils/{aiResilience.js,appianDocCleaner.js,attachmentValidator.js,debugReferenceProcessor.js,geminiTrace.js,groundingHelper.js,htmlCleaner.js,logger.js,payloadCache.js,payloadNormalizer.js,sailValidator.js,urlSecurity.js}`.
- **Backend tests:** `backend/tests/{aiResilience,aiService,appianDocCleaner,config,debugMode,debugReferencePipeline,debugReferenceProcessor,e2e,geminiTrace,groundingHelper,lineAudit,payloadCache,payloadNormalizer,process,rateLimiter,sailValidator,uploadLimits,urlExtractor,urlIntegration}.test.js` + `backend/tests/helpers/{fixture.js,processForm.js}`.
- **Frontend base:** `frontend/index.html`, `frontend/vite.config.js`, `frontend/eslint.config.js`, `frontend/src/{main.jsx,App.jsx,index.css}`, `frontend/src/styles/themes.css`, `frontend/src/config/uiConfig.js`.
- **Frontend hooks/services/utils:** `frontend/src/hooks/{useAppState,useMediaIO,useRateCountdown,useStoryHistory,useSystemLogs,useTheme}.js`, `frontend/src/services/apiService.js`, `frontend/src/utils/{apiService.test.js,debugSession.js,debugSession.test.js,imageCompressor.js,imageCompressor.test.js,imagePreview.js,imagePreview.test.js,officialDocsConfig.js,officialDocsConfig.test.js,storyHistory.js,storyHistory.test.js,ttsSanitizer.js,ttsSanitizer.test.js,workspaceProps.js}`.
- **Frontend UI:** `frontend/src/components/{AppHeader,AppWorkspace,CodeEditorBox,ConfigModal,DebugModeBanner,DebugReferenceInput,EditableSelect,GeminiTracePanel,GroundingTraceSection,HistoryModal,HistoryTurnCard,ImagePreview,InputPanel,LogDrawer,OfficialDocsConfigSection,OutputPanel,UiIcons}.jsx`.
- **Skills / Specs:** `.agents/skills/{ai-contract-guard,appian-sail-expert,debug-docs-param-audit,official-docs-grounding,ui-theme-guard}/SKILL.md`, `plan/{PROJECT_SPEC_aprobado.md,UI_THEME_SPEC.md,SPEC_URL_Y_DEPURACION.md,SPEC_HISTORIAL_CHAT_GEMINI.md,SPEC_OFFICIAL_DOCS_GROUNDING.md,SPEC_DEBUG_DOCS_AND_PARAM_AUDIT.md,PROJECT_SPEC.md}`.

## 3. Flujo de Eventos y Estados
| Evento / Acción | Disparador | Carga Útil | Efecto / Respuesta |
| :--- | :--- | :--- | :--- |
| `CONFIG_UPDATED` | Guardar en `ConfigModal` | `{ appianVersion?, maxRequestsPerMinute, autoTxtLineThreshold, aiModel, ttsRate, officialDocs, apiKeyOverride? }` | Persiste y recarga en caliente (`400 invalid_config` si falla validación). |
| `PAYLOAD_THRESHOLD_EXCEEDED` | Líneas > `autoTxtLineThreshold` | `{ rawText, lineCount }` | Empaqueta en `.txt` en memoria y marca `usedAutoTxt: true`. |
| `AI_REQUEST_SUBMITTED` | Clic `Enviar` / `Enviar corrección` / `Ctrl + Enter` | `FormData` (`prompt`, adjuntos, `autoTxtManual?`, `mode`, `previousCode?`, `debugDocReference?`) | Comprime imagen en cliente → estado `LOADING` → `normalizePayload` (síncrono, sin fetch) → `payloadCache` (hit = 0 ms red / 0 cuota) → `rateLimiter` → `urlExtractor` / `debugReferenceProcessor` (si hay URL o referencia debug) → `aiService`. |
| `RATE_LIMIT_REACHED` | Peticiones ≥ `maxRequestsPerMinute` | `{ resetInSeconds, remaining: 0 }` | HTTP `429`, header `Retry-After` y cuenta regresiva en UI. |
| `AI_PROVIDER_ERROR` | JSON/SAIL inválido o error transitorio | `{ attempt: 1 }` | Reintento único con backoff (sin consumir cuota local); luego HTTP `502`/`503`. |
| `AI_RESPONSE_RECEIVED` | Respuesta válida o hit de caché | `{ spokenSummary, codeOutput, usedAutoTxt, meta? }` | Renderiza explicación, código e indicador discreto `meta.urlExtractionStatus` (`"none"` en grounding proactivo sin URL; estado de grounding en `meta.geminiTrace.grounding`); habilita TTS solo de `spokenSummary`, resetea `debugContext = null` al cerrar una iteración debug y resuelve el `StoryTurn` en `useStoryHistory` (incluyendo fallos `400`/`429`/`502`/`503`/red). |
| `DEBUG_MODE_TOGGLED` | Botón *Depurar / Corregir* en `OutputPanel` o `×` / *Limpiar* | `{ previousCode, previousExplanation, iteration, docReference } \| null` | Gestiona `debugContext` volátil en `useState` (`docReference: ""` inicial, colapsado por defecto en `DebugReferenceInput`, sin `localStorage`/`sessionStorage`) y alterna la etiqueta del botón único (*Enviar corrección*). |
| `TTS_TOGGLE_REQUESTED` | Clic `Escuchar` / `Detener voz` | `{ text: spokenSummary, rate }` | Síntesis de voz sanitizada sin símbolos técnicos. |
| `THEME_TOGGLED` | Botón Sol/Luna en `AppHeader` | `{ theme: 'dark' \| 'light' }` | Actualiza `data-theme`, persiste en `localStorage` y aplica tokens CSS. |
| `HISTORY_MODAL_TOGGLED` | Botón *Historial* en `AppHeader` / `Escape` / clic fuera | `{ open, turns, onClearHistory }` | Abre/cierra `HistoryModal` (`z-50`) con hilo cronológico `StoryTurn` volátil en RAM (`useStoryHistory`: reinicia en `generate` revocando `ObjectURL`s, acumula en `debug` y registra fallos `400`/`429`/`502`/`503`/red), `GeminiTracePanel` y lightbox interno (`z-[60]`). |
| `LOGS_SYNCED` / `LOGS_CLEARED` | Abrir/Actualizar/Limpiar `LogDrawer` | `GET / DELETE /api/logs` | Sincroniza o vacía trazas en memoria (`LogDrawer` `z-40` < `ConfigModal` / `HistoryModal` `z-50` < lightbox `z-[60]`). |

## 4. Contratos de Interfaz (API & Datos)
### A. `GET /api/config` & `PUT /api/config`
```json
{
  "appianVersion": "26.9",
  "maxRequestsPerMinute": 8,
  "autoTxtLineThreshold": 150,
  "aiModel": "gemini-3.5-flash-lite",
  "apiKeyOverride": null,
  "ttsRate": 1,
  "officialDocs": {
    "enabled": true,
    "restrictToAllowedDomains": true,
    "allowedDomains": ["https://docs.appian.com", "https://community.appian.com"],
    "docPathSegment": "/suite/help/",
    "fallbackToAnyVersion": true
  }
}
```
> `appianVersion` es opcional (`string | null`; `""` se normaliza a `null`). `apiKeyOverride` se persiste aparte en `backend/config/.secrets.json`; `GET` siempre devuelve `null`. Error de validación: HTTP `400` `{ "status": "invalid_config", "message": "..." }`.

### B. `POST /api/process` (`multipart/form-data`)
- Campos: `prompt` (requerido), `autoTxtFile` (`.txt`, opc.), `imageFile` (`image/*`, opc.), `autoTxtManual` (`boolean`, opc.), `mode` (`"generate"|"debug"`, opc., defecto `"generate"`), `previousCode` (`string`, opc., solo si `mode === "debug"`), `debugDocReference` (`string`, opc., solo `mode === "debug"`; ignorado silenciosamente si `mode !== "debug"`; `maxTextBytes` valida `prompt + previousCode + debugDocReference`).
- **`200 OK`:** `{ "status": "success", "data": { "spokenSummary": "...", "codeOutput": "...", "usedAutoTxt": true }, "meta": { "urlExtractionStatus": "none|extracted|fallback_search|failed", "geminiTrace": { ... } }, "rateLimit": { "remaining": 7, "limit": 8, "resetInSeconds": 58 } }`
- **`400`:** `{ "status": "invalid_request", "message": "...", "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }` (prompt/MIME/tamaño/Multer/JSON inválido).
- **`429`:** `{ "status": "rate_limited", "message": "...", "rateLimit": { "remaining": 0, "limit": 8, "resetInSeconds": 24 }, "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }`
- **`502`/`503`/`504`:** `{ "status": "provider_error", "message": "No se pudo obtener una respuesta válida del proveedor de IA." | "<mensaje específico de cuota externa 429 o timeout 504>", "meta?": { "urlExtractionStatus": "...", "geminiTrace": { ... } } }` (si `googleSearch` devuelve `429 RESOURCE_EXHAUSTED`, el backend degrada una vez automáticamente sin búsqueda web antes de fallar; en cliente, `apiService.js` aplica `AbortController` con `TIMING.requestTimeoutMs: 70000` y botón `Cancelar`).
- **`500`:** `{ "status": "internal_error", "message": "Error interno del servidor." }`

> Campos canónicos de `meta.geminiTrace`: `timestamp`, `model`, `appianVersion` (`"auto"` cuando sea `null`), `temperature`, `mode`, `usedAutoTxt`, `urlExtractionStatus`, `usedGoogleSearchFallback`, `fromCache`, `attempts`, `durationMs`, `systemInstruction`, `grounding` (`{ enabled, mode, restrictToAllowedDomains, preferredVersion, sources }`, con `docVersion: string | null`), `debugReference` (`{ provided, hasUrls, hasDesignerText, extractedChars }`, sin texto crudo ni `?query`) y `parts` (con descriptor `{ kind: "image", mimeType, bytes, base64Length }` en lugar de `base64` crudo, sin `?query` sensibles ni `apiKey`/`apiKeyOverride`). En grounding proactivo sin URL, `meta.urlExtractionStatus` permanece `"none"` (`"fallback_search"` se reserva a URLs explícitas fallidas). Si `prompt` no contiene URLs pero `debugDocReference` sí, `meta.urlExtractionStatus` refleja esa extracción; en `mode: "debug"` sin URL en `prompt`, si el texto de Designer alcanza `urlMinContentChars` (con o sin URL fallida en `debugDocReference`), **no** se activa `googleSearch` (ni proactivo ni fallback).

### C. `GET /api/rate-status`
```json
{ "remaining": 8, "limit": 8, "resetInSeconds": 0 }
```

### D. `GET /api/logs` & `DELETE /api/logs`
- `GET`: `{ "logs": [{ "id": "...", "timestamp": "HH:MM:SS", "level": "INFO|WARN|ERROR", "source": "...", "message": "...", "detail": "string|null" }] }`
- `DELETE`: `{ "ok": true }`

### E. Tema UI (`localStorage`)
```json
{ "storageKey": "appian-sail-theme", "attribute": "data-theme", "values": ["dark", "light"], "defaultTheme": "dark" }
```

## 5. Tabla de Lectura Mínima por Área (Ahorro de Tokens)
| Área del cambio | Skill a cargar | Archivos exactos a abrir | Validación recomendada |
| :--- | :--- | :--- | :--- |
| Config / Ajustes | `ai-contract-guard` | `backend/config/{appConfig.json,configModule.js,configValidator.js}`, `frontend/src/components/ConfigModal.jsx`, `frontend/src/config/uiConfig.js` | `npm run lint && npm test` |
| Cuota / HTTP 429 | `ai-contract-guard` | `backend/middlewares/rateLimiter.js`, `frontend/src/hooks/useRateCountdown.js` | `npm --prefix backend test` |
| Auto-TXT / Adjuntos | `ai-contract-guard` | `backend/middlewares/upload.js`, `backend/utils/{attachmentValidator.js,payloadNormalizer.js}`, `frontend/src/utils/imageCompressor.js`, `frontend/src/config/uiConfig.js` | `npm run lint && npm test` |
| IA / SAIL / Caché | `appian-sail-expert` + `ai-contract-guard` | `backend/services/{aiInstructions.js,aiService.js}`, `backend/utils/{sailValidator.js,payloadCache.js,geminiTrace.js}` | `npm --prefix backend run lint && npm --prefix backend test` |
| UI / Dual Theme | `ui-theme-guard` | `frontend/src/styles/themes.css`, `frontend/src/config/uiConfig.js`, componente puntual | `npm --prefix frontend run lint && npm --prefix frontend test` |
| Voz STT / TTS | `ai-contract-guard` | `frontend/src/hooks/useMediaIO.js`, `frontend/src/utils/ttsSanitizer.js` | `npm --prefix frontend test` |
| Trazas / Logs | `ui-theme-guard` | `backend/utils/logger.js`, `frontend/src/hooks/useSystemLogs.js`, `frontend/src/components/LogDrawer.jsx` | `npm run lint && npm test` |
| URLs / Depuración | `ai-contract-guard` + `appian-sail-expert` | `backend/aiRoutes.js`, `backend/config/appConfig.json`, `backend/services/{urlExtractor,aiInstructions,aiService}.js`, `backend/utils/{urlSecurity,htmlCleaner,payloadNormalizer,payloadCache}.js`, `frontend/src/hooks/useAppState.js`, `frontend/src/services/apiService.js`, `frontend/src/utils/debugSession.js`, `frontend/src/components/{InputPanel,OutputPanel,DebugModeBanner}.jsx` | `npm run lint && npm test` |
| Historial / Traza | `ai-contract-guard` + `ui-theme-guard` | `backend/utils/geminiTrace.js`, `frontend/src/config/uiConfig.js`, `frontend/src/services/apiService.js`, `frontend/src/utils/{storyHistory.js,storyHistory.test.js}`, `frontend/src/hooks/{useStoryHistory.js,useAppState.js}`, `frontend/src/components/{AppHeader,GeminiTracePanel,HistoryModal,HistoryTurnCard,UiIcons}.jsx`, `frontend/src/App.jsx` | `npm run lint && npm test` |
| Grounding Docs | `official-docs-grounding` + `ai-contract-guard` + `ui-theme-guard` | `backend/config/{appConfig.json,configModule.js,configValidator.js}`, `backend/utils/{appianDocCleaner,groundingHelper,geminiTrace,payloadCache}.js`, `backend/services/{urlExtractor,aiInstructions,aiService}.js`, `frontend/src/config/uiConfig.js`, `frontend/src/utils/officialDocsConfig.js`, `frontend/src/components/{ConfigModal,OfficialDocsConfigSection,GeminiTracePanel,GroundingTraceSection}.jsx` | `npm run lint && npm test` |
| Debug Docs / Params | `debug-docs-param-audit` + `ai-contract-guard` + `appian-sail-expert` + `ui-theme-guard` | `backend/aiRoutes.js`, `backend/utils/{attachmentValidator,debugReferenceProcessor,groundingHelper,payloadNormalizer,payloadCache,geminiTrace}.js`, `backend/services/{urlExtractor,aiInstructions,aiService}.js`, `frontend/src/config/uiConfig.js`, `frontend/src/services/apiService.js`, `frontend/src/hooks/useAppState.js`, `frontend/src/utils/debugSession.js`, `frontend/src/components/{DebugModeBanner,DebugReferenceInput,GeminiTracePanel,GroundingTraceSection}.jsx` | `npm run lint && npm test && npm --prefix frontend run build` |
