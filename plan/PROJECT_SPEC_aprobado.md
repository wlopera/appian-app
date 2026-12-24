# PROJECT_SPEC_aprobado.md - Alcance y Fases Aprobadas

## 1. Decisión Canónica
- **Fuente canónica de módulos, eventos y contratos:** `archivos.md`.
- `plan/PROJECT_SPEC.md` conserva el dominio y las reglas de negocio; sus campos `explicacion_hablada` y `codigo_appian` se mapean a `spokenSummary` y `codeOutput` en todos los contratos, prompts y skills.
- **Rutas:** `POST /api/process`, `GET|PUT /api/config`, `GET /api/rate-status` (`server.js` + `aiRoutes.js`).
- **Módulos:** `ConfigModule`, `TrafficControlModule`, `PayloadNormalizerModule`, `AIOrchestratorModule`, `IOMediaModule`.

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
- Límites de tamaño y MIME en Multer y compresión de imágenes para proteger la cuota gratuita.
- Caché por huella del payload para evitar envíos duplicados.

## 4. Invariantes y Decisiones por Defecto
- `ConfigModule` es la única fuente de `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel` y `ttsRate`; `updateConfig(partialData)` recarga en caliente sin reiniciar.
- `TrafficControlModule` se ejecuta **antes** de `AIOrchestratorModule`; ámbito del contador: global por instancia local, en memoria.
- `PayloadNormalizerModule` (backend) es la fuente de verdad de `usedAutoTxt`; el frontend solo previsualiza o activa el modo manual.
- Ninguna regla de dominio ni formato de salida se delega al criterio libre del modelo: se inyecta vía `systemInstruction` + schema.
- Todo archivo ≤ 150 líneas, toda función ≤ 30 líneas, cero hardcoding (según `AGENTS.md`).
- Pendiente de fijar al validar cada fase: nombre exacto del modelo Flash disponible, límite concreto de bytes/MIME para adjuntos y criterio de aceptación de pruebas.

## 5. Fases a Desarrollar
Ejecución incremental: una fase a la vez y detención para validación antes de avanzar.

- **Fase 0 (completada):** contrato canónico aprobado y documentos sincronizados (`PROJECT_SPEC_aprobado.md`, `archivos.md`, skills).
- **Fase 1:** `appConfig.json`, `ConfigModule`, `rateLimiter` (8 RPM), `/api/config`, `/api/rate-status` y tests de contrato/cuota.
- **Fase 2:** `payloadNormalizer`, `aiService` (schema + reintento), `server.js` + `aiRoutes.js` con `POST /api/process` (texto, `.txt`, imagen) y tests.
- **Fase 3:** Frontend base, `ConfigModal.jsx`, `useMediaIO`, `InputPanel.jsx`, `CodeEditorBox.jsx`, `OutputPanel.jsx` y cuenta regresiva de `429`.
- **Fase 4:** Endurecimiento (validación SAIL, caché, backoff del proveedor, límites Multer, sanitización TTS, E2E y auditoría de líneas).
