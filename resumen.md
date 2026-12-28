# resumen.md - Estado Vivo y Bitácora de Appian-App

## 1. Foto Actual del Sistema
- **Propósito:** aplicación web local para generar código **Appian SAIL** y diagnosticar errores por texto, `.txt`, imagen o URL pública, con depuración iterativa volátil en RAM, dictado/lectura por voz (STT/TTS) y **Dual Theme** (`dark` / `light`).
- **Stack:** React 19, Vite 8, Tailwind 4, Web Speech API | Node.js, Express 5, Multer 2, `@google/genai` 3.
- **Estado de fases:** Fases 0–4 (core backend/frontend/endurecimiento) **completadas**. Fases UI-1–UI-5 (Dual Theme) **completadas**. Fases UD-1–UD-5 (ingesta híbrida de URLs anti-SSRF con fallback `googleSearch`, depuración iterativa volátil en RAM, validación integral y cierre documental) **completadas**. Fases HC-1–HC-4 (traza sanitizada `meta.geminiTrace`, historial volátil por historia e imágenes en RAM, modal vertical tipo chat Gemini con inspector técnico y lightbox, validación integral y cierre documental) **completadas**.
- **Módulos activos (7):** `ConfigModule`, `TrafficControlModule`, `PayloadNormalizerModule`, `AIOrchestratorModule`, `ObservabilityModule`, `IOMediaModule`, `UIThemeModule`.
- **Endpoints activos:** `GET|PUT /api/config`, `GET /api/rate-status`, `POST /api/process`, `GET|DELETE /api/logs`.
- **Parámetros por defecto (`backend/config/appConfig.json`):** `aiModel: "gemini-3.5-flash-lite"`, `appianVersion: "26.9"`, `maxRequestsPerMinute: 8` (ventana 60s), `autoTxtLineThreshold: 150`, `ttsRate: 1`, `port: 3001`, caché TTL 300s (máx. 64 entradas), adjuntos máx. 1 MB texto / 2 MB archivo e imagen, URL fetch timeout `5000ms` / máx. `1 MB` / `12000` chars / `5` redirecciones / mín. `50` chars, traza `trace: { enabled: true, maxPartChars: 20000, maxSystemInstructionChars: 12000 }`.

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
| Base | Hito | Core Fases 0–4, Rediseño Dual Theme UI-1..UI-5, reingeniería `.md`/skills, bugfix TTS, refactor `ConfigModal` e interruptor Auto-TXT inicial (retirado luego) | `backend/*`, `frontend/src/*`, `themes.css`, `useTheme.js`, `AGENTS.md`, `rules.md`, `archivos.md` |
| 2026-12-28 | Hito | Caché previa a `rateLimiter`, compresión de imágenes en cliente y Fases UD-1..UD-5 (ingesta híbrida URLs anti-SSRF con fallback `googleSearch`, depuración iterativa volátil en RAM y cierre documental) | `aiRoutes.js`, `aiService.js`, `urlExtractor.js`, `urlSecurity.js`, `htmlCleaner.js`, `debugSession.js`, `imageCompressor.js`, `DebugModeBanner.jsx`, `PROJECT_SPEC_aprobado.md` |
| 2026-12-28 | UI | Aclaradas superficies internas de texto en modo oscuro (`Entrada`, `Salida` y `Trazas`) con tokens existentes y contraste WCAG AA | `themes.css`, `LogDrawer.jsx` |
| 2026-12-28 | UI | Eliminado interruptor manual Auto-TXT en InputPanel manteniendo detección automática por umbral y contrato API | `InputPanel.jsx`, `AutoTxtSwitch.jsx` (eliminado), `AppWorkspace.jsx`, `workspaceProps.js`, `useAppState.js` |
| 2026-12-28 | UI | Corregida vista previa de imagen compatible con React StrictMode, re-selección de adjuntos y pruebas unitarias | `ImagePreview.jsx`, `InputPanel.jsx`, `imagePreview.js`, `imagePreview.test.js` |
| 2026-12-28 | Backend | Fase HC-1: trazabilidad sanitizada `meta.geminiTrace` en `POST /api/process` (`200`, caché `fromCache: true`, y fallos `400`/`429`/`502`/`503`) sin secretos, sin `base64` ni `?query` + tests (`69/69` backend, `18/18` frontend) | `appConfig.json`, `configModule.js`, `geminiTrace.js`, `rateLimiter.js`, `aiService.js`, `aiRoutes.js`, `geminiTrace.test.js`, `process.test.js`, `urlIntegration.test.js`, `e2e.test.js`, `backend/package.json` |
| 2026-12-28 | Frontend | Fase HC-2: estado volátil en RAM por historia (`useStoryHistory`, `storyHistory.js`), `ObjectURL` seguro en StrictMode, `httpStatus`/`meta` en errores de `apiService.js`, `HISTORY_UI` en `uiConfig.js` y tests (`69/69` backend, `24/24` frontend, build OK) | `uiConfig.js`, `apiService.js`, `storyHistory.js`, `useStoryHistory.js`, `useAppState.js`, `storyHistory.test.js` |
| 2026-12-28 | UI | Fase HC-3: botón **Historial** con contador en `AppHeader`, modal vertical estilo chat Gemini (`HistoryModal`, `HistoryTurnCard`), acordeón `GeminiTracePanel` y lightbox `z-[60]` 100% Dual Theme (`lint`, `69/69` backend incl. `lineAudit`, `24/24` frontend, build OK) | `UiIcons.jsx`, `AppHeader.jsx`, `GeminiTracePanel.jsx`, `HistoryTurnCard.jsx`, `HistoryModal.jsx`, `App.jsx` |
| 2026-12-28 | Cierre | Fase HC-4: validación integral (`lint`, `69/69` backend incl. `lineAudit`, `24/24` frontend, `build`) y cierre documental de `SPEC_HISTORIAL_CHAT_GEMINI.md` | `SPEC_HISTORIAL_CHAT_GEMINI.md`, `resumen.md`, `archivos.md`, `README.md`, `ai-contract-guard/SKILL.md`, `ui-theme-guard/SKILL.md` |
| 2026-12-28 | UI | Rediseñado `LogDrawer` pegado al margen inferior a ancho completo: barra colapsada clicable en toda el área con ícono maximizar a la derecha y panel expandido con `×`, tokens existentes y soporte responsive Dual Theme | `LogDrawer.jsx`, `ui-theme-guard/SKILL.md`, `resumen.md` |
