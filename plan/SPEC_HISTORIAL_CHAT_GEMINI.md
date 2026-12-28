# SPEC_HISTORIAL_CHAT_GEMINI.md — Historial de Consultas tipo Chat e Inspector Técnico de Gemini

## 1. Contexto y Objetivo Arquitectónico
Ampliar **Appian-App** (Stack: React 19, Vite 8, Tailwind 4 | Node.js, Express 5, `@google/genai` 3) para permitir revisar el **historial cronológico tipo chat (estilo Gemini)** de la **historia activa** dentro de una **modal grande vertical**, incluyendo tanto respuestas exitosas como intentos fallidos (`400`, `429`, `502`, `503` o error de red), además de un inspector técnico expandible (*"Ver consulta total enviada a Gemini"*) para validar `systemInstruction`, `parts` exactas, configuración, caché y fallback `googleSearch`.

### Invariantes obligatorios
1. **Backend *stateless*:** el servidor no almacena historial ni conversaciones en disco ni en RAM persistente; únicamente adjunta la traza de la petición actual en `meta.geminiTrace`.
2. **Historial 100% volátil en RAM del navegador:** almacenado exclusivamente en React `useState`. Prohibido usar `localStorage`, `sessionStorage` o persistencia en disco.
3. **Dual Theme (`dark` / `light`):** uso exclusivo de tokens CSS de `frontend/src/styles/themes.css` (`--bg-*`, `--text-*`, `--border-*`, `--shadow-*`, `--radius-*`, `--status-*`, `--focus-ring`). Cero colores hexadecimales literales en componentes.
4. **Cero hardcoding:** límites y parámetros operativos definidos en `backend/config/appConfig.json` y `frontend/src/config/uiConfig.js`.
5. **Límites de modularidad:** máximo **150 líneas por archivo** y **30 líneas por función**, auditados por `backend/tests/lineAudit.test.js`.
6. **Seguridad y ligereza:** prohibido exponer `apiKey`, `apiKeyOverride`, `backend/.env`, `backend/config/.secrets.json`, parámetros `query` sensibles de URLs o cadenas `base64` crudas de imágenes en `meta.geminiTrace`.

---

## 2. Ciclo de Vida Volátil por Historia y Manejo de Imágenes

### 2.1. Reglas de ciclo de vida
- **Nueva consulta (`mode: "generate"`):** limpia la historia previa (revocando todos sus `ObjectURL`s) e inicia una nueva historia con el **Turno #1**.
- **Depurar / Corregir (`mode: "debug"`):** conserva la historia activa y agrega **Turno #2, #3...** al mismo hilo cronológico.
- **Botón *Limpiar* (`handleClearAll`):** limpia el espacio de trabajo, vacía todo el historial activo y revoca todos los `ObjectURL`s.
- **`F5` / recarga de pestaña / unmount:** al residir únicamente en `useState`, la historia desaparece automáticamente (y la limpieza de efecto revoca los `ObjectURL`s).

### 2.2. Manejo dual de imágenes (visual + auditoría sin sobrecarga)
- **Frontend (vista visual, cero tráfico extra de red):**
  - Al enviar un turno con `prepared.imageFile` (ya comprimido por `imageCompressor.js`), crea un `ObjectURL` local con `URL.createObjectURL(prepared.imageFile)`.
  - Almacena en el turno `{ url, name, mimeType, sizeBytes }`.
  - Muestra la miniatura clickeable en la burbuja del usuario con vista ampliada (*lightbox* `z-[60]`) dentro de la modal.
  - Revoca las URLs mediante `URL.revokeObjectURL(url)` al iniciar nueva historia, pulsar *Limpiar*, limpiar historial o desmontar definitivamente.
- **Backend (evidencia técnica, sin duplicar `base64`):**
  - En `meta.geminiTrace.parts`, reemplaza cualquier parte con `inlineData` por un descriptor compacto:
    ```json
    {
      "kind": "image",
      "mimeType": "image/webp",
      "bytes": 184320,
      "base64Length": 245760
    }
    ```

