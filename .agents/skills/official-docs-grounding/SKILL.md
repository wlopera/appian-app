---
name: official-docs-grounding
description: Invariantes de grounding oficial Appian, limpieza de docs sin hardcoding, redirects sin HEAD y traza auditable.
---

# Skill: Grounding en Documentación Oficial Appian

Aplica estos invariantes al tocar `officialDocs`, `appianDocCleaner.js`, `groundingHelper.js`, `OfficialDocsConfigSection.jsx` o `GroundingTraceSection.jsx`:

1. **Configuración dinámica (cero hardcoding):** `officialDocs` (`enabled`, `restrictToAllowedDomains`, `allowedDomains`, `docPathSegment`, `fallbackToAnyVersion`) vive en `backend/config/appConfig.json` y `appianVersion` es opcional (`""` → `null`, `"auto"` en trazas). `isAppianDocsUrl(urlString, officialDocsConfig)` valida dinámicamente `origin` contra `allowedDomains` y `pathname.includes(docPathSegment)`.
2. **Búsqueda acotada y fail-safe:** usar `site:<host>` sin esquema (`https://`) para cada dominio en `allowedDomains`, priorizando `<docPathSegment>{appianVersion}/` cuando haya versión. Clasificar chunks con `isOfficial` contra `allowedDomains` y exigir aviso breve en `spokenSummary` si `restrictToAllowedDomains === true` sin fuentes oficiales confirmadas.
3. **Redirects `groundingChunks` (Opción A):** prohibido lanzar peticiones `HEAD`/`GET` adicionales sobre `vertexaisearch.cloud.google.com` (evita latencia y SSRF). Sanitizar `title`/`uri` (sin `?query` sensibles) directamente desde `chunk.web` y usar `docVersion: null` cuando no sea determinable.
4. **Aislamiento de contrato y caché:** siempre que `tools: [{ googleSearch: {} }]` esté activo (fallback URL o grounding proactivo), omitir `responseJsonSchema`/`responseMimeType` y aplicar parseo JSON defensivo + `sailValidator`. Mantener `meta.urlExtractionStatus: "none"` en grounding proactivo sin URL (reportar en `meta.geminiTrace.grounding.mode`; reservar `"fallback_search"` a URLs explícitas fallidas). Incluir `officialDocs` efectivo y `appianVersion ?? "auto"` en la huella SHA-256 de `payloadCache.js`.
5. **Modularidad y UI Dual Theme:** respetar el límite auditado por `lineAudit.test.js` (`≤ 150` líneas/archivo y `≤ 30` líneas/función). Tamaños reales con margen ajustado: `aiService.js` (149/150), `urlExtractor.js` (147/150), `GeminiTracePanel.jsx` (146/150), `ConfigModal.jsx` (142/150), `groundingHelper.js` (140/150), `appianDocCleaner.js` (117/150), `OfficialDocsConfigSection.jsx` (73/150), `GroundingTraceSection.jsx` (71/150). Usar solo tokens CSS de `themes.css`, enlaces con `target="_blank" rel="noopener noreferrer"`, y no duplicar ni mover el toggle Sol/Luna de `AppHeader.jsx`.
6. **Verificación:** `npm run lint`, `npm test` y `npm --prefix frontend run build`.
