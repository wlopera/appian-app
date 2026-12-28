# guia_optimizada.md - Manual Genérico de Orquestación y Ahorro de Tokens

> **Propósito:** Guía **100% genérica y portable** para arrancar, analizar, desarrollar y mantener **cualquier proyecto** consumiendo el mínimo de tokens, manteniendo la documentación y las skills sincronizadas automáticamente. No cargues este archivo completo al agente: copia únicamente el bloque que necesites.

---

## 1. Catálogo Mínimo de `.md` por Proyecto (SRP Documental)

| Archivo | Propósito único | Tope sugerido | Cuándo lo lee el agente |
| :--- | :--- | :--- | :--- |
| **`AGENTS.md`** | Reglas estrictas, lectura mínima, comandos de validación y **Cierre Documental Automático**. | ≤ 40 líneas | Automático en cada turno (debe ser ligero). |
| **`rules.md`** | Estándares de calidad, secretos, matriz de cierre documental y **formato corto de salida**. | ≤ 45 líneas | Solo al inicio o como referencia de formato. |
| **`resumen.md`** | Estado vivo del proyecto: foto actual, comandos, pendientes y bitácora corta. | ≤ 100 líneas | Al retomar el proyecto o abrir sesión nueva. |
| **`archivos.md`** | Mapa único de módulos, rutas exactas, contratos API/datos y **Tabla de Lectura Mínima**. | ≤ 150 líneas | Para analizar y ubicar archivos sin explorar disco. |
| **`.agents/skills/<dominio>/SKILL.md`** | Invariantes repetibles y reglas críticas de un dominio específico. | ≤ 30 líneas c/u | Solo bajo demanda cuando el cambio toca ese dominio. |
| **`plan/PROJECT_SPEC_aprobado.md`** | Alcance y fases aprobadas del módulo activo. | Libre | Solo mientras se construye ese módulo. |
| **`README.md`** | Instalación, stack y uso para humanos. | ~70 líneas | Solo al cerrar un hito visible. |
| **`guia_optimizada.md`** | Este manual operativo portable (para el usuario). | ~220 líneas | Solo lo lees tú para copiar el prompt exacto. |

### Regla de Cierre Documental Automático Proporcional
Esta regla vive dentro de `AGENTS.md`, así no tienes que repetir *"actualiza los `.md`"* en cada prompt:
- **Todo cambio de código:** añade 1 fila en la bitácora de `resumen.md`.
- **Si cambió ruta, módulo, config, evento o contrato:** edición quirúrgica en `archivos.md`.
- **Si nació o cambió un invariante repetible:** actualiza o crea `.agents/skills/<dominio>/SKILL.md`.
- **Si cerró una fase:** marca `(completada)` en `plan/PROJECT_SPEC_aprobado.md`.
- **Si cambió instalación/scripts/feature visible:** actualiza `README.md`.
- **Nunca modificar `AGENTS.md` ni `rules.md`** sin autorización explícita.

---

## 2. Selector Rápido por Escenario

| Necesidad | Modo a copiar | Comandos recomendados |
| :--- | :--- | :--- |
| Proyecto nuevo desde cero | **Modo 0** (Bootstrap) | `/plan` opcional si el alcance es grande |
| Nuevo módulo o feature grande | **Modo 1** (4 pasos) | `/grill-me` o `/plan` en Paso 2; `/compact` antes de Paso 4 |
| Mejora mediana sobre módulo existente | **Modo 2** (2 pasos) | `/compact` si el chat ya es largo |
| Ajuste puntual o bugfix | **Modo 3** (1 turno) | Ninguno (ruta exacta + ejecución directa) |
| Cambio solo UI / visual / tema | **Modo 4** (Aislamiento UI) | Ninguno (no tocar backend) |
| Crear o refinar una skill | **Modo 5** (Skill) | Ninguno |
| Auditoría, diagnóstico o pregunta | **Modo 6** (Solo lectura) | Ninguno |
| Resincronizar `.md` y skills a lo programado | **Modo 7** (Reingeniería) | Ninguno |

---

## 3. Prompts Listos para Copiar

