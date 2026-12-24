# rules.md - Estándares Universales de Calidad de Código

## 1. Arquitectura y Diseño
- **Desacoplamiento:** La interfaz de usuario (UI) nunca debe contener llamadas directas a APIs externas ni lógica de negocio compleja; debe delegar a servicios o controladores.
- **Configuración en caliente:** Siempre que existan parámetros operativos (límites de tasa, umbrales, modelos, tiempos de espera), expónlos en un archivo de configuración (JSON/ENV) y, si aplica interfaz, en un panel o modal de ajustes.
- **Dependencias mínimas:** Prioriza APIs nativas del lenguaje o navegador antes de instalar librerías de terceros pesadas.

## 2. Convenciones de Escritura
- **Nombres descriptivos:** Usa nombres autoexplicativos (`camelCase` para funciones/variables, `PascalCase` para clases/componentes, `UPPER_SNAKE_CASE` para constantes).
- **Manejo defensivo de errores:** Toda operación de red, lectura de archivos o llamada externa debe estar envuelta en bloques `try/catch` devolviendo mensajes de error claros y controlados.
- **Comentarios con propósito:** No comentes lo obvio (`// suma a + b`); documenta únicamente decisiones de arquitectura, reglas de negocio o contratos de datos.
