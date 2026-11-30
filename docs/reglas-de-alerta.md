# Reglas de alerta

Todos los valores se configuran en el nodo **Config** del escáner.

| Nivel | Condición | Encabezado |
|---|---|---|
| `fire` | precio verificado < `fireBelow` (5.500.000 COP) | 🔥🔥 OFERTA BOG → BNE 🔥🔥 |
| `watch` | precio verificado < `watchBelow` (6.200.000 COP) | 👀 Precio bajo BOG → BNE |
| `record` | precio < 98% del mínimo verificado histórico (con al menos `minHistoryForRecord` = 3 verificaciones previas) | 📉 Nuevo mínimo BOG → BNE |

## Cuándo se verifica
Solo se gasta una búsqueda de verificación si el mínimo del calendario es < `verifyBelow` (6.500.000 COP). El precio del calendario puede venir de un itinerario vía EE.UU.; la verificación busca la mejor opción sin EE.UU. para esas mismas fechas.

## Deduplicación
No se vuelve a alertar por el mismo par de fechas salvo que el precio baje al menos `realertDropPct` (2%) frente a la alerta anterior.

## Insistencia
- Primer mensaje: inmediato, desde el escáner.
- Reenvío cada 2 minutos con `🔔 Recordatorio n/30`.
- Se detiene cuando se responde **cualquier** mensaje al número de alertas (`acked`), o tras 30 intentos (~1 hora, `expired`).

## Contenido del mensaje
Precio en COP (y su equivalente en USD), fechas, duración, aerolíneas, escalas de ida, horas de vuelo, nivel de precio de Google con su rango típico y el link a Google Flights.

## Calibración
Los umbrales parten del precio más bajo que Diego ha visto (5,5M) y del promedio (~7M). Con el dólar cerca de $3.300 (nov-2026, frente a ~$3.770 un año antes), es posible ver precios menores en COP. Conviene revisar `typical_low` / `typical_high` en `flights_observations` después de una semana y ajustar.