### Modo 0 — Bootstrap de Proyecto Nuevo (Receta Inicial)
```text
Modo BOOTSTRAP documental. Aún no escribas código fuente ni explores el disco fuera de lo indicado.

Proyecto: <nombre>
Objetivo (1-2 líneas): <qué resuelve>
Stack: <frontend / backend / DB / APIs externas>
Reglas clave de dominio: <cuotas, seguridad, arquitectura, límites>
Comandos de validación previstos: <lint / test / build>

Crea únicamente la base documental mínima, concisa y sin duplicación:
1. `AGENTS.md` (≤40 líneas): límites de modularidad, protocolo de lectura mínima, comandos y **Cierre Documental Automático Proporcional**.
2. `rules.md` (≤45 líneas): estándares, política de secretos, matriz de cierre documental y formato corto de respuesta.
3. `resumen.md` (≤100 líneas): Foto Actual, Comandos Canónicos, Pendientes y Bitácora (máx. 15 filas con regla de poda).
4. `archivos.md` (≤150 líneas): arquitectura modular, rutas previstas, contratos API/datos y Tabla de Lectura Mínima por Área.
5. 1 a 3 skills iniciales en `.agents/skills/<dominio>/SKILL.md` (≤30 líneas c/u, con frontmatter YAML `name` y `description`).
6. `plan/PROJECT_SPEC_aprobado.md`: alcance aprobado y fases cortas incrementales.

Responde con el formato corto de `rules.md`.
```

---

### Modo 1 — Nuevo Módulo / Desarrollo Completo (4 Pasos)

**Paso 1 — Análisis inicial (cero exploración de código):**
```text
Modo SOLO ANÁLISIS (no escribas código ni explores carpetas).
Lee únicamente `resumen.md`, `archivos.md` y `<plan/NUEVA_SPEC.md>` (no abras archivos de código todavía).
Búsqueda web: <no usar | solo si hay una duda puntual de API/librería>.

Entrégame en formato conciso y numerado:
1. Resumen del alcance entendido.
2. Impacto en contratos, invariantes, seguridad y límites de modularidad.
3. Vacíos, ambigüedades o riesgos técnicos a decidir antes de programar.
4. Propuesta de fases pequeñas e incrementales.
```

**Paso 2 — Cierre de decisiones:**
- Responde solo las dudas del punto 3 hasta congelar qué entra y qué queda fuera.
- Usa `/grill-me` si hay varias decisiones de diseño abiertas; usa `/plan` si necesitas un plan formal antes de editar. Omite este paso si la spec ya está cerrada.

**Paso 3 — Actualización documental mínima (antes de programar):**
```text
Alcance aprobado. Antes de escribir código:
1. Registra el alcance final y las fases en `plan/PROJECT_SPEC_aprobado.md`.
2. Actualiza quirúrgicamente solo las secciones afectadas de `archivos.md`.
3. Solo si nace un invariante repetible, crea/ajusta `.agents/skills/<dominio>/SKILL.md`.
4. No modifiques `AGENTS.md` ni `rules.md` salvo regla nueva estrictamente necesaria.
```

**Paso 4 — Desarrollo por fases cortas:**
1. Ejecuta `/compact` (o abre una sesión limpia) para no arrastrar el debate previo.
2. Pide **una sola fase por turno**:
```text
Implementa solo la Fase <N> de `plan/PROJECT_SPEC_aprobado.md`.
Lee únicamente los archivos listados para esta fase en `archivos.md` y la skill `<nombre-skill>` (si aplica).
Valida con los comandos canónicos de `AGENTS.md`, ejecuta el cierre documental automático de `rules.md` y responde en formato corto.
```

---

### Modo 2 — Mejora Mediana sobre Módulo Existente (2 Pasos)
```text
Lee únicamente `resumen.md` y la sección afectada de `archivos.md` (+ skill `<dominio>` si aplica).
Propón un plan mínimo para: <mejora deseada>.
Indica qué archivos exactos abrirás/editarás, riesgos sobre contratos y cómo validarás. No escribas código aún.
```
Una vez aprobado: `Aprobado. Implementa según el plan, valida y cierra con el formato corto de rules.md.`

---

### Modo 3 — Ajuste Puntual / Bugfix (1 Turno Quirúrgico)
```text
Lee únicamente `<ruta/exacta/del/archivo>` (consulta `archivos.md` solo si necesitas confirmar la ruta; no explores otras carpetas).
Skill aplicable: `<nombre-skill | ninguna>`.

Ajuste requerido:
- Actual: <comportamiento actual>
- Deseado: <comportamiento esperado>
- Restricción: mantén intacto el resto de la lógica, contratos y estilos.

Valida con el comando del área y responde en el formato corto de `rules.md`.
```
*(El cierre documental automático en `AGENTS.md` garantiza que `resumen.md` —y `archivos.md` si cambió contrato/ruta— queden actualizados sin pedirlo.)*

