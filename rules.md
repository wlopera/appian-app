# rules.md - Estándares de Calidad, Seguridad y Cierre Documental

## 1. Arquitectura y Diseño
- **Desacoplamiento:** la UI nunca invoca APIs externas directamente ni alberga lógica pesada; delega a servicios, hooks o controladores.
- **Configuración en caliente:** parámetros operativos (cuotas, umbrales, modelos, versión, tiempos) viven en `backend/config/appConfig.json` y `frontend/src/config/uiConfig.js` (y modal `Ajustes` si aplica).
- **Dependencias mínimas:** prioriza APIs nativas del lenguaje o navegador antes de añadir librerías.

## 2. Convenciones, Calidad y Seguridad
- **Nombres:** `camelCase` (funciones/variables), `PascalCase` (clases/componentes), `UPPER_SNAKE_CASE` (constantes).
- **Errores defensivos:** envuelve red, lectura de archivos y llamadas externas en `try/catch` devolviendo mensajes claros y controlados.
- **Comentarios con propósito:** documenta solo decisiones de arquitectura, reglas de negocio o contratos.
- **Límites auditados:** ≤ 150 líneas/archivo y ≤ 30 líneas/función (`backend/tests/lineAudit.test.js`).
- **Secretos:** prohibido leer, imprimir, versionar o registrar `backend/.env`, `backend/config/.secrets.json` y `apiKeyOverride`.

## 3. Matriz de Cierre Documental Proporcional
| Impacto del cambio | Archivos a sincronizar automáticamente |
| :--- | :--- |
| Ajuste menor / bugfix interno | Solo 1 fila en bitácora de `resumen.md` |
| Nuevo archivo, ruta, módulo, config, evento o contrato API | `resumen.md` + edición quirúrgica en `archivos.md` |
| Nuevo/cambio en invariante o regla de dominio repetible | `resumen.md` + `.agents/skills/<dominio>/SKILL.md` |
| Fase cerrada de una especificación | `resumen.md` + marcar `(completada)` en `plan/PROJECT_SPEC_aprobado.md` |
| Cambio en instalación, scripts o feature visible | `resumen.md` + `README.md` |
| Cambio de gobernanza o reglas globales | `AGENTS.md` / `rules.md` (**solo** con autorización explícita) |

## 4. Formato Corto de Respuesta (Obligatorio al cerrar cambios)
Responde en viñetas concisas sin pegar bloques largos de código ya escritos en disco:
- **Archivos tocados:** rutas creadas/modificadas.
- **Docs sincronizados:** `.md`/skills actualizados (o `Ninguno` si no aplicó).
- **Validación:** comandos ejecutados y resultado (`PASS`/`FAIL`).
- **Notas / Siguiente paso:** máx. 1–2 líneas si aplica.
