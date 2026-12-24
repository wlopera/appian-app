# ARCHITECTURE_CONTRACT.md - Módulos, Eventos y Contratos

## 1. Arquitectura Modular Estándar (Máx. 150 líneas/archivo)
Todo proyecto debe estructurarse en módulos desacoplados con fronteras claras:

  1. **ConfigModule (`config/`):**
     - **Responsabilidad:** Cargar, validar y actualizar en caliente parámetros operativos (límites, claves, modelos, umbrales).
     - **Regla:** Expone métodos `getConfig()` y `updateConfig(partialData)` como única fuente de `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel` y `ttsRate`; `apiKeyOverride` es de solo escritura y nunca se devuelve en `getConfig()`.

  2. **TrafficControlModule (`middlewares/rateLimiter.*`):**
     - **Responsabilidad:** Proteger recursos externos mediante ventana deslizante (Sliding Window) o cola.
     - **Regla:** Bloquea peticiones excedentes antes de invocar servicios costosos, calcula el tiempo de espera exacto sobre una ventana de 60s y no contabiliza reintentos internos del proveedor.

  3. **PayloadNormalizerModule (`utils/payloadNormalizer.*`):**
     - **Responsabilidad:** Transformar entradas heterogéneas (texto largo, código extenso, archivos, imágenes) en un formato estándar optimizado (ej. empaquetar texto/código > `autoTxtLineThreshold` en archivo `.txt` en memoria).
     - **Regla:** Es la fuente de verdad en backend y fija `usedAutoTxt`.

  4. **AIOrchestratorModule (`services/aiService.*`):**
     - **Responsabilidad:** Encapsular la comunicación con el proveedor de IA, inyectar instrucciones de dominio y forzar salidas estructuradas (JSON Schema).
     - **Regla:** Usa `responseMimeType: 'application/json'` + `responseJsonSchema` con `spokenSummary` y `codeOutput` requeridos, valida el parseo y reintenta una vez ante fallo transitorio.

  5. **IOMediaModule (`hooks/useMediaIO.*` o `services/mediaService.*`):**
     - **Responsabilidad:** Gestionar captura y salida multimedia nativa (dictado por voz STT, lectura en voz alta TTS, portapapeles de imágenes).
     - **Regla:** TTS lee únicamente `spokenSummary` sanitizado, sin símbolos de código.

  **Rutas canónicas:** `backend/config/appConfig.json`, `middlewares/rateLimiter.js`, `utils/payloadNormalizer.js`, `services/aiService.js`, `hooks/useMediaIO.js`, `server.js` + `aiRoutes.js`.

---

## 2. Flujo de Eventos y Estados (Frontend <-> Backend)

| Evento / Acción | Disparador | Carga Útil (Payload) | Respuesta / Efecto Esperado |
| :--- | :--- | :--- | :--- |
| `CONFIG_UPDATED` | Usuario guarda en Modal de Ajustes | `{ maxRpm, autoTxtLines, model, ... }` | Persiste en disco/storage y recarga parámetros sin reiniciar servidor. |
| `PAYLOAD_THRESHOLD_EXCEEDED` | Líneas de código/texto > `autoTxtLines` | `{ rawText, lineCount }` | Convierte automáticamente el contenido en un adjunto `.txt` en memoria y marca `usedAutoTxt`. |
| `AUTO_TXT_TOGGLED` | Interruptor manual de Auto-TXT | `{ enabled: boolean }` | Fuerza el empaquetado en `.txt` desde `PayloadNormalizerModule`. |
| `AI_REQUEST_SUBMITTED` | Clic en Enviar / Atajo de teclado | `FormData` (prompt, adjuntos, contexto) | Activa estado `LOADING`, consulta `TrafficControl` y ejecuta `AIOrchestrator`. |
| `RATE_LIMIT_REACHED` | Peticiones/minuto >= `maxRpm` | `{ retryAfterSeconds, remaining: 0 }` | Bloquea botón de envío y muestra cuenta regresiva en UI (HTTP `429`). |
| `AI_PROVIDER_ERROR` | JSON inválido o error transitorio del proveedor IA | `{ attempt: 1 }` | Reintento único con backoff sin consumir cupo local; fallo persistente devuelve HTTP `502`/`503`. |
| `AI_RESPONSE_RECEIVED` | Respuesta exitosa del proveedor IA | `{ spokenSummary, codeOutput, meta }` | Renderiza bloques separados y habilita lectura TTS solo de `spokenSummary`. |
| `TTS_TOGGLE_REQUESTED` | Clic en Escuchar / Detener | `{ text: spokenSummary, rate }` | Inicia o detiene la síntesis de voz ignorando bloques técnicos/código. |

---

## 3. Contratos de Interfaz (API & Datos)

### A. Contrato de Configuración (`GET /api/config` & `PUT /api/config`)
```json
{
  "maxRequestsPerMinute": 8,
  "autoTxtLineThreshold": 150,
  "aiModel": "string",
  "apiKeyOverride": "string | null",
  "ttsRate": 1.0
}
```
> `apiKeyOverride` es de solo escritura: `GET /api/config` devuelve `null` y nunca expone ni registra la clave; la clave se resuelve desde `GEMINI_API_KEY` o `PUT /api/config`.

### B. Contrato de Procesamiento Principal (`POST /api/process`)
- **Request (`multipart/form-data`):**
  - `prompt` (string, requerido): Instrucción, requerimiento o descripción del error.
  - `autoTxtFile` (File `.txt`, opcional): Archivo generado automáticamente o subido por el usuario.
  - `imageFile` (File `image/*`, opcional): Captura de pantalla de error o diagrama.
  - `autoTxtManual` (boolean, opcional): Fuerza el empaquetado en `.txt` sin depender del umbral.

- **Response Exitosa (`HTTP 200` - `application/json`):**
```json
{
  "status": "success",
  "data": {
    "spokenSummary": "Explicación en lenguaje natural limpia, sin símbolos de código.",
    "codeOutput": "Bloque técnico o código generado puro.",
    "usedAutoTxt": true
  },
  "rateLimit": {
    "remaining": 7,
    "limit": 8,
    "resetInSeconds": 58
  }
}
```

- **Response Límite Excedido (`HTTP 429` - `application/json`):**
```json
{
  "status": "rate_limited",
  "message": "Límite de peticiones por minuto alcanzado.",
  "rateLimit": {
    "remaining": 0,
    "limit": 8,
    "resetInSeconds": 24
  }
}
```

- **Response Error de Proveedor (`HTTP 502`/`503` - `application/json`):**
```json
{
  "status": "provider_error",
  "message": "No se pudo obtener una respuesta válida del proveedor de IA."
}
```

### C. Contrato de Estado de Cuota (`GET /api/rate-status`)
```json
{
  "remaining": 8,
  "limit": 8,
  "resetInSeconds": 0
}
```