---

### Modo 4 — Cambio Solo UI / Visual / Tema
```text
Aplica la skill `<ui-skill>` y lee únicamente `<componente.jsx>` y `<archivo-de-tokens-o-config>`. No abras archivos de backend ni alteres contratos API.

Cambio visual:
- Actual: <descripción breve>
- Deseado: <descripción breve>
- Restricción: usar solo tokens/variables existentes y verificar contraste y responsive.

Valida lint/test del frontend y responde en el formato corto de `rules.md`.
```

---

### Modo 5 — Crear o Refinar una Skill Reutilizable
```text
Crea (o actualiza) la skill `.agents/skills/<nombre-kebab>/SKILL.md` (≤30 líneas, frontmatter YAML `name` y `description`).
Dominio: <dominio o módulo>
Invariantes obligatorios:
- <regla 1>
- <regla 2>
- <comando de verificación>

Actualiza la Tabla de Lectura Mínima de `archivos.md` y añade 1 fila en `resumen.md`. Responde en formato corto.
```

---

### Modo 6 — Solo Diagnóstico / Auditoría / Pregunta
```text
Modo SOLO LECTURA (no edites ningún archivo ni actualices `.md`).
Consulta únicamente `<archivo(s) exactos>` y/o `archivos.md`.
Pregunta: <duda o problema a diagnosticar>.
Responde en máximo 8 viñetas concretas con evidencia exacta (archivo y línea).
```

---

### Modo 7 — Reingeniería de `.md` y Skills (Resincronización)
```text
Revisa todos los `.md` operativos (`AGENTS.md`, `rules.md`, `resumen.md`, `archivos.md`, `plan/*.md`, `README.md`) y `.agents/skills/*/SKILL.md` contrastándolos contra el código real del repositorio.
NO modifiques código fuente ni secretos (`.env`, `.secrets.json`).

Entregable:
1. Sincroniza rutas, contratos, parámetros, estado de fases y scripts reales.
2. Verifica que cada skill viva en `.agents/skills/<nombre>/SKILL.md` con frontmatter YAML.
3. Actualiza `resumen.md` con Foto Actual, pendientes detectados y 1 fila de bitácora.
4. Respeta los topes de líneas y valida con lint/test. Responde en formato corto.
```

---

## 4. Plantilla y Regla de Poda de `resumen.md`
Mantener siempre ≤ 100 líneas con exactamente 4 secciones:
1. **Foto Actual del Sistema** (actualizada *in-place*): propósito, stack, estado de fases, módulos activos, endpoints y parámetros clave.
2. **Comandos Canónicos:** arranque, `lint`, `test`, `build`.
3. **Observaciones / Pendientes Conocidos:** viñetas cortas (se borran apenas se resuelven).
4. **Bitácora Reciente (máx. 15 filas):** `Fecha | Tipo | Cambio realizado | Archivos clave`.
   - **Poda obligatoria:** al superar 15 filas, compacta las más antiguas en 1 línea de hito o muévelas a `plan/HISTORIAL.md`.

---

## 5. Cinco Reglas de Oro de Ahorro de Tokens
1. **Cero código durante el diseño:** mientras analizas o decides, usa solo `resumen.md`, `archivos.md` y la spec.
2. **Rutas exactas vía `archivos.md`:** prohíbe escaneos de carpetas cuando la ruta ya está documentada.
3. **Un objetivo por turno + `/compact`:** `Analizar → Decidir → Docs → Fase 1 → Fase 2`. Compacta o abre sesión nueva al cerrar el diseño o cuando el chat se vuelva largo.
4. **Formato corto siempre:** viñetas concisas sin pegar bloques largos de código ya escrito en disco.
5. **Usa `/plan` y `/grill-me` solo donde pagan dividendos:** módulos grandes o con decisiones ambiguas; nunca en bugfixes de 1 archivo.

---

## 6. Checklist Genérico de Cierre de Fase / Ajuste
- [ ] Contratos API/datos e invariantes de dominio intactos (o actualizados intencionalmente).
- [ ] Modularidad respetada (topes de archivo y función, cero hardcoding).
- [ ] Sin lectura, exposición ni versionado de secretos (`.env`, `.secrets.json`, claves).
- [ ] Lint, tests y build (en cambios estructurales) ejecutados en verde.
- [ ] Cierre documental proporcional ejecutado: `resumen.md` siempre + `archivos.md` / skills / spec / `README.md` solo si aplicó.
