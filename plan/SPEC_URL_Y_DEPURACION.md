# SPEC_URL_Y_DEPURACION.md — Ingesta de URLs y Depuración Iterativa Stateless

## 1. Contexto y Objetivo Arquitectónico
Ampliar las capacidades de **Appian-App** (Stack: React 19, Vite 8, Tailwind 4 | Node.js, Express 5, `@google/genai` 3) manteniendo la arquitectura *stateless* del backend, el ahorro de cuota (`maxRequestsPerMinute: 8`), la caché (`payloadCache` TTL 300s) y las reglas de calidad del proyecto (`npm run lint`, `npm test`, límite de líneas por función/componente).

### Alcance de los ajustes:
1. **Ingesta Híbrida de URLs (`PayloadNormalizerModule` + `AIOrchestratorModule`):** Permitir al usuario incluir una URL de documentación o componente en su consulta, extrayendo su contenido limpio en el servidor con respaldo automático de *Grounding* (`googleSearch`) en Gemini.
2. **Depuración Iterativa Volátil (`useAppState.js` + `InputPanel` + `OutputPanel`):** Permitir refinar un código SAIL generado tras un error de validación o ejecución en Appian Designer, almacenando el contexto únicamente en memoria volátil de React (se destruye con `F5`, botón **Limpiar** o al lanzar una **consulta nueva**).

---

## 2. Fase 1: Ingesta Híbrida de URLs (Backend)

### 2.1. Estrategia Técnica
1. **Detección en `PayloadNormalizerModule`:**
   - Detectar mediante expresión regular si `prompt` contiene una URL válida (`http://` o `https://`). Extraer la primera URL detectada (evitar múltiples fetches por petición para proteger latencia).
2. **Extracción Primaria (`urlExtractor.js`):**
   - Realizar `fetch` con `AbortController` (timeout estricto de **5000 ms**) y `User-Agent` estándar.
   - Limpiar el HTML recibido (usando `cheerio` o parser ligero sin dependencias pesadas): eliminar `<script>`, `<style>`, `<nav>`, `<footer>`, `<header>` y extraer texto estructurado preservando íntegros los bloques `<pre>` y `<code>`.
   - Truncar el contenido extraído a un máximo seguro (ej. **12,000 caracteres**) para no saturar el límite de payload ni los tokens de `gemini-3.5-flash-lite`.
   - Inyectar el bloque extraído dentro del texto normalizado bajo la etiqueta `[CONTENIDO_URL_EXTRAIDO: <url>]` **antes** de calcular la huella de `payloadCache`. De este modo, consultas repetidas a la misma URL consumen caché y no cuota.
3. **Respaldo / Fallback (`AIOrchestratorModule`):**
   - Si el `fetch` falla (HTTP 403/401, timeout, bloqueo anti-bot o contenido vacío por SPA), marcar `urlFallbackRequired = true` en el payload normalizado.
   - En `aiService.js`, cuando `urlFallbackRequired === true`, habilitar dinámicamente `tools: [{ googleSearch: {} }]` en la llamada a `@google/genai` (manteniendo compatible el esquema de salida JSON o parseando la respuesta estructurada de forma segura).

### 2.2. Archivos a crear / modificar (Backend)
- **[NEW] `backend/src/services/urlExtractor.js`:** Función pura `extractUrlContent(url)` con manejo de errores controlado (nunca rompe el flujo principal si falla; devuelve `{ ok: boolean, content?: string, reason?: string }`). Mantener funciones pequeñas (`<= 30` líneas).
- **[MODIFY] `backend/src/modules/payloadNormalizer.js` (o equivalente en `PayloadNormalizerModule`):** Integrar detección de URL y llamada a `extractUrlContent` antes de `payloadCache`.
- **[MODIFY] `backend/src/services/aiService.js`:** Activar `googleSearch` condicional cuando `urlFallbackRequired` sea `true` y registrar el evento en `ObservabilityModule` (`logs`).

---

## 3. Fase 2: Depuración Iterativa en Memoria Volátil (Frontend + Contrato API)

