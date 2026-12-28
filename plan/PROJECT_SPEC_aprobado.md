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
