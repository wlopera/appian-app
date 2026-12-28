# resumen.md - Estado Vivo y Bitácora de Appian-App

## 1. Foto Actual del Sistema
- **Propósito:** aplicación web local para generar código **Appian SAIL** y diagnosticar errores por texto, `.txt` o imagen, con dictado/lectura por voz (STT/TTS) y **Dual Theme** (`dark` / `light`).
- **Stack:** React 19, Vite 8, Tailwind 4, Web Speech API | Node.js, Express 5, Multer 2, `@google/genai` 3.
- **Estado de fases:** Fases 0–4 (core backend/frontend/endurecimiento) **completadas**. Fases UI-1–UI-5 (Dual Theme) **completadas**.
- **Módulos activos (7):** `ConfigModule`, `TrafficControlModule`, `PayloadNormalizerModule`, `AIOrchestratorModule`, `ObservabilityModule`, `IOMediaModule`, `UIThemeModule`.
- **Endpoints activos:** `GET|PUT /api/config`, `GET /api/rate-status`, `POST /api/process`, `GET|DELETE /api/logs`.
- **Parámetros por defecto (`backend/config/appConfig.json`):** `aiModel: "gemini-3.5-flash-lite"`, `appianVersion: "26.9"`, `maxRequestsPerMinute: 8` (ventana 60s), `autoTxtLineThreshold: 150`, `ttsRate: 1`, `port: 3001`, caché TTL 300s (máx. 64 entradas), adjuntos máx. 1 MB texto / 2 MB archivo e imagen.

## 2. Comandos Canónicos
- **Arranque local (Windows):** `run.bat` (o `npm --prefix backend start` + `npm --prefix frontend run dev`).
- **Validación integral:** `npm run lint` y `npm test` (incluye `backend/tests/lineAudit.test.js`).
- **Build frontend:** `npm --prefix frontend run build`.

## 3. Observaciones / Pendientes Técnicos Conocidos
- `frontend/src/components/ConfigModal.jsx` está en **149/150 líneas**; extraer `APPIAN_VERSIONS` y `GEMINI_MODELS` a `frontend/src/config/uiConfig.js` antes de añadir código.
- `frontend/src/hooks/useAppState.js` invoca `media.stopSpeech?.()`, pero `frontend/src/hooks/useMediaIO.js` exporta `stopSpeaking`.
- En `backend/aiRoutes.js`, `rateLimiter.middleware` corre antes de `payloadCache` (un hit de caché ahorra cuota de Gemini pero descuenta 1 punto local).
- `frontend/src/components/InputPanel.jsx` recibe `autoTxtManual`/`onAutoTxtManualChange` sin interruptor visible (Auto-TXT en UI opera por umbral de líneas o adjunto `.txt`).
- Compresión de imágenes no implementada (actualmente validación estricta MIME + límite de 2 MB).
- Tests backend desfasados (6 fallos preexistentes en `npm --prefix backend test`, 34/40 pass): `aiService.test.js` (2, espera `SYSTEM_INSTRUCTION` en vez de `buildSystemInstruction`), `config.test.js` (2, falta `appianVersion`), `sailValidator.test.js` (1, espera `SailValidationError` tras sanitización) y `lineAudit.test.js` (1, `backend/services/aiService.js` → `singleAttempt` 33/30 líneas).

## 4. Bitácora Reciente (máx. 15 filas)
> **Regla de poda:** al superar 15 filas, compactar las más antiguas en 1 línea de hito o moverlas a `plan/HISTORIAL.md`.

| Fecha | Tipo | Cambio realizado | Archivos clave |
| :--- | :--- | :--- | :--- |
| Base | Módulo | Core Fases 0–4: config en caliente, rate limiter, Auto-TXT, Gemini JSON Schema, validador SAIL, caché, STT/TTS, trazas y tests | `backend/*`, `frontend/src/*` |
| Base | UI | Rediseño Dual Theme Fases UI-1 a UI-5 (`dark`/`light`, anti-FOUC, tokens CSS, `LogDrawer` flotante) | `themes.css`, `useTheme.js`, `components/*` |
| 2026-12-28 | Docs | Reingeniería de `.md` y skills: cierre documental automático, `resumen.md`, guía genérica portable y skill `appian-sail-expert` | `AGENTS.md`, `rules.md`, `archivos.md`, `resumen.md`, `guia_optimizada.md`, `.agents/skills/*` |