### 3.1. Ciclo de Vida del Estado (Reglas Estrictas)
- **Almacenamiento 100% en RAM (React `useState`):** Prohibido usar `localStorage` o `sessionStorage`. Al presionar `F5` o recargar la pestaña, el historial desaparece por completo.
- **Estructura de estado en `useAppState.js`:**
  ```javascript
  // Estado inicial: null
  const [debugContext, setDebugContext] = useState(null);
  // Estructura cuando está activo:
  // {
  //   previousCode: string,
  //   previousExplanation: string,
  //   iteration: number
  // }
  ```
- **Reglas de limpieza (Garbage Collection lógico):**
  1. **Consulta Independiente (Botón principal "Enviar / Generar"):** Ejecuta `setDebugContext(null)` *antes* de enviar la petición. Cada consulta nueva parte de cero.
  2. **Botón Limpiar (`handleClearAll`):** Ejecuta `media.stopSpeaking()`, limpia inputs/imágenes y ejecuta `setDebugContext(null)`.
  3. **Continuar Depurando (Botón "Depurar este código"):** Mantiene `debugContext` activo, incrementa `iteration`, enfoca el `InputPanel` en modo depuración (mostrando un badge visual indicando *"Depurando iteración #N"* con opción a cancelar el modo depuración) y envía el contexto previo junto con el nuevo error (texto o imagen comprimida vía `imageCompressor.js`).

### 3.2. Contrato de Payload (`POST /api/process`)
Ampliar el contrato aceptado por el backend de forma retrocompatible:
```json
{
  "mode": "generate | debug",
  "prompt": "Texto de consulta o mensaje de error de Appian Designer",
  "previousCode": "Código SAIL previo (solo presente si mode === 'debug')",
  "image": "base64 opcional (ej. captura de pantalla del error)"
}
```
- **Comportamiento en `PayloadNormalizerModule` / `aiService.js`:**
  - Si `mode === "debug"` y existe `previousCode`, construir un prompt de sistema/usuario enfocado en diagnóstico y corrección quirúrgica sobre `previousCode` para la `appianVersion` configurada (`26.9`), evitando reescribir componentes no relacionados.
  - Al incluir `mode` y `previousCode` en el payload normalizado, `payloadCache` seguirá funcionando si el usuario reenvía exactamente el mismo error.

### 3.3. Archivos a crear / modificar (Frontend)
- **[MODIFY] `frontend/src/hooks/useAppState.js`:** Añadir estado `debugContext`, acciones `startDebugMode()`, `cancelDebugMode()`, actualización en `handleSubmit` (distinguiendo consulta nueva vs. depuración) y limpieza en `handleClearAll`.
- **[MODIFY] `frontend/src/components/OutputPanel.jsx` (o equivalente):** Añadir botón **"Depurar / Corregir"** en la barra de acciones del resultado generado (junto a copiar/escuchar TTS).
- **[MODIFY] `frontend/src/components/InputPanel.jsx`:** Mostrar indicador compacto de *"Modo Depuración activo (Iteración N)"* con botón `×` para salir del modo depuración sin borrar el texto escrito, respetando los tokens Dual Theme (`themes.css`).

---

## 4. Criterios de Aceptación y Validación (Antigravity IDE)
Antes de dar por finalizada la tarea, el agente debe verificar:
1. **Límites de código:** Ningún archivo o función nueva viola las reglas de auditoría de líneas (`backend/tests/lineAudit.test.js` debe pasar en verde).
2. **Pruebas unitarias e integración:**
   - Añadir test unitario para `urlExtractor.js` (mock de `fetch` exitoso, timeout y fallback 403).
   - Añadir test en `payloadNormalizer` / `aiService` verificando que `mode: "debug"` inyecta `previousCode` y que `payloadCache` sigue operando antes de `rateLimiter`.
   - Ejecutar `npm run lint`, `npm test` y `npm --prefix frontend run build` sin errores.
3. **Cierre Documental:** Actualizar la tabla de bitácora en `resumen.md` registrando ambos cambios bajo la fecha correspondiente.
