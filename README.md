# Appian SAIL Assistant

Aplicación web local (**React + Node.js**) impulsada por **Google Gemini Flash** para generar código **Appian SAIL** limpio (*pretty-print*) y diagnosticar errores a partir de texto, archivos `.txt` o capturas de pantalla, con soporte nativo para dictado y lectura por voz.

![Vista previa de Appian SAIL Assistant](plan/oscuro.png)

> También incluye tema claro (*Estudio Flotante*): ver `plan/claro.png`.

---

## Características Principales

- **Entrada Multimodal:** Permite escribir requerimientos, dictar por voz (Web Speech API), adjuntar archivos `.txt` o pegar capturas de pantalla directamente con `Ctrl+V` (con vista previa).
- **Auto-TXT Inteligente:** Si el código o requerimiento supera el umbral configurado (por defecto **150 líneas**) o se activa el modo manual, el backend empaqueta el contenido en un archivo `.txt` en memoria antes de enviarlo al modelo.
- **Salida Estructurada (Voz vs. Código):** Separa la explicación en lenguaje natural (`spokenSummary`, apta para lectura en voz alta sin símbolos técnicos) del código SAIL indentado listo para copiar (`codeOutput`).
- **Control de Tráfico y Cuota (Rate Limiter):** Ventana deslizante configurable (por defecto **8 peticiones/minuto**) con indicador en tiempo real y cuenta regresiva ante respuestas HTTP `429`.
- **Configuración en Caliente:** Panel de **Ajustes** para modificar el modelo de Gemini, la API Key, la versión objetivo de Appian, el umbral de líneas y la velocidad de voz sin reiniciar el servidor.
- **Dual Theme (Claro / Oscuro):** Interfaz minimalista con modo oscuro (*Raycast*, por defecto) y modo claro (*Estudio Flotante*), alternable en cabecera y persistida sin FOUC.
- **Trazas en Tiempo Real:** Consola colapsable (`LogDrawer`) con eventos de frontend y backend (`GET|DELETE /api/logs`).
- **Caché y Resiliencia:** Caché en memoria por huella SHA-256 para evitar envíos duplicados, reintentos automáticos con *backoff* y validación de salida SAIL.

---

## Arquitectura Modular

El proyecto sigue un diseño desacoplado bajo estándares estrictos de modularidad (**máximo 150 líneas por archivo**, **máximo 30 líneas por función** y **cero hardcoding**):

| Módulo | Responsabilidad |
| :--- | :--- |
| **`ConfigModule`** | Fuente única de configuración (`backend/config/appConfig.json`) con recarga en caliente vía `GET / PUT /api/config`. |
| **`TrafficControlModule`** | Control de peticiones por minuto en memoria antes de invocar al proveedor de IA (`GET /api/rate-status`). |
| **`PayloadNormalizerModule`** | Normaliza texto, archivos `.txt` e imágenes (con validación de tamaño y MIME) marcando `usedAutoTxt`. |
| **`AIOrchestratorModule`** | Orquesta `@google/genai` con `responseJsonSchema`, caché por huella y reintento interno. |
| **`ObservabilityModule`** | Registra y sincroniza trazas en memoria vía `GET|DELETE /api/logs` y `LogDrawer.jsx`. |
| **`IOMediaModule`** | Gestiona dictado por voz (STT), síntesis de voz sanitizada (TTS) y lectura de portapapeles en React. |
| **`UIThemeModule`** | Gestiona el sistema Dual Theme (`dark`/`light`), tokens CSS y persistencia sin FOUC. |

---

## Stack Tecnológico

- **Frontend:** React, Vite, Tailwind CSS, Web Speech API.
- **Backend:** Node.js, Express, Multer, `@google/genai`.
- **Persistencia Ligera:** Configuración local en JSON (`appConfig.json`) y caché en memoria.

---

## Endpoints de la API

- `POST /api/process` — Procesa prompts, archivos `.txt` e imágenes (`multipart/form-data`) y devuelve `{ spokenSummary, codeOutput, usedAutoTxt }`.
- `GET / PUT /api/config` — Consulta o actualiza en caliente los parámetros operativos (`appianVersion`, `maxRequestsPerMinute`, `autoTxtLineThreshold`, `aiModel`, `ttsRate`, `apiKeyOverride`).
- `GET /api/rate-status` — Devuelve el estado actual de la cuota (`remaining`, `limit`, `resetInSeconds`).
- `GET / DELETE /api/logs` — Consulta o limpia las trazas operativas en memoria del backend.

---

## Instalación y Uso Local

1. **Clonar el repositorio:**
   ```bash
   git clone <url-de-tu-repositorio>
   cd <nombre-del-proyecto>
   ```

2. **Configurar variables de entorno en `backend/.env`:**
   ```env
   GEMINI_API_KEY=tu_api_key_de_google_ai_studio
   ```

3. **Instalar dependencias e iniciar Backend y Frontend:**
   ```bash
   # Opción rápida en Windows
   run.bat

   # Terminal 1 - Backend
   cd backend && npm install && npm start

   # Terminal 2 - Frontend
   cd frontend && npm install && npm run dev
   ```

4. **Validación y pruebas:**
   ```bash
   npm run lint
   npm test
   npm --prefix frontend run build
   ```
   
   <img width="1045" height="795" alt="image" src="https://github.com/user-attachments/assets/38575d35-8555-4f27-941a-037839434afd" />