---

## 3. Contratos de Datos

### 3.1. Configuración backend (`backend/config/appConfig.json`)
```json
"trace": {
  "enabled": true,
  "maxPartChars": 20000,
  "maxSystemInstructionChars": 12000
}
```

### 3.2. Contrato retrocompatible `meta.geminiTrace` en `POST /api/process`
- **En `200 OK`:** mantiene `status`, `data: { spokenSummary, codeOutput, usedAutoTxt }`, `rateLimit` y `meta.urlExtractionStatus`, añadiendo `meta.geminiTrace`:
  ```json
  {
    "timestamp": "2026-12-28T18:39:00.000Z",
    "model": "gemini-3.5-flash-lite",
    "appianVersion": "26.9",
    "temperature": 0.1,
    "mode": "generate",
    "usedAutoTxt": false,
    "urlExtractionStatus": "none",
    "usedGoogleSearchFallback": false,
    "fromCache": false,
    "attempts": 1,
    "durationMs": 842,
    "systemInstruction": "...",
    "parts": [
      { "kind": "text", "text": "...", "charCount": 120, "truncated": false },
      { "kind": "image", "mimeType": "image/webp", "bytes": 184320, "base64Length": 245760 }
    ]
  }
  ```
- **En hits de `payloadCache`:** `aiService` persiste `geminiTrace` dentro de la entrada en caché y al servir un hit devuelve `{ ...cached.meta.geminiTrace, fromCache: true, attempts: 0, durationMs: 0 }` sin consumir cuota.
- **En respuestas de error (`400`, `429`, `502`, `503`):** conserva `{ status, message, rateLimit? }` y añade opcionalmente `meta: { geminiTrace }` con el contexto seguro disponible hasta el punto del fallo (nunca secretos ni `base64` crudo).

### 3.3. Modelo de turno en React (`StoryTurn`)
```javascript
{
  id: string,
  turnNumber: number,          // 1, 2, 3...
  createdAt: string,           // ISO-8601 o HH:MM:SS
  mode: 'generate' | 'debug',
  debugIteration: number,      // 0 en generate, >= 1 en debug
  prompt: string,
  usedAutoTxt: boolean,
  detectedUrl: string | null,
  image: { url: string, name: string, mimeType: string, sizeBytes: number } | null,
  status: 'pending' | 'success' | 'error',
  response: { spokenSummary: string, codeOutput: string, urlExtractionStatus: string } | null,
  error: { httpStatus: number | null, statusCode: string | null, message: string } | null,
  geminiTrace: object | null,
}
```

---

## 4. Plan por Fases y Archivos Exactos a Crear / Modificar

### Fase HC-1 — Backend: Trazabilidad completa `meta.geminiTrace` (completada)
- **[MODIFY] `backend/config/appConfig.json`:** añadir objeto `trace` (`enabled`, `maxPartChars`, `maxSystemInstructionChars`).
- **[MODIFY] `backend/config/configModule.js`:** exponer `getTraceConfig()`.
- **[NEW] `backend/utils/geminiTrace.js`:** funciones puras `sanitizeTraceParts`, `buildGeminiTrace`, `buildCachedTrace`, `buildErrorTrace` (truncado por `appConfig.json`, sin secretos, sin `base64` crudo).
- **[MODIFY] `backend/services/aiService.js`:** medir `attempts` y `durationMs`, construir `geminiTrace` vía `geminiTrace.js` usando el `generateConfig` real (`systemInstruction`, `tools`), guardar `geminiTrace` en `payloadCache`, devolver `fromCache: true` en hits y adjuntar `trace` a `AiProviderError` en fallos. *(Cuidar margen: actualmente 146/150 líneas; extraer helpers si es necesario.)*
- **[MODIFY] `backend/aiRoutes.js`:** devolver `meta.geminiTrace` en `200 OK` (normal y caché) y en respuestas `400`/`429`/`502`/`503`. *(Actualmente 130/150 líneas.)*
- **[NEW] `backend/tests/geminiTrace.test.js`:** pruebas unitarias e integración (traza completa `generate`/`debug`, imagen sanitizada sin `base64`, URL extraída / fallback `googleSearch`, hit de caché con `fromCache: true`, y fallos `429`/`502`).
- **[MODIFY] `backend/tests/process.test.js`:** adaptar las 2 aserciones `assert.deepEqual` (líneas 17 y 75) para validar `meta.urlExtractionStatus` y `meta.geminiTrace` sin romper contratos existentes.
- **[MODIFY] `backend/package.json`:** añadir `utils/geminiTrace.js` y `tests/geminiTrace.test.js` al script `lint` (`node --check`).
- **Validación Fase HC-1:** `npm --prefix backend run lint && npm --prefix backend test`.

