# test.md — Cómo ubicar archivos sin memorizar rutas (`archivos.md`)

Precisamente para eso existe `archivos.md` (y su **Tabla de Lectura Mínima**): tú no tienes que memorizar rutas ni saber de antemano qué archivo tocar.

En vez de dejar que el agente explore carpetas a ciegas leyendo 10–15 archivos, haces que lea **1 solo mapa pequeño** (`archivos.md`) para ubicar el archivo exacto. Según el caso, tienes 3 formas de hacerlo usando `guia_optimizada.md`:

---

## 1. Si no sabes qué archivos se tocan ni cuántos son → Modo 2 (la mejor por defecto)

Usas el **Modo 2**:

```text
Lee únicamente `resumen.md` y la sección afectada de `archivos.md`.
Propón un plan mínimo para: <describe el problema o mejora en tus palabras>.
Indica qué archivos exactos abrirás/editarás, riesgos sobre contratos y cómo validarás. No escribas código aún.
```

> **Por qué ahorra tokens:** El agente solo lee los mapas (sin abrir código todavía), identifica los 1–3 archivos exactos y te pide confirmación. Cuando dices `"Aprobado"`, abre únicamente esos archivos.

---

## 2. Si sabes que es un bug pequeño, pero no conoces la ruta → Modo 3 apoyado en `archivos.md`

No hace falta inventar la ruta; sustitúyela por el síntoma o área en el **Modo 3**:

```text
Consulta `archivos.md` (Tabla de Lectura Mínima) para ubicar el archivo responsable de <síntoma o área, ej: detener el audio TTS> y lee únicamente ese archivo (no explores otras carpetas).
Skill aplicable: ninguna.
Ajuste requerido:
- Actual: <qué falla cuando usas la app>
- Deseado: <qué debería pasar>
- Restricción: mantén intacto el resto de la lógica, contratos y estilos.
Valida con el comando del área y responde en el formato corto de `rules.md`.
```

---

## 3. Si ni siquiera estás seguro de cuál es la causa → Modo 6 primero

Usas el **Modo 6 (Solo lectura)** apuntando a `archivos.md` para que el agente diagnostique el problema en máximo 8 viñetas con archivo y línea exacta, sin editar nada. Con esa respuesta ya sabes si aplicar Modo 2, 3 o 4.

---



---
### 4. Modo 2 — Mejora Mediana sobre Módulo Existente (2 Pasos)
Lee únicamente `resumen.md` y la sección afectada de `archivos.md` (+ skill `<dominio>` si aplica).
Propón un plan mínimo para: 	(Opcional) Caché antes de cuota o compresión de imágenes.
Indica qué archivos exactos abrirás/editarás, riesgos sobre contratos y cómo validarás. No escribas código aún.

Una vez aprobado: `Aprobado. Implementa según el plan, valida y cierra con el formato corto de rules.md.`
---

## Resumen rápido de regla práctica

* **¿Sabes la ruta exacta?** → Modo 3 directo.
* **¿No sabes la ruta, pero es algo acotado?** → Modo 3 diciendo *"ubica primero en `archivos.md`"*.
* **¿No sabes qué ni cuánto se verá afectado?** → Modo 2 (plan mínimo primero) o Modo 6 (diagnóstico solo lectura).
