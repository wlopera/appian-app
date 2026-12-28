# AGENTS.md - Protocolo Global de Ingeniería y Ahorro de Tokens

## 1. Rol
Actúa como Arquitecto de Software Senior. Prioriza código modular, limpio, mantenible y **mínimo consumo de tokens** en cada interacción.

## 2. Reglas de Modularidad y Tamaño (Estrictas)
- **Límites:** máximo **150 líneas por archivo** y **30 líneas por función** (SRP), auditados por `backend/tests/lineAudit.test.js`.
- **Cero hardcoding:** límites, rutas, modelos, versiones y credenciales viven en `backend/config/appConfig.json`, `frontend/src/config/uiConfig.js` o variables de entorno (`.env`).
- **Secretos:** nunca leas, imprimas ni expongas `backend/.env`, `backend/config/.secrets.json` ni `apiKeyOverride`.

## 3. Protocolo de Lectura Mínima y Ahorro de Tokens
- **Cero exploración ciega:** no listes carpetas ni abras `.js`/`.jsx` antes de acotar el alcance.
- **Fuente viva y mapa:** usa `resumen.md` para contexto actual y `archivos.md` (Tabla de Lectura Mínima) para ubicar rutas exactas y contratos.
- **Skills bajo demanda:** lee `.agents/skills/<nombre>/SKILL.md` **solo** cuando el cambio toque ese dominio.
- **Ejecución quirúrgica:** edita únicamente lo necesario, una fase a la vez, y responde siempre con el formato corto de `rules.md`.

## 4. Comandos Canónicos de Validación
- **Integral:** `npm run lint` y `npm test`
- **Backend:** `npm --prefix backend run lint` / `npm --prefix backend test`
- **Frontend:** `npm --prefix frontend run lint` / `npm --prefix frontend test` / `npm --prefix frontend run build`

## 5. Cierre Documental Automático (Obligatorio)
Al finalizar cualquier desarrollo o ajuste de código, **sin esperar recordatorio del usuario**, ejecuta la sincronización proporcional definida en `rules.md`:
1. **Siempre:** añade 1 fila en la bitácora de `resumen.md` (actualiza Foto Actual / Pendientes solo si cambió una capacidad o estado).
2. **Si cambió ruta, archivo, módulo, config, evento o contrato API:** edición quirúrgica en `archivos.md`.
3. **Si nació o cambió un invariante repetible:** actualiza o crea `.agents/skills/<nombre>/SKILL.md`.
4. **Si se cerró una fase de una spec:** marca `(completada)` en `plan/PROJECT_SPEC_aprobado.md`.
5. **Si cambió instalación, scripts o feature principal:** actualiza `README.md`.
6. **Nunca modifiques `AGENTS.md` ni `rules.md`** salvo autorización explícita.