### Fase HC-2 — Frontend: Estado Volátil por Historia e Imágenes en RAM (completada)
- **[MODIFY] `frontend/src/config/uiConfig.js`:** añadir `HISTORY_UI` (umbral de colapso de prompt en burbuja, etiquetas, configuración de modal).
- **[MODIFY] `frontend/src/services/apiService.js`:** incluir `httpStatus: response.status` en `toResult` y garantizar propagación de `meta` también cuando `!response.ok`.
- **[NEW] `frontend/src/utils/storyHistory.js`:** utilidades puras (crear turno, resolver éxito/error, decidir reinicio en `generate` vs acumulación en `debug`, recolectar `ObjectURL`s a revocar, serializar consulta total técnica copiable).
- **[NEW] `frontend/src/hooks/useStoryHistory.js`:** hook con `useState([])`, `beginTurn`, `completeTurn`, `failTurn`, `clearHistory` y limpieza garantizada con `URL.revokeObjectURL` (compatible con React StrictMode).
- **[MODIFY] `frontend/src/hooks/useAppState.js`:** integrar `useStoryHistory`, conectar `handleSubmit`, `handleClearAll` y estado `historyOpen`. *(Actualmente 143/150 líneas; delegar toda la lógica de turnos a `useStoryHistory.js`.)*
- **[NEW] `frontend/src/utils/storyHistory.test.js`:** pruebas unitarias puras (nueva consulta reinicia, debug acumula, fallos registrados, recolección de URLs de imagen a revocar y formateo de copia técnica).
- **Validación Fase HC-2:** `npm --prefix frontend run lint && npm --prefix frontend test && npm --prefix backend test` (incluye `lineAudit.test.js`).

### Fase HC-3 — Frontend UI: Modal Grande Vertical Estilo Chat Gemini + Inspector Técnico + Lightbox (completada)
- **[MODIFY] `frontend/src/components/UiIcons.jsx`:** añadir iconos compactos `HistoryIcon`, `CopyIcon`, `CheckIcon`. *(Actualmente 122/150 líneas.)*
- **[MODIFY] `frontend/src/components/AppHeader.jsx`:** añadir botón **Historial** con contador de turnos de la historia activa (junto a Tema y Ajustes, 100% tokens Dual Theme).
- **[NEW] `frontend/src/components/HistoryTurnCard.jsx`:** diseño estilo chat Gemini — burbuja del usuario a la derecha (colapsable con `ChevronIcon` si es larga, badges de modo/Auto-TXT/URL, miniatura clickeable de imagen) y respuesta de Gemini a la izquierda (`spokenSummary`, tarjeta de código `SAIL` con scroll horizontal y botón *Copiar*, o tarjeta de error en fallos).
- **[NEW] `frontend/src/components/GeminiTracePanel.jsx`:** acordeón *"Ver consulta total enviada a Gemini"* (metadatos, `systemInstruction`, `parts` exactas, descriptor de imagen y botón *Copiar consulta técnica*).
- **[NEW] `frontend/src/components/HistoryModal.jsx`:** modal vertical grande (`max-w-4xl`, `max-h-[90vh]`, `z-50`, cierre con `Escape` y clic fuera, scroll cronológico, botón *Limpiar historia* y lightbox interno `z-[60]` para ampliar imágenes adjuntas).
- **[MODIFY] `frontend/src/App.jsx`:** conectar botón de `AppHeader` con `HistoryModal` (`open`, `onClose`, `turns`, `onClearHistory`).
- **Validación Fase HC-3:** `npm run lint && npm test && npm --prefix frontend run build` + verificación visual en tema `dark` y `light`.

