# Especificación Técnica: Grounding en Documentación Oficial y Control Anti-Alucinación (`SPEC_OFFICIAL_DOCS_GROUNDING.md`)

> **Proyecto:** Appian SAIL Assistant (`Appian-App`)  
> **Fase:** `OD-1` — Alcance 1 (Configuración editable de fuentes oficiales, extracción especializada de documentación oficial Appian, grounding controlado por versión/dominio y trazabilidad).  
> **Destinatario:** Antigravity IDE (Agente Desarrollador).

---

## 1. Objetivo y Alcance
Dotar a **Appian-App** de un sistema configurable y auditable de consulta a documentación oficial de Appian para minimizar alucinaciones de parámetros o sintaxis SAIL, permitiendo:
1. Hacer **`appianVersion` opcional** (`string | null`, ej. `"26.12"`, `"26.9"` o vacío/null para modo agnóstico moderno).
2. Configurar en tiempo real desde la UI (**Ajustes**) y persistir en `backend/config/appConfig.json` el bloque **`officialDocs`**, incluyendo:
   - `enabled`: activar/desactivar grounding automático en búsqueda web.
   - `restrictToAllowedDomains`: alternar entre búsqueda **estricta** solo en `allowedDomains` (`true`) o búsqueda **abierta con prioridad** en fuentes oficiales (`false`).
   - `allowedDomains`: lista editable de orígenes oficiales (por defecto `["https://docs.appian.com", "https://community.appian.com"]`).
   - `docPathSegment`: segmento de ruta para documentación de referencia (por defecto `"/suite/help/"`).
   - `fallbackToAnyVersion`: permitir rutas de otras versiones dentro de `docPathSegment` cuando no exista coincidencia exacta con `appianVersion`.
3. Extraer limpiamente las secciones técnicas clave (firma, parámetros, compatibilidad, `Old versions` y ejemplos SAIL) cuando se ingiera una URL cuyo origen coincida dinámicamente con `officialDocs.allowedDomains` y cuya ruta incluya `officialDocs.docPathSegment` (por defecto `"/suite/help/"`).
4. Auditar en `meta.geminiTrace` las fuentes consultadas, el modo de grounding y la versión detectada.

---

## 2. Reglas de Ingeniería Innegociables
- **Modularidad estricta:** Máximo **150 líneas por archivo** y **30 líneas por función** (debe pasar `npm test`, incluyendo `backend/tests/lineAudit.test.js`).
- **Cero hardcoding:** Dominios, rutas (`docPathSegment`) y umbrales deben leerse desde `backend/config/appConfig.json` vía `configModule`.
- **Seguridad y privacidad:**
  - Mantener protección anti-SSRF en `urlExtractor.js` y `urlSecurity.js`.
  - No realizar peticiones `HEAD`/`GET` adicionales sobre redirects `vertexaisearch.cloud.google.com`.
  - No exponer secretos (`apiKeyOverride`, `.env`, `.secrets.json`) ni parámetros `?query` sensibles en `meta.geminiTrace`.
  - Tratar todo contenido extraído de URLs como dato externo no confiable (anti-prompt-injection).
- **UI Dual Theme:** El toggle **Sol/Luna** ya existe en `AppHeader.jsx`; **no** añadir ni mover controles de tema en `AppHeader` ni `ConfigModal`. Los nuevos componentes deben usar exclusivamente tokens CSS de `frontend/src/styles/themes.css` (cero colores hex literales).
- **Criterio de cierre obligatorio:** Ejecutar y aprobar `npm run lint`, `npm test` y `npm --prefix frontend run build`.

---

## 3. Contrato de Configuración (`backend/config/appConfig.json`)

### 3.1 Estructura JSON
Actualizar `backend/config/appConfig.json` agregando `officialDocs` y permitiendo `appianVersion` opcional:

```json
{
  "appianVersion": "26.12",
  "maxRequestsPerMinute": 8,
  "autoTxtLineThreshold": 150,
  "aiModel": "gemini-3.5-flash-lite",
  "ttsRate": 1,
  "port": 3001,
  "officialDocs": {
    "enabled": true,
    "restrictToAllowedDomains": true,
    "allowedDomains": [
      "https://docs.appian.com",
      "https://community.appian.com"
    ],
    "docPathSegment": "/suite/help/",
    "fallbackToAnyVersion": true
  }
}
```

