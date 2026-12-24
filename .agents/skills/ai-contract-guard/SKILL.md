---
name: ai-contract-guard
description: Invariantes repetibles del contrato canónico de IA (salida estructurada, cuota, auto-TXT y secreto de API key) para cualquier fase de implementación.
---

# Skill: Guardián del Contrato de IA

Aplica estos invariantes en cada módulo que toque `archivos.md` o `plan/PROJECT_SPEC_aprobado.md`.

1. **Nombres canónicos:** la API y los prompts usan `spokenSummary` y `codeOutput`. Los nombres antiguos `explicacion_hablada` y `codigo_appian` solo se mencionan como alias documentales; nunca se emiten en respuestas HTTP.
2. **Salida estructurada:** en `services/aiService.js` configurar `responseMimeType: 'application/json'` y `responseJsonSchema` con `type: 'object'`, `properties.spokenSummary` y `properties.codeOutput` (`type: 'string'`, `nullable: false`) y `required: ['spokenSummary', 'codeOutput']`. Limpiar fences de markdown, validar `JSON.parse` y comprobar ambos campos antes de responder.
3. **Reintento y error:** ante JSON inválido o error transitorio del proveedor, reintentar una sola vez con backoff; el reintento no consume cupo del limitador local. Si persiste, responder HTTP `502`/`503` con `status: 'provider_error'`.
4. **Cuota:** `middlewares/rateLimiter.js` se ejecuta antes de invocar Gemini; ventana deslizante de 60s con `maxRequestsPerMinute` leído de `ConfigModule`. El exceso devuelve HTTP `429` con `rateLimit.resetInSeconds` exacto.
5. **Auto-TXT:** `utils/payloadNormalizer.js` es la única fuente de `usedAutoTxt`; empaqueta en `.txt` en memoria si las líneas superan `autoTxtLineThreshold` o si `autoTxtManual` es `true`. Ningún umbral se escribe literal en la lógica.
6. **Voz y secretos:** `IOMediaModule` lee en TTS solo `spokenSummary` sanitizado (sin `a!`, `local!`, `ri!` ni símbolos de código). `GEMINI_API_KEY` permanece en variables de entorno; `apiKeyOverride` es de solo escritura, nunca se devuelve en `GET /api/config` ni se registra en logs.