### Fase HC-4 — Validación Integral y Cierre Documental (completada)
- Ejecutar `npm run lint`, `npm test` (incluyendo `backend/tests/lineAudit.test.js`) y `npm --prefix frontend run build`.
- Actualizar `resumen.md`, `archivos.md`, `README.md`, `.agents/skills/ai-contract-guard/SKILL.md`, `.agents/skills/ui-theme-guard/SKILL.md` y marcar fases completadas en `plan/SPEC_HISTORIAL_CHAT_GEMINI.md`.

---

## 5. Riesgos y Puntos de Atención Técnicos
- **Márgenes ajustados para `lineAudit.test.js` (`<= 150` líneas/archivo, `<= 30` líneas/función):**
  - `backend/services/aiService.js` (`146/150`).
  - `frontend/src/hooks/useAppState.js` (`143/150`).
  - `backend/aiRoutes.js` (`130/150`).
  - `frontend/src/components/UiIcons.jsx` (`122/150`).
- **Aserciones estrictas en tests existentes:** `assert.deepEqual` en `backend/tests/process.test.js` (líneas 17 y 75) requiere actualización al añadir `meta.geminiTrace`.
- **Lint manual en backend:** cada archivo nuevo (`utils/geminiTrace.js`, `tests/geminiTrace.test.js`) debe registrarse en el script `lint` de `backend/package.json`.
- **Gestión de `ObjectURL` en React StrictMode:** evitar revocar URLs prematuramente durante el doble montaje en desarrollo; revocar únicamente al reemplazar/limpiar historia o desmontar definitivamente.
- **Jerarquía de capas UI:** `LogDrawer` (`z-40`) < `ConfigModal` / `HistoryModal` (`z-50`) < lightbox de imagen (`z-[60]`).

---

## 6. Criterios de Aceptación
- [x] Una consulta nueva (`mode: "generate"`) reemplaza la historia previa y abre Turno #1; las iteraciones de depuración (`mode: "debug"`) agregan Turno #2, #3... en orden cronológico.
- [x] El botón **Limpiar** y recargar con **F5** vacían por completo la historia sin residuos en `localStorage`, `sessionStorage` ni disco.
- [x] Los intentos fallidos (`400`, `429`, `502`, `503` o error de red) aparecen registrados en el chat con su estado y detalle.
- [x] Las imágenes adjuntas se muestran como miniatura clickeable con lightbox ampliado en la modal; el backend nunca devuelve `base64` crudo en `meta.geminiTrace`.
- [x] El acordeón *"Ver consulta total enviada a Gemini"* muestra metadatos reales (`model`, `appianVersion`, `temperature`, `fromCache`, `usedGoogleSearchFallback`, `attempts`, `durationMs`), `systemInstruction` y `parts` sanitizadas con opción de copiar.
- [x] Ningún campo expone `apiKey`, `apiKeyOverride`, `.secrets.json` ni credenciales.
- [x] La UI respeta Dual Theme (`dark` y `light`) usando exclusivamente tokens CSS de `themes.css`, cierre con `Escape`/clic fuera y contraste legible.
- [x] `npm run lint`, `npm test` (incluyendo `lineAudit.test.js`) y `npm --prefix frontend run build` pasan sin errores.