### 3.2 Reglas de Validación (`backend/config/configValidator.js`)
- `appianVersion`: opcional (`null`, `""` normalizado a `null`, o `string` no vacío con formato válido como `"26.12"`, máx. 20 caracteres).
- `officialDocs`: objeto requerido (con fallback seguro a valores por defecto si falta en disco):
  - `enabled`: `boolean`.
  - `restrictToAllowedDomains`: `boolean`.
  - `fallbackToAnyVersion`: `boolean`.
  - `docPathSegment`: `string` no vacío que comience por `/` (por defecto `"/suite/help/"`).
  - `allowedDomains`: `Array<string>` (mínimo 1 dominio si `enabled && restrictToAllowedDomains` es `true`). Cada elemento debe ser una URL válida `https://...` sin credenciales embebidas (`username`/`password`), normalizada sin barra final (`/`) al guardar.
- Ante datos inválidos en `PUT /api/config`, devolver HTTP `400` `{ "status": "invalid_config", "message": "..." }`.

---

## 4. Diseño Backend

### 4.1 Limpiador Especializado de Documentación Appian (`backend/utils/appianDocCleaner.js` — Nuevo, ≤ 120 líneas)
Cuando `urlExtractor.js` descargue una URL de documentación oficial:
- Detectar dinámicamente (cero hardcoding) mediante `isAppianDocsUrl(urlString, officialDocsConfig)`:
  - Validar que el origen (`protocol + "//" + host`) coincida con alguno de los orígenes configurados en `officialDocsConfig.allowedDomains`.
  - Validar que `pathname` incluya `officialDocsConfig.docPathSegment` (por defecto `"/suite/help/"`).
- Extraer de forma priorizada el contenido técnico antes de aplicar el recorte `urlMaxChars`:
  1. Título principal (`# ...`) y firma de función/componente (ej. `a!gridField(...)`).
  2. Sección `Parameters` (nombres de parámetros, tipos y valores válidos).
  3. Secciones `Feature compatibility` y `Old versions` (crucial para diferencias entre versiones).
  4. Bloques de código dentro de `Examples`.
- Descartar menús laterales de navegación, banners de cookies, pies de página y listados largos de `Related recipes` para evitar que consuman el presupuesto de caracteres antes de llegar a los parámetros.
- Preservar intacta la protección anti-SSRF (`urlSecurity.js`) y el encapsulado anti-prompt-injection.

### 4.2 Activación Inteligente y Acotamiento de Búsqueda (`backend/services/aiService.js` + `backend/utils/groundingHelper.js` — Nuevo, ≤ 110 líneas)
Para no romper `lineAudit.test.js` en `aiService.js`, extraer la lógica de grounding a `backend/utils/groundingHelper.js`:
1. **Cuándo activar `tools: [{ googleSearch: {} }]`:**
   - Si `urlFallbackRequired === true` (comportamiento existente).
   - O si `config.officialDocs.enabled === true` **y** el prompt/código contiene disparadores técnicos de Appian: funciones `a!...`, dominios `recordType!`/`rule!`/`cons!`, códigos de error `APNX-...`, o `mode === "debug"`.
