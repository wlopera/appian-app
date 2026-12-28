> **Estado:** Implementado — Fases UI-1 a UI-5 completadas; tokens semánticos finales (incluidos `--bg-code`, `--bg-keycap`, `--status-*` y `--focus-ring`) viven en `frontend/src/styles/themes.css`.

# Especificación de Rediseño UI: Appian SAIL Assistant (Dual Theme)

## 1. Objetivo General
Actualizar la interfaz de **Appian SAIL Assistant** eliminando la estética oscura azulada genérica, e implementando un sistema de diseño dual moderno, limpio y minimalista con soporte para **Modo Claro (Estudio Flotante)** y **Modo Oscuro (Estilo Raycast)**, alternables mediante un botón en la cabecera.

Mantener intacta toda la lógica funcional, textos en español, atajos de teclado (`Ctrl + V`, `Ctrl + Enter`) y estructura dividida de dos columnas (`Entrada` y `Salida`).

---

## 2. Sistema de Variables CSS (Tokens de Diseño)

Implementar mediante atributos `data-theme="light"` y `data-theme="dark"` en el elemento `:root` o `<body>`, persistiendo la selección del usuario en `localStorage`.

### Tema Claro (`data-theme="light"`) — *Estudio Flotante*
- `--bg-app`: `#DCE3EC` (Fondo general gris azulado suave)
- `--bg-card`: `#FFFFFF` (Tarjetas flotantes `Entrada` y `Salida`)
- `--bg-input`: `#F4F6F9` (Fondo del área de texto)
- `--bg-btn-secondary`: `#EEF2F6` (Botones de adjuntos y badges de cabecera)
- `--bg-btn-secondary-hover`: `#E2E8F0`
- `--bg-btn-primary`: `#27272A` (Botón principal `Enviar` estilo píldora)
- `--bg-btn-primary-hover`: `#18181B`
- `--text-primary`: `#18181B` (Títulos y texto principal)
- `--text-secondary`: `#52525B` (Subtítulos, placeholders y contadores)
- `--text-on-primary`: `#FFFFFF` (Texto dentro del botón `Enviar`)
- `--border-card`: `transparent`
- `--border-input`: `#E2E8F0`
- `--shadow-card`: `0 8px 24px rgba(15, 23, 42, 0.06)`
- `--radius-card`: `20px`
- `--radius-btn-primary`: `9999px` (Estilo píldora)

### Tema Oscuro (`data-theme="dark"`) — *Estilo Raycast*
- `--bg-app`: `#111111` (Fondo negro mate profundo)
- `--bg-card`: `#1A1A1A` (Tarjetas `Entrada` y `Salida` en carbón neutro)
- `--bg-input`: `#141414` (Fondo del área de texto)
- `--bg-btn-secondary`: `#222224` (Botones de adjuntos)
- `--bg-btn-secondary-hover`: `#2C2C2E`
- `--bg-btn-primary`: `#2C2C2E` (Botón principal `Enviar` elevado)
- `--bg-btn-primary-hover`: `#3A3A3C`
- `--text-primary`: `#F2F2F2` (Blanco humo para títulos y acciones)
- `--text-secondary`: `#8E8E93` (Gris neutro para subtítulos y placeholders)
- `--text-on-primary`: `#F2F2F2`
- `--border-card`: `rgba(255, 255, 255, 0.08)` (Borde fino translúcido de `1px`)
- `--border-input`: `rgba(255, 255, 255, 0.06)`
- `--shadow-card`: `0 4px 20px rgba(0, 0, 0, 0.4)`
- `--radius-card`: `14px`
- `--radius-btn-primary`: `8px`

---

## 3. Reglas de Componentes y Layout

### A. Cabecera Superior
- **Izquierda:**
  - Icono minimalista de documento/código junto al título `Appian SAIL Assistant` (`font-weight: 600`, `color: var(--text-primary)`).
  - Subtítulo `Generación de código SAIL y diagnóstico por texto, .txt o imagen` (`color: var(--text-secondary)`).
