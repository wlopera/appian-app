---
name: ai-contract-guard
description: Invariantes del contrato canónico de IA, config, cuota, Auto-TXT, caché, validación SAIL y secretos.
---

# Skill: Guardián del Contrato de IA

Aplica estos invariantes al tocar backend, contratos de `archivos.md`, `apiService.js` o `useMediaIO.js`:

1. **Configuración canónica:** `ConfigModule` (`backend/config/configModule.js`, `configValidator.js`, `appConfig.json`) es fuente única de `appianVersion`, `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel` y `ttsRate`. `apiKeyOverride` es solo escritura en `backend/config/.secrets.json` (`0600`); `GET /api/config` devuelve `null`.
2. **Salida estructurada:** `backend/services/aiService.js` exige `responseMimeType: 'application/json'`, `responseJsonSchema` con `spokenSummary` y `codeOutput` requeridos (`nullable: false`), `temperature: 0.1` y limpieza de fences. Prohibido emitir `explicacion_hablada` o `codigo_appian`.
3. **Validación y caché:** `backend/utils/sailValidator.js` rechaza claves legacy, `load(`/`with(`, paréntesis desbalanceados y tokens de código en `spokenSummary`. `backend/utils/payloadCache.js` usa huella SHA-256 con TTL configurable.
4. **Reintentos y errores:** un único reintento con backoff ante JSON/SAIL inválido o error transitorio sin descontar cuota local; persistencia devuelve HTTP `502`/`503` (`status: 'provider_error'`). Validación de payload/config devuelve HTTP `400`.
5. **Cuota y adjuntos:** `backend/middlewares/rateLimiter.js` corre antes de la IA (ventana 60s, exceso HTTP `429` + `Retry-After`). `upload.js`, `attachmentValidator.js` y `payloadNormalizer.js` aplican límites de `appConfig.json` y fijan `usedAutoTxt`.
6. **Trazas, voz y secretos:** `GET|DELETE /api/logs` no debe registrar claves ni `GEMINI_API_KEY`. TTS lee solo `spokenSummary` sanitizado (`ttsSanitizer.js`).
7. **Verificación:** `npm --prefix backend run lint && npm --prefix backend test`.