2. **Parseo defensivo y compatibilidad con JSON estructurado:**
   - Siempre que `tools: [{ googleSearch: {} }]` esté activo (tanto por fallback URL como por grounding proactivo), **omitir** `responseJsonSchema` y `responseMimeType`, exigir JSON estricto en el prompt y aplicar el mismo parseo JSON defensivo (limpieza de cercas ```` ```json ````) + `sailValidator` ya implementado en `aiService.js`.
3. **Aislamiento de `meta.urlExtractionStatus`:**
   - Cuando **no** haya URL en el prompt y se active grounding proactivo, mantener `meta.urlExtractionStatus: "none"`.
   - Reservar `"fallback_search"` exclusivamente para cuando existía una URL explícita y falló su extracción.
   - El estado del grounding proactivo se reporta en `meta.geminiTrace.grounding.mode`.
4. **Directiva de búsqueda y semántica de `restrictToAllowedDomains`:**
   - **Si `restrictToAllowedDomains === true`:**
     1. Inyectar en el contexto de búsqueda la instrucción de usar `site:<host>` (sin esquema `https://`, p. ej. `site:docs.appian.com`) para cada dominio en `allowedDomains`.
     2. Si `appianVersion` está definido (ej. `"26.12"`), priorizar `<docPathSegment>{appianVersion}/`. Si `fallbackToAnyVersion === true`, permitir también otras versiones dentro de `docPathSegment` cuando no exista página exacta.
     3. Clasificar cada chunk recuperado con `isOfficial: boolean` comparando su dominio/título contra `allowedDomains`.
     4. Si no se recuperan fuentes oficiales confirmadas, instruir al modelo a indicar brevemente en `spokenSummary` que no se encontró confirmación directa en los dominios permitidos.
   - **Si `restrictToAllowedDomains === false`:** Instruir a Gemini a priorizar `allowedDomains` (y `appianVersion` si existe), permitiendo consultar fuentes técnicas abiertas si el tema no se encuentra en la documentación oficial.
5. **Extracción y sanitización de `groundingChunks` (Opción A — sin `HEAD`):**
   - **No realizar peticiones `HEAD` adicionales** para resolver redirects `vertexaisearch.cloud.google.com` (evita latencia extra y riesgos SSRF).
   - Leer `response.candidates?.[0]?.groundingMetadata?.groundingChunks` (si existe).
   - Extraer `title` y `uri` sanitizado (sin `?query` sensibles) directamente desde `chunk.web`.
   - Determinar `isOfficial` comparando dominio/título contra `allowedDomains`.
   - Intentar extraer `docVersion` (`/suite/help/(\d+\.\d+)/` o patrón de versión en `title`/`uri`); si no es determinable, asignar `docVersion: null`.

### 4.3 Reglas Anti-Alucinación en `backend/services/aiInstructions.js`
Actualizar la construcción de `systemInstruction`:
- **Manejo de `appianVersion`:**
  - Si `appianVersion` está definido: exigir sintaxis y parámetros compatibles con esa versión.
  - Si `appianVersion` es `null`/vacío: generar SAIL moderno estándar (Appian 24.x–26.x: `a!localVariables`, `a!forEach`, `recordType!`, evitando `load()`, `with()` y `todatasubset()` sobre `a!queryRecordType()`).
- **Cero invención de parámetros:** Prohibir inventar parámetros o funciones `a!...` que no estén confirmados en la documentación recuperada o en la especificación SAIL estándar.
- **Honestidad técnica (Fail-Safe):** Si algún parámetro o comportamiento específico de versión no pudo confirmarse en las fuentes recuperadas, o si `restrictToAllowedDomains === true` y no hay confirmación directa en los dominios permitidos, indicarlo brevemente en `spokenSummary` en lugar de inventar sintaxis.
- **Reconciliación de versiones:** Si se recupera documentación de una versión distinta a `appianVersion` (por `fallbackToAnyVersion: true`), usarla como base válida verificando cambios en `Old versions`.

### 4.4 Extensión de `meta.geminiTrace` (`backend/utils/geminiTrace.js`) y Huella de Caché (`backend/utils/payloadCache.js`)
Añadir al contrato sanitizado de `meta.geminiTrace` los siguientes campos:
```json
"grounding": {
  "enabled": true,
  "mode": "official_url | official_search_restricted | official_search_open | model_only",
  "restrictToAllowedDomains": true,
  "preferredVersion": "26.12",
  "sources": [
    {
      "title": "Read-Only Grid Component",
      "url": "https://docs.appian.com/suite/help/26.12/...",
      "isOfficial": true,
      "docVersion": "26.12"
    }
  ]
}
```
- `appianVersion` en la raíz de `geminiTrace` devolverá la versión configurada o `"auto"` cuando sea `null`.
- `docVersion` en cada elemento de `sources` es `string | null` (`null` si no es determinable).
- **`backend/utils/payloadCache.js`:** incluir `officialDocs` efectivo y `appianVersion ?? "auto"` dentro de la huella SHA-256 para evitar servir respuestas cacheadas cuando cambie la configuración de grounding o versión.

---

## 5. Diseño Frontend

### 5.1 Modal de Ajustes (`ConfigModal.jsx` + `OfficialDocsConfigSection.jsx`)
Dado que `ConfigModal.jsx` tiene actualmente **140 líneas** (límite: 150), **no** incrustar el formulario nuevo directamente en `ConfigModal.jsx`.
1. **Crear `frontend/src/components/OfficialDocsConfigSection.jsx` (≤ 110 líneas):**
   - Renderiza la sección **"Documentación Oficial y Grounding"**:
     - Checkbox: `Activar grounding en documentación oficial` (`officialDocs.enabled`).
     - Checkbox: `Restringir búsqueda solo a dominios permitidos` (`officialDocs.restrictToAllowedDomains`).
     - Checkbox: `Permitir fallback a otras versiones de Appian` (`officialDocs.fallbackToAnyVersion`).
     - Campo editable de `Segmento de ruta de docs` (`officialDocs.docPathSegment`, defecto `"/suite/help/"`) si aplica.
     - Lista/textarea editable de `Dominios permitidos` (`officialDocs.allowedDomains`, uno por línea o separados por coma, con botón para restaurar valores por defecto).
   - Actualizar el campo `Versión de Appian` en `ConfigModal.jsx` para indicar claramente que es **opcional** (placeholder: `Ej. 26.12 (opcional — automático)`), permitiendo guardarlo vacío.
2. **Validación y manejo de errores en cliente:** Validar antes de llamar a `PUT /api/config` que `allowedDomains` contenga URLs `https://` válidas y mostrar el error devuelto por el backend (`400 invalid_config`) usando exclusivamente tokens CSS de `themes.css`.
3. **Botón de Tema UI:** El toggle **Sol/Luna** ya existente en `AppHeader.jsx` cubre el cambio de tema (`dark` / `light`); **no** añadir ni mover controles de tema en `AppHeader` ni `ConfigModal`.

### 5.2 Inspector Técnico (`GeminiTracePanel.jsx` + `GroundingTraceSection.jsx`)
Dado que `GeminiTracePanel.jsx` tiene actualmente **144 líneas** (límite: 150):
1. **Crear `frontend/src/components/GroundingTraceSection.jsx` (≤ 80 líneas):**
   - Renderizar dentro de `GeminiTracePanel.jsx` (manteniendo `GeminiTracePanel.jsx` **≤ 148 líneas**).
   - Mostrar badge de modo traducido:
     - `official_search_restricted` → `Docs Oficiales Estricto`
     - `official_search_open` → `Docs Oficiales + Abierto`
     - `official_url` → `URL Oficial`
     - `model_only` → `Solo Modelo`
   - Mostrar versión preferida (`preferredVersion` o `"auto"`).
   - Listar `sources` con título, etiqueta `Oficial` / `Externa`, `docVersion` (solo si no es `null`) y enlace seguro (`target="_blank" rel="noopener noreferrer"`).
   - Estilizar exclusivamente con tokens CSS de `frontend/src/styles/themes.css`.

---

## 6. Tests y Criterios de Aceptación
1. **Ampliar `backend/tests/config.test.js`:** `appianVersion` opcional (`""` → `null`) y validación completa de `officialDocs` (`enabled`, `restrictToAllowedDomains`, `fallbackToAnyVersion`, `docPathSegment` y `allowedDomains`).
2. **Actualizar `backend/tests/payloadCache.test.js`:** verificar que cambiar `officialDocs` o alternar `appianVersion` entre `"26.12"` y `null` invalida/separa la huella SHA-256.
3. **Crear `backend/tests/appianDocCleaner.test.js`:** detección dinámica `isAppianDocsUrl(urlString, officialDocsConfig)` (sin hardcoding), priorización de título/firma, `Parameters`, `Feature compatibility`, `Old versions` y `Examples`, y descarte de navegación/cookies/`Related recipes`.
4. **Crear `backend/tests/groundingHelper.test.js`:** disparadores de activación, construcción de directivas `site:<host>` sin esquema, clasificación `isOfficial`, extracción sanitizada de `groundingChunks` (sin `HEAD`, sin `?query`, `docVersion: null` si no es determinable).
5. **Actualizar/ampliar `backend/tests/aiService.test.js` y `backend/tests/geminiTrace.test.js`:** `meta.urlExtractionStatus: "none"` en grounding proactivo sin URL, omisión de `responseJsonSchema`/`responseMimeType` + parseo defensivo cuando `googleSearch` está activo, y estructura `meta.geminiTrace.grounding` + `appianVersion: "auto"`.
6. **Validación obligatoria antes de cierre:**
   - `npm run lint`
   - `npm test` (incluyendo `lineAudit.test.js` con ≤ 150 líneas/archivo y ≤ 30 líneas/función)
   - `npm --prefix frontend run build`

---

## 7. Plan de Fases Pequeñas de Implementación
- **Fase 1 — Contrato de Config y Caché (Backend) (completada):** `appConfig.json`, `configModule.js`, `configValidator.js`, `payloadCache.js`, `config.test.js`, `payloadCache.test.js`.
- **Fase 2 — Extractor Especializado Appian (Backend) (completada):** `appianDocCleaner.js`, integración en `urlExtractor.js`, `appianDocCleaner.test.js`.
- **Fase 3 — Motor de Grounding, Prompting y Traza (Backend) (completada):** `groundingHelper.js`, `aiService.js`, `aiInstructions.js`, `geminiTrace.js`, `groundingHelper.test.js`, `aiService.test.js`, `geminiTrace.test.js`.
- **Fase 4 — UI Ajustes e Inspector de Grounding (Frontend) (completada):** `OfficialDocsConfigSection.jsx`, `ConfigModal.jsx`, `GroundingTraceSection.jsx`, `GeminiTracePanel.jsx`, `uiConfig.js`, tests frontend.
- **Fase 5 — Validación Integral y Cierre Documental (completada):** `npm run lint`, `npm test`, `npm --prefix frontend run build`, actualización de `resumen.md` y verificación documental.
