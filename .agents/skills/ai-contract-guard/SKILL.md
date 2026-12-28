---
name: ai-contract-guard
description: Invariantes del contrato canónico de IA, config, cuota, Auto-TXT, caché, validación SAIL y secretos.
---

# Skill: Guardián del Contrato de IA

Aplica estos invariantes al tocar backend, contratos de `archivos.md`, `apiService.js` o `useMediaIO.js`:

1. **Configuración canónica:** `ConfigModule` (`backend/config/configModule.js`, `configValidator.js`, `appConfig.json`) es fuente única de `appianVersion`, `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel` y `ttsRate`. `apiKeyOverride` es solo escritura en `backend/config/.secrets.json` (`0600`); `GET /api/config` devuelve `null`.
2. **Salida estructurada:** `backend/services/aiService.js` exige `responseMimeType: 'application/json'`, `responseJsonSchema` con `spokenSummary` y `codeOutput` requeridos (`nullable: false`), `temperature: 0.1` y limpieza de fences. Prohibido emitir `explicacion_hablada` o `codigo_appian`. **Excepción controlada (fallback `googleSearch`):** solo cuando `urlFallbackRequired === true`, se omiten `responseJsonSchema` y `responseMimeType`, se activa `tools: [{ googleSearch: {} }]`, se exige JSON estricto en el prompt, se parsea defensivamente (limpiando cercas ```` ```json ````) y se valida con `sailValidator`. La respuesta `200 OK` incluye `meta: { urlExtractionStatus: "none" | "extracted" | "fallback_search" | "failed" }`.
3. **Validación y caché:** `backend/utils/sailValidator.js` rechaza claves legacy, `load(`/`with(`, paréntesis desbalanceados y tokens de código en `spokenSummary`. `backend/utils/payloadCache.js` usa huella SHA-256 con TTL configurable incluyendo `prompt` (con URL), `mode`, `previousCode`, adjuntos y config, y se evalúa **antes** del `fetch` de URL y de `rateLimiter`.
4. **Reintentos y errores:** un único reintento con backoff ante JSON/SAIL inválido o error transitorio sin descontar cuota local; persistencia devuelve HTTP `502`/`503` (`status: 'provider_error'`). Validación de payload/config devuelve HTTP `400`.
5. **Cuota, adjuntos y modo debug:** `backend/middlewares/rateLimiter.js` corre tras un miss de caché y antes de `urlExtractor` y la IA (ventana 60s, exceso HTTP `429` + `Retry-After`). `POST /api/process` mantiene `multipart/form-data` (sin imágenes Base64); `upload.js`, `attachmentValidator.js` y `payloadNormalizer.js` aplican límites de `appConfig.json` y fijan `usedAutoTxt` excluyendo contenido URL y `previousCode` de `autoTxtLineThreshold`. `debugContext` vive solo en `useState` (sin `localStorage`/`sessionStorage`) y `previousExplanation` es exclusivo de UI.
6. **Ingesta URL anti-SSRF sin dependencias:** permitir solo URLs públicas `http:`/`https:`, bloqueando hosts/IPs privadas, loopback y link-local y validando el destino final ante redirecciones. Aceptar solo `Content-Type` `text/html` o `text/plain`, respetando `urlFetchTimeoutMs`, `urlMaxBytes`, `urlMaxChars`, `urlMaxRedirects` y `urlMinContentChars` desde `appConfig.json`. Parsear/limpiar HTML de forma nativa sin dependencias externas preservando bloques `<pre>`/`<code>`.
7. **Trazas, voz y secretos:** `GET|DELETE /api/logs` no debe registrar claves, `GEMINI_API_KEY` ni parámetros `query` de URLs. TTS lee solo `spokenSummary` sanitizado (`ttsSanitizer.js`).
8. **Verificación:** `npm --prefix backend run lint && npm --prefix backend test`.
