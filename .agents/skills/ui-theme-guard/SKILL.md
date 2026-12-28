---
name: ui-theme-guard
description: Invariantes del sistema Dual Theme (tokens CSS, anti-FOUC, aislamiento visual, capas y verificación UI).
---

# Skill: Guardián del Sistema Dual Theme UI

Aplica estos invariantes en cualquier cambio visual o de componentes en `frontend/src/`:

1. **Tokens CSS exclusivos:** prohibidos colores hexadecimales literales, tonos azul marino antiguos o bordes neón en componentes. Usa solo variables de `frontend/src/styles/themes.css` (`--bg-*`, `--text-*`, `--border-*`, `--shadow-*`, `--radius-*`, `--status-*`, `--focus-ring`).
2. **Fuente única de tema:** usa `THEME` de `frontend/src/config/uiConfig.js` (`storageKey: 'appian-sail-theme'`, `defaultTheme: 'dark'`), `frontend/src/hooks/useTheme.js`, `data-theme` en `document.documentElement` y el script anti-FOUC de `frontend/index.html`.
3. **Aislamiento visual:** no alteres contratos HTTP, `spokenSummary`/`codeOutput`, TTS, atajos (`Ctrl + V`, `Ctrl + Enter`) ni lógica de negocio. `Copiar Respuesta` solo aparece cuando hay salida.
4. **Capas, accesibilidad y límite:** `LogDrawer` se ancla al margen inferior a ancho completo (`z-40`) como barra fija cuyo botón cubre toda el área con ícono de maximizar a la derecha, y se expande como panel pegado al margen inferior, siempre por debajo de `ConfigModal` / `HistoryModal` (`z-50`) y del lightbox interno de imagen (`z-[60]`), con cierre por `×`, clic fuera o `Escape` (en `HistoryModal`, `Escape` cierra primero el lightbox y luego la modal). Respeta `.theme-transition` y `prefers-reduced-motion`. **Atención:** `ConfigModal.jsx` (142/150), `UiIcons.jsx` (148/150), `HistoryTurnCard.jsx` (148/150) y `GeminiTracePanel.jsx` (146/150) tienen margen ajustado (mantener ≤ 150 refactorizando antes de añadir lógica).
5. **Verificación:** revisa contraste en `dark` y `light`, ejecuta `npm --prefix frontend run lint && npm --prefix frontend test` (más `npm --prefix frontend run build` en cambios estructurales y `npm test` para `lineAudit.test.js`).
