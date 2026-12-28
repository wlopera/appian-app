# Especificación Técnica: Depuración Quirúrgica con Referencia de Documentación y Auditoría de Parámetros (`SPEC_DEBUG_DOCS_AND_PARAM_AUDIT.md`)

> **Proyecto:** Appian SAIL Assistant (`Appian-App`)  
> **Fase:** `DD-1` — Alcance 2 (Campo dedicado de documentación/ayuda de Designer en Modo Depurar, resumen/extracción quirúrgica en backend y auditoría estricta de parámetros sobre `previousCode`).  
> **Prerrequisito:** Tener completado el Alcance 1 (`SPEC_OFFICIAL_DOCS_GROUNDING.md`, incluyendo `appianDocCleaner.js`).  
> **Destinatario:** Antigravity IDE (Agente Desarrollador).

---

## 1. Objetivo y Alcance
Potenciar el flujo de **Modo Depurar (`mode: "debug"`)** para resolver errores de parámetros inválidos o código SAIL incompatible (ej. `label` en `a!cardLayout`, `contents` en `a!columnLayout`) mediante:
1. **UI dedicada en Modo Depurar:** Permitir al usuario pegar opcionalmente **URL(s) oficiales de Appian** (`https://appian.com...`) y/o el **texto de ayuda contextual copiado desde Appian Designer** en un campo específico de referencia técnica (`debugDocReference`), separado del mensaje de error (`prompt`).
2. **Procesamiento y resumen quirúrgico en Backend:** Extraer y comprimir automáticamente la firma de función, parámetros válidos y valores permitidos tanto si el usuario aporta una URL (HTML) como si pega texto/HTML de Designer.
3. **Auditoría quirúrgica sobre `previousCode`:**
   - **Prioridad absoluta de firma:** Auditar cada parámetro de las funciones afectadas en `previousCode` contra la firma oficial aportada y eliminar o reemplazar por el componente válido correspondiente (`a!boxLayout`, `a!richTextDisplayField`, etc.) cualquier parámetro inválido.
   - **Conservación estricta:** Mantener intacta toda la lógica, variables y estructura de `previousCode` que ya funcionaba, modificando únicamente los puntos defectuosos.

---

## 2. Reglas de Ingeniería Innegociables
- **Modularidad estricta:** Máximo **150 líneas por archivo** y **30 líneas por función** (auditado por `backend/tests/lineAudit.test.js`).
- **Cero hardcoding:** Límites de caracteres y reglas de red desde `backend/config/appConfig.json`.
- **Estado volátil en RAM:** `debugDocReference` vive exclusivamente en React `useState` junto a `debugContext` (prohibido `localStorage`/`sessionStorage`) y se limpia al reiniciar en modo `generate` o al finalizar la iteración según el ciclo de vida de `debugSession`.
- **Seguridad:** Todo contenido de URL o texto pegado en `debugDocReference` se trata como dato externo no confiable (anti-prompt-injection) y pasa por `urlSecurity.js` si contiene URLs.
- **UI Dual Theme:** Usar exclusivamente tokens CSS de `frontend/src/styles/themes.css` (cero hex literales).
- **Validación obligatoria:** Ejecutar y aprobar `npm run lint`, `npm test` y `npm --prefix frontend run build`.

---

## 3. Contrato de API (`POST /api/process`)

### 3.1 Campo de Entrada Adicional (`multipart/form-data`)
- `debugDocReference` (`string`, opcional): Texto libre que puede contener:
  - Una o más URLs de documentación (`https://appian.com...`).
  - Texto de ayuda contextual copiado de Appian Designer (ej. `a!cardLayout contents, link, height...`).
  - Combinación de ambos.
- **Regla de validación:** Solo se procesa cuando `mode === "debug"`. Su tamaño máximo combinado con el texto de entrada respeta `maxTextBytes` (`1 MB`).

### 3.2 Extensión de `meta.geminiTrace` (`backend/utils/geminiTrace.js`)
Añadir indicador sanitizado en `meta.geminiTrace`:
```json
"debugReference": {
  "provided": true,
  "hasUrls": true,
  "hasDesignerText": true,
  "extractedChars": 1840
}
```

---

## 4. Diseño Backend

### 4.1 Procesador de Referencia de Depuración (`backend/utils/debugReferenceProcessor.js` — Nuevo, ≤ 130 líneas)
Módulo encargado de transformar `debugDocReference` en un resumen técnico limpio y compacto antes de invocar a `aiService`:
1. **Detección de URLs dentro de `debugDocReference`:**
   - Extraer URLs `http:`/`https:` presentes en `debugDocReference`.
   - Descargar y limpiar cada URL reutilizando `urlExtractor.js` (con protección anti-SSRF y `appianDocCleaner.js` del Alcance 1 para priorizar firma, `Parameters` y `Old versions`).
   - Si alguna URL falla o no devuelve contenido suficiente, marcar `urlFallbackRequired = true` para que `aiService` active `googleSearch` como respaldo.
2. **Resumen y limpieza del texto pegado (Designer Help / HTML):**
   - Si el texto residual contiene etiquetas HTML, limpiarlo con `htmlCleaner.js` / `appianDocCleaner.js`.
   - Si es texto plano de ayuda de Appian Designer (ej. cabecera `a!funcion param1, param2...` + definiciones de parámetros), preservar íntegramente:
     - Todas las líneas de firma de función (`a!...`).
     - Las líneas de definición de parámetros (`nombre (Tipo): Descripción... Valid values: ...`).
   - Recortar el resultado consolidado al límite `urlMaxChars` de `appConfig.json`.

