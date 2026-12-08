# 0042. Rendimiento de un agente en la pantalla (solo lectura)

- **Estado:** Aceptada
- **Fecha:** 2026-12-08
- **Fuente:** petición de Adrián: ver cómo va cada agente (capital total, disponible, lo gastado y lo ganado) en gráficas. Amplía la [ADR-0030](0030-agentes-dinamicos-api-ui.md).

## Contexto

La pantalla solo gestionaba agentes. Para vigilar el bot hacían falta consultas a la base de datos. El servidor ya guarda el valor
de cada agente al cierre de cada día (`arena_agent_day`, que escribe también el ciclo de los agentes reales) y todas las
ejecuciones (`fill`, `trade_order`). No guarda el efectivo ni lo invertido por día.

## Decisión

1. Dos rutas de **solo lectura**, con el mismo token que el resto: `GET /api/agents/{id}/performance` y
   `GET /api/agents/{id}/orders?limit=` (100 por defecto, 500 como máximo). Siguen CQRS de nivel 1: un puerto de entrada
   (`QueryAgentPerformance`), un puerto de salida (`AgentPerformanceReadModel`, implementado en JDBC), un servicio y DTO de lectura.
   Si no se cablean, responden 404, como la ruta fiscal.
2. **Qué es cada serie.** `equity` es el valor guardado al cierre de cada día (dato, no cálculo). `cash`, `invested` y `fees` son
   **una estimación** reconstruida con las ejecuciones: `cash = capital − comprado + vendido − comisiones`, con el capital actual del
   agente; `invested = comprado − vendido` (a coste); `fees` es el acumulado. No incluyen dividendos ni cambios de capital por
   escalado. La pantalla lo dice en el propio panel. Si más adelante se guarda el efectivo real por día, estas series pasan a ser
   dato y esta ADR se sustituye.
3. **Qué no hay todavía:** comparación con el *benchmark* de la arena (empieza en otra fecha y con otro capital), ni valor por
   posición. Con un solo punto se dibuja el punto, sin línea.
4. **Gráficas sin librería:** SVG propio (`LineChart`), sin dependencias nuevas. Tres series de la paleta categórica de la guía de
   visualización (azul, naranja y turquesa; validada en claro y oscuro), líneas de 2 px, cuadrícula fina, leyenda con dos o más
   series, cursor con etiqueta al pasar el ratón y los mismos números en una tabla. Texto siempre en la tinta de texto, nunca en el
   color de la serie.
5. **Corrección de paso:** el `ObjectMapper` de `AgentsApiServer` no tenía el módulo de fechas de Java, así que cualquier respuesta con
   `LocalDate` o `Instant` rompía la conexión sin respuesta. Afectaba también a `GET /api/agents/{id}/tax/{year}` (ADR-0039), que no
   tenía prueba HTTP. Ahora se registra `JavaTimeModule` con fechas ISO-8601, y el contrato de la API cubre una respuesta con fechas.

## No comprobado

- Las dos rutas con datos reales de un agente en la demo (solo hay pruebas con datos de prueba y consultas SQL contra PostgreSQL 16).
- Cómo se ve con meses de historial (el eje X reparte los días por igual, sin huecos de fines de semana).

## Consecuencias

- El contrato `contract/api-contract.json` tiene tres operaciones nuevas, probadas en el servidor (`ApiContractTest`) y en el cliente.
- El valor del agente solo existe desde el primer ciclo: un agente nuevo muestra «todavía no hay ningún día registrado».
