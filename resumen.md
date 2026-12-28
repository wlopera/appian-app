# resumen.md - Estado Vivo y Bitácora de Appian-App

## 1. Foto Actual del Sistema
- **Propósito:** aplicación web local para generar código **Appian SAIL** y diagnosticar errores por texto, `.txt`, imagen o URL pública, con depuración iterativa volátil en RAM, dictado/lectura por voz (STT/TTS) y **Dual Theme** (`dark` / `light`).
- **Stack:** React 19, Vite 8, Tailwind 4, Web Speech API | Node.js, Express 5, Multer 2, `@google/genai` 3.
- **Estado de fases:** Fases 0–4 (core backend/frontend/endurecimiento) **completadas**. Fases UI-1–UI-5 (Dual Theme) **completadas**. Fases UD-1–UD-5 (ingesta híbrida de URLs anti-SSRF con fallback `googleSearch`, depuración iterativa volátil en RAM, validación integral y cierre documental) **completadas**.
- **Módulos activos (7):** `ConfigModule`, `TrafficControlModule`, `PayloadNormalizerModule`, `AIOrchestratorModule`, `ObservabilityModule`, `IOMediaModule`, `UIThemeModule`.
- **Endpoints activos:** `GET|PUT /api/config`, `GET /api/rate-status`, `POST /api/process`, `GET|DELETE /api/logs`.
- **Parámetros por defecto (`backend/config/appConfig.json`):** `aiModel: "gemini-3.5-flash-lite"`, `appianVersion: "26.9"`, `maxRequestsPerMinute: 8` (ventana 60s), `autoTxtLineThreshold: 150`, `ttsRate: 1`, `port: 3001`, caché TTL 300s (máx. 64 entradas), adjuntos máx. 1 MB texto / 2 MB archivo e imagen, URL fetch timeout `5000ms` / máx. `1 MB` / `12000` chars / `5` redirecciones / mín. `50` chars.

## 2. Comandos Canónicos
- **Arranque local (Windows):** `run.bat` (o `npm --prefix backend start` + `npm --prefix frontend run dev`).
- **Validación integral:** `npm run lint` y `npm test` (incluye `backend/tests/lineAudit.test.js`).
- **Build frontend:** `npm --prefix frontend run build`.

## 3. Observaciones / Pendientes Técnicos Conocidos
- Sin pendientes técnicos conocidos.

## 4. Bitácora Reciente (máx. 15 filas)
> **Regla de poda:** al superar 15 filas, compactar las más antiguas en 1 línea de hito o moverlas a `plan/HISTORIAL.md`.

| Fecha | Tipo | Cambio realizado | Archivos clave |
| :--- | :--- | :--- | :--- |
| Base | Hito | Core Fases 0–4 (config, cuota, Auto-TXT, IA, SAIL, caché, STT/TTS, trazas, tests) y Rediseño Dual Theme UI-1 a UI-5 | `backend/*`, `frontend/src/*`, `themes.css`, `useTheme.js` |
| 2026-12-28 | Hito | Reingeniería `.md`/skills, bugfix TTS (`stopSpeaking`), refactor `ConfigModal` (149→140 líneas) y alineación de tests backend (`40/40 PASS`) | `AGENTS.md`, `rules.md`, `archivos.md`, `useAppState.js`, `ConfigModal.jsx`, `uiConfig.js`, `aiService.js` |
| 2026-12-28 | UI | Añadido interruptor manual Auto-TXT accesible con tokens Dual Theme en InputPanel | `AutoTxtSwitch.jsx`, `InputPanel.jsx` |
| 2026-12-28 | Backend | Evaluada `payloadCache` antes de `rateLimiter` en `/api/process` (hits no consumen cuota) e incluida config en huella | `aiRoutes.js`, `aiService.js`, `rateLimiter.js`, `e2e.test.js`, `payloadCache.test.js` |
| 2026-12-28 | Frontend | Añadida compresión de imágenes en cliente vía `<canvas>` con fallback seguro y config en `uiConfig.js` | `uiConfig.js`, `imageCompressor.js`, `imageCompressor.test.js`, `useAppState.js` |
| 2026-12-28 | Docs | Aprobado alcance y fases UD-1..UD-5 (ingesta híbrida de URLs y depuración iterativa volátil); sincronizados contratos y skills | `PROJECT_SPEC_aprobado.md`, `archivos.md`, `ai-contract-guard/SKILL.md`, `appian-sail-expert/SKILL.md` |
| 2026-12-28 | Backend | Fase UD-1: config URL (`appConfig.json`/`getUrlExtractionConfig`), extractor anti-SSRF, limpiador HTML nativo sin deps y 10 tests (`51/51`) | `appConfig.json`, `configModule.js`, `urlSecurity.js`, `htmlCleaner.js`, `urlExtractor.js`, `urlExtractor.test.js`, `backend/package.json` |
| 2026-12-28 | Backend | Fase UD-2: integración híbrida URL + fallback `googleSearch`, `meta.urlExtractionStatus`, caché previa a red/cuota, URL sin query en logs y tests (`58/58`) | `aiRoutes.js`, `server.js`, `payloadNormalizer.js`, `aiInstructions.js`, `aiService.js`, `logger.js`, `urlIntegration.test.js` |
| 2026-12-28 | Backend | Fase UD-3: soporte `mode: "debug"` y `previousCode` (validación, `[CODIGO_SAIL_PREVIO]`, exclusión Auto-TXT, reglas quirúrgicas, huella de caché y trazas) + tests (`64/64` backend, `8/8` frontend) | `attachmentValidator.js`, `payloadNormalizer.js`, `aiInstructions.js`, `payloadCache.js`, `aiService.js`, `aiRoutes.js`, `debugMode.test.js`, `processForm.js`, `backend/package.json` |
| 2026-12-28 | Frontend | Fase UD-4: depuración iterativa volátil en RAM (`debugContext`), botón dinámico *Enviar corrección*, `DebugModeBanner`, badge discreto `meta.urlExtractionStatus` con tokens Dual Theme y tests (`64/64` backend, `14/14` frontend) | `uiConfig.js`, `debugSession.js`, `debugSession.test.js`, `apiService.js`, `useAppState.js`, `UiIcons.jsx`, `DebugModeBanner.jsx`, `InputPanel.jsx`, `OutputPanel.jsx`, `workspaceProps.js`, `AppWorkspace.jsx` |
| 2026-12-28 | Cierre | Fase UD-5: validación integral (`lint`, `64/64` backend incl. `lineAudit`, `14/14` frontend, `build`) y cierre documental | `PROJECT_SPEC_aprobado.md`, `resumen.md`, `archivos.md`, `README.md`, `.agents/skills/*` |
| 2026-12-28 | UI | Aclaradas superficies internas de texto en modo oscuro (`Entrada`, `Salida` y `Trazas`) con tokens existentes y contraste WCAG AA | `themes.css`, `LogDrawer.jsx` |
| 2026-12-28 | UI | Eliminado interruptor manual Auto-TXT en InputPanel manteniendo detección automática por umbral y contrato API | `InputPanel.jsx`, `AutoTxtSwitch.jsx` (eliminado), `AppWorkspace.jsx`, `workspaceProps.js`, `useAppState.js` |
| 2026-12-28 | UI | Corregida vista previa de imagen compatible con React StrictMode, re-selección de adjuntos y pruebas unitarias | `ImagePreview.jsx`, `InputPanel.jsx`, `imagePreview.js`, `imagePreview.test.js` |