- **Derecha (Controles alineados horizontalmente):**
  - **Badge de estado:** Pastilla con fondo `var(--bg-btn-secondary)`, punto indicador verde esmeralda (`#10B981`) y texto `8/8 peticiones · IDLE`.
  - **Botón Toggle de Tema:** Botón compacto con icono de **Sol / Luna** que alterna entre `light` y `dark` al hacer clic.
  - **Botón Ajustes:** Pastilla limpia con icono de engranaje y texto `Ajustes` usando `var(--bg-btn-secondary)`.

### B. Panel Izquierdo (`Entrada`)
- Contenedor con `background: var(--bg-card)`, `border: 1px solid var(--border-card)`, `border-radius: var(--radius-card)` y `box-shadow: var(--shadow-card)`.
- **Barra superior del panel:**
  - Título `Entrada` a la izquierda.
  - A la derecha: botón de texto sutil `Limpiar` (`color: var(--text-secondary)`) y botón principal `Enviar` (`background: var(--bg-btn-primary)`, `color: var(--text-on-primary)`, `border-radius: var(--radius-btn-primary)`).
  - **Keycap Badge:** Dentro del botón `Enviar`, incluir una etiqueta de tecla compacta `Ctrl ↵` con fondo semitransparente (`rgba(255,255,255,0.12)`).
- **Área de texto (`textarea`):**
  - Fondo `var(--bg-input)`, borde `1px solid var(--border-input)`, esquinas redondeadas (`12px`), tipografía monoespaciada limpia para el placeholder y código.
- **Pie del panel:**
  - Texto de estado `0 líneas / umbral 150 · Ctrl + V para pegar imagen` en `var(--text-secondary)`.
  - Fila inferior con los 3 botones de acción (`Dictar voz`, `Adjuntar .txt`, `Adjuntar imagen`) estilizados como pastillas/botones compactos con icono + texto usando `var(--bg-btn-secondary)` y hover `var(--bg-btn-secondary-hover)`.

### C. Panel Derecho (`Salida`)
- Misma tarjeta base (`var(--bg-card)`, `var(--radius-card)`, `var(--shadow-card)`).
- **Barra superior:** Título `Salida` a la izquierda y texto `Cuota: 8/8` a la derecha en `var(--text-secondary)`.
- **Estado vacío (Idle):**
  - Centrado vertical y horizontalmente: icono de código sutil, mensaje `Envía una instrucción para generar la explicación y el código SAIL.` y dos botones píldora de acción rápida (`Crear grid paginado` y `Diagnosticar error`) con fondo `var(--bg-btn-secondary)` que rellenan el input al hacer clic.
- **Estado con respuesta:**
  - Mostrar bloque de código SAIL con botón discreto `Copiar Respuesta ↵` en la esquina superior derecha.

### D. Consola de Trazas (Colapsable)
- Reemplazar la barra inferior fija por una **pestaña flotante discreta** en la esquina inferior izquierda (`Trazas (0 eventos)` con icono de flecha desplegable).
- Estilizada con `var(--bg-card)`, borde sutil y sombra suave; solo se expande hacia arriba al hacer clic.

---

## 4. Instrucciones de Ejecución para Antigravity
1. Crea o actualiza el archivo de estilos globales (`index.css` o `themes.css`) con las variables definidas en la **Sección 2**.
2. Añade el estado `theme` (`'light' | 'dark'`) en el componente principal de la aplicación, inicializándolo desde `localStorage` (por defecto `'dark'`).
3. Refactoriza las clases de los contenedores, botones y `textarea` para que consuman exclusivamente las variables CSS anteriores, asegurando transiciones suaves (`transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease`).
4. Verifica que ningún elemento conserve tonos azul marino o bordes neón antiguos.