### 4.2 Normalización y Caché (`payloadNormalizer.js` & `payloadCache.js`)
- **`payloadNormalizer.js`:**
  - Leer `req.body.debugDocReference` (solo si `mode === "debug"`).
  - Excluir `debugDocReference` del conteo de líneas de `usedAutoTxt` (al igual que se excluye `previousCode` y contenido URL).
  - Pasar el resultado procesado por `debugReferenceProcessor` hacia `aiService`.
- **`payloadCache.js`:**
  - Incluir `debugDocReference` en el cálculo de la huella SHA-256 para evitar falsos *cache hits* cuando el usuario repite una depuración agregando nueva documentación de respaldo.

### 4.3 Instrucciones Quirúrgicas en `backend/services/aiInstructions.js`
Cuando `mode === "debug"` y exista referencia de documentación (`debugReferenceSummary` o URL extraída):
- Inyectar en el contexto del usuario una sección estructurada:
  ```text
  [REFERENCIA_OFICIAL_PARAMETROS_VALIDOS]
  <resumen extraído de URL y/o texto de Designer>
  [/REFERENCIA_OFICIAL_PARAMETROS_VALIDOS]
  ```
- Añadir al `systemInstruction` de modo `debug` las siguientes directivas obligatorias:
  1. **Auditoría estricta de parámetros:** Comparar cada argumento nombrado (`param:`) de las funciones SAIL en `previousCode` contra la firma y parámetros listados en `[REFERENCIA_OFICIAL_PARAMETROS_VALIDOS]`.
  2. **Corrección semántica válida:** Eliminar todo parámetro inválido (ej. `label` en `a!cardLayout`, `contents` en `a!columnLayout`) y, si aportaba contenido o etiqueta visual necesaria, migrarlo al componente SAIL válido adecuado (ej. `a!boxLayout(label: ...)` o `a!richTextDisplayField` dentro de `contents`).
  3. **Conservación estricta:** Mantener sin cambios todas las demás variables locales, reglas, lógica y componentes de `previousCode` que no presenten errores.

---

## 5. Diseño Frontend

### 5.1 Banner y Caja de Referencia en Modo Depurar (`DebugModeBanner.jsx` + `DebugReferenceInput.jsx`)
Para mantener `DebugModeBanner.jsx` bien por debajo de 150 líneas:
1. **Crear `frontend/src/components/DebugReferenceInput.jsx` (≤ 95 líneas):**
   - Renderiza un bloque expandible/compacto dentro de `DebugModeBanner` con etiqueta:
     `Documentación oficial o ayuda de Designer (opcional)`
   - Incluye un `<textarea>` de 2–3 filas con placeholder:
     `Pega aquí la URL de docs.appian.com o el texto de ayuda de parámetros copiado de Appian Designer...`
   - Muestra un indicador sutil cuando detecta una URL (`URL detectada`) o una firma (`Firma a!... detectada`).
   - Usa exclusivamente tokens CSS de `frontend/src/styles/themes.css`.
2. **Integración en Estado Volátil (`debugSession.js`, `useAppState.js`, `apiService.js`):**
   - Extender el objeto `debugContext` en React `useState` con `docReference: ""`.
   - Al enviar en modo `debug`, `apiService.js` adjunta `debugDocReference` al `FormData` si no está vacío.
   - Al limpiar o salir de modo depurar, `docReference` se resetea junto con `previousCode`.

### 5.2 Trazabilidad en Historial (`useStoryHistory` / `HistoryTurnCard.jsx`)
- **Importante:** `HistoryTurnCard.jsx` tiene actualmente **148 líneas** (margen de 2 líneas respecto a 150). **No agregar lógica nueva directamente en `HistoryTurnCard.jsx`**.
- Si se desea mostrar que el turno usó documentación de referencia, hacerlo dentro de `GroundingTraceSection.jsx` (creado en el Alcance 1) leyendo `trace.debugReference`.

---

## 6. Plan de Pruebas y Criterios de Aceptación

### 6.1 Tests Backend (Node Test Runner)
1. **`backend/tests/debugReferenceProcessor.test.js` (Nuevo):**
   - Verificar resumen y conservación de firma cuando se pasa texto de ayuda de Designer (`a!cardLayout contents, link...`).
   - Verificar extracción cuando se pasa una URL de `docs.appian.com` (mocked fetch) y activación de `urlFallbackRequired` si la URL falla.
   - Verificar combinación de URL + texto de Designer respetando `urlMaxChars`.
2. **`backend/tests/debugMode.test.js` & `backend/tests/payloadCache.test.js`:**
   - Verificar que `POST /api/process` en `mode: "debug"` acepta `debugDocReference`, no altera `usedAutoTxt` por su longitud, y genera una huella SHA-256 distinta si cambia `debugDocReference`.
   - Verificar que `meta.geminiTrace.debugReference` refleja `provided: true`.
3. **`backend/tests/lineAudit.test.js`:**
   - Confirmar **0 archivos > 150 líneas** y **0 funciones > 30 líneas** (vigilando especialmente `HistoryTurnCard.jsx`, `ConfigModal.jsx`, `GeminiTracePanel.jsx` y `UiIcons.jsx`).

### 6.2 Tests Frontend
- **`frontend/src/utils/debugSession.test.js`:**
  - Verificar almacenamiento volátil y limpieza de `docReference` al iniciar/completar/cancelar una sesión de depuración.

### 6.3 Verificación Final Obligatoria
Ejecutar y aprobar:
1. `npm run lint`
2. `npm test`
3. `npm --prefix frontend run build`
