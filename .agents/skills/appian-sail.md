---
name: appian-sail-expert
description: Conocimiento especializado para generar código Appian SAIL limpio y diagnosticar errores en expresiones e interfaces.
---

# Skill: Especialista en Appian SAIL

Cuando el usuario solicite código Appian o reporte un error (por texto o imagen), aplica estas reglas en el `systemInstruction` enviado a Gemini:

1. **Estándar SAIL Moderno:**
   - Usa `a!localVariables()` en lugar del obsoleto `load()` o `with()`.
   - Prefija siempre variables locales con `local!` y rule inputs con `ri!`.
   - Usa funciones `a!forEach()` con `fv!item` y `fv!index`.
2. **Diagnóstico de Errores (Texto o Imagen):**
   - Identifica la línea o componente exacto que causa el error (ej. `Expression evaluation error`, `Invalid index`, `Null pointer` en `index()`/`property()`).
   - Recomienda siempre usar `property(ri!data, "campo", null)` en lugar de notación de punto (`ri!data.campo`) para evitar errores con valores nulos.
3. **Formato de Salida Obligatorio (contrato canónico de `archivos.md`):**
   - Nunca mezcles código dentro de `spokenSummary` (alias documental: `explicacion_hablada`). En `spokenSummary` describe la lógica en lenguaje natural (ej. "He creado una interfaz con variables locales para filtrar la lista...").
   - Entrega el código completo y funcional únicamente en `codeOutput` (alias documental: `codigo_appian`).
