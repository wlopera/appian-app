> **Nota histórica:** Borrador inicial conservado solo como referencia. La documentación vigente está en `resumen.md`, `archivos.md` y `plan/PROJECT_SPEC_aprobado.md`.

# PROJECT_SPEC.md - Especificación del Proyecto Actual

## 1. Objetivo
Aplicación web local (**React + Node.js**) para generar código **Appian SAIL** y diagnosticar errores (por texto, archivo `.txt` o imagen) usando **Google Gemini Flash** (capa gratuita).

## 2. Stack del Proyecto
- **Frontend:** React (Vite), Tailwind CSS, Web Speech API nativa (STT/TTS).
- **Backend:** Node.js, Express, Multer, SDK `@google/genai`.
- **Configuración:** `backend/config/appConfig.json` + Modal de Configuración en UI.

## 3. Reglas de Negocio Específicas
1. **Control de Cuota (Rate Limiter):** Máximo **8 envíos por minuto** (ventana deslizante de 60s). Devolver HTTP `429` con segundos restantes si se excede.
2. **Auto-TXT:** Si el código pegado supera las **150 líneas** (configurable) o se activa el interruptor manual, convertirlo automáticamente a un archivo `.txt` antes de enviarlo a Gemini.
3. **Salida Estructurada (Voz vs Código):** Gemini debe responder en JSON con dos campos:
   - `explicacion_hablada`: Texto natural sin símbolos de código para ser leído por síntesis de voz (TTS).
   - `codigo_appian`: Código SAIL puro y funcional.
4. **Dominio Appian SAIL:** Usar `a!localVariables()`, prefijos `local!`/`ri!`, `a!forEach()` y `property()` para acceso seguro a campos.

## 4. Plan de Ejecución por Fases
- **Fase 1:** Estructura, `appConfig.json`, `rateLimiter.js` (8 RPM) y `geminiService.js`.
- **Fase 2:** `server.js` y `aiRoutes.js` (texto, `.txt` e imágenes).
- **Fase 3:** Frontend base, `ConfigModal.jsx` y hook de voz (`useSpeech.js`).
- **Fase 4:** `InputPanel.jsx`, `CodeEditorBox.jsx` (auto-TXT) y `OutputPanel.jsx`.
