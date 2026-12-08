# 0043. Pantalla con panel de control y navegación lateral

- **Estado:** Aceptada
- **Fecha:** 2026-12-08
- **Fuente:** petición de Adrián: la pantalla era demasiado simple; quiere un diseño más profesional y visual. Amplía la [ADR-0030](0030-agentes-dinamicos-api-ui.md) y la [ADR-0042](0042-rendimiento-de-un-agente-en-la-pantalla.md).

## Contexto

La pantalla era una sola columna con una tabla de agentes. Para saber cómo iba el bot había que abrir cada agente, o mirar Telegram y la
base de datos.

## Decisión

1. **Estructura:** barra lateral con cuatro páginas (Panel, Agentes, Catálogo, Informe fiscal) y barra superior con el estado del
   interruptor de emergencia, el modo y la salida. La página de inicio es el **Panel**: totales de todos los agentes (valor, ganancia,
   comisiones, activos), una gráfica que compara los agentes, el estado del bot, una tarjeta por agente con su mini-gráfica y las últimas
   órdenes. Los formularios y paneles que ya existían no cambian de comportamiento.
2. **Datos nuevos, solo lectura:** `GET /api/system/status` devuelve el mismo estado que el servidor de estado (sin importes ni
   secretos). Si no está activado, la pantalla sigue funcionando y dice que no pudo leerlo. El informe fiscal (ADR-0039) se ve ya en la
   pantalla, con descarga en CSV.
3. **Sin librerías nuevas:** el diseño es CSS propio con colores de la guía de visualización, claro y oscuro según el sistema, y se adapta a
   pantallas pequeñas. Los estados llevan siempre palabra e icono, no solo color; el color de un agente es el mismo en todas las gráficas
   (su posición por identificador, nunca su rendimiento).
4. **Qué cuenta como «bien»:** el panel marca como «Atención» un interruptor activo, órdenes de resultado desconocido y días atascados o
   fallidos, y como «Revisar» las incidencias de datos de los últimos 30 días. Son reglas de presentación, no de negocio: las alertas
   reales siguen siendo las de Telegram y Alertmanager.
5. **Cambio en las pruebas:** el contrato de la API (`contract/api-contract.json`) incluye ahora el estado del bot y el informe fiscal, con
   respuesta correcta y con 409. La prueba de navegador pasa por el Panel y por las páginas nuevas.

## No comprobado

- El aspecto con datos reales de varios agentes y meses de historial (las capturas se hicieron con datos de prueba).
- La prueba de navegador contra el bot real con la navegación nueva: solo corre en CI.
- Accesibilidad más allá de nombres, roles y color nunca solo: no se ha probado con un lector de pantalla.

## Pendiente

Cerrar posiciones de un agente parado, un interruptor de emergencia con botón, y mostrar en el Panel la comparación con el *benchmark*.
