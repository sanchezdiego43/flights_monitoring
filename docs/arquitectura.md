# Arquitectura

## Fuentes de datos

### SerpApi — Google Flights (principal)
- Google Flights agrega aerolíneas y OTAs (incluida Trip.com) en un solo resultado. SerpApi lo expone como API JSON.
- Se usan dos motores:
  - `google_flights_calendar`: una consulta devuelve precios ida y vuelta para un **rango de fechas de salida** con una duración fija (`round_trip_days`). Es la forma más barata de barrer muchas combinaciones.
  - `google_flights`: búsqueda para una fecha concreta, con filtros `exclude_conns` (aeropuertos de conexión) y `exclude_airlines`. Devuelve itinerarios, escalas, duración, `price_insights` (nivel de precio y rango típico) y la URL de Google Flights.
- Todas las consultas se hacen con `currency=COP`, `gl=co` y `hl=es`, así que los precios llegan directamente en pesos.

### TRM — datos.gov.co
- Dataset oficial de la Superintendencia Financiera (`32sa-8pi3`). Se consulta en cada corrida (gratis) para guardar un equivalente en USD (`price_usd`) y la TRM usada (`trm`).
- Si falla, el escáner sigue sin USD.

### Descartadas / fase 2
- **Amadeus Self-Service**: cerrado el 17-jul-2026.
- **Scraping directo** de Trip.com, Skyscanner y aerolíneas: frágil y con bloqueos anti-bot. Se descarta para un sistema 24/7.
- **Travelpayouts / Aviasales Data API**: gratis, pero son precios en caché (2–7 días). Queda como fuente de confirmación en fase 2.

### ¿Por qué no filtrar sin EE.UU. desde el principio?
El motor de calendario solo acepta filtro por aerolínea; probado el 30-nov-2026, ignora `exclude_conns`. El buscador normal sí filtra escalas, pero cubre **un solo par de fechas por búsqueda**. Barrer ~10–13 salidas con el filtro costaría ~10–13 búsquedas por corrida en vez de 1. Por eso: calendario barato (excluyendo AA/UA/DL) → verificación sin EE.UU. solo cuando hay un candidato por debajo de 6,5M.

## Flujo del escáner (`Flights · Escáner BOG-BNE`)

1. **Cada 3 horas** (minuto 7) o manual.
2. **Config**: todos los parámetros del viaje y los umbrales.
3. **Revisar cupo SerpApi** (`/account.json`, no consume búsquedas). Si quedan menos de `minSearchesReserve`, la corrida se omite.
4. **Planificar búsqueda**: elige la duración del viaje rotando entre 31, 35 y 38 días según la franja horaria y el día del año. Calcula la última fecha de salida para no pasar del 26-jul.
5. **Obtener TRM**.
6. **SerpApi calendario**: 1 búsqueda. Excluye AA, UA y DL, que solo conectan vía EE.UU.
7. **Normalizar calendario**: filtra la ventana de fechas y guarda las filas en `flights_observations` (`source = gf_calendar`).
8. **Elegir candidato**: toma el precio mínimo. Si está por debajo de `verifyBelow` (6,5M), pasa a verificar; si no, la corrida termina.
9. **Verificar sin EE.UU.**: 1 búsqueda `google_flights` para esas fechas con `exclude_conns` (hubs de EE.UU. y Canadá). Además hay un segundo filtro en código.
10. **Evaluar oferta**: elige el itinerario más barato limpio y lo guarda (`source = gf_verified`, o `gf_verified_none` si no hay opción sin EE.UU.).
11. **Preparar alerta**: aplica las reglas (ver `reglas-de-alerta.md`) y la deduplicación. Si hay alerta, la inserta en `flights_alerts` y envía el primer WhatsApp.

## Flujo de insistencia (`Flights · Alertas insistentes`)

1. **Cada 2 minutos** lee las alertas con `status = pending`. Si no hay ninguna, termina sin llamar a Evolution.
2. **Buscar respuestas WhatsApp**: `chat/findMessages` de los últimos 25 mensajes, tanto en el número de alertas (`@s.whatsapp.net`) como en su ID `@lid` (`replyLidJid`). WhatsApp guarda las respuestas entrantes bajo el `@lid`.
3. **Decidir acción** por cada alerta:
   - Hay un mensaje entrante (`fromMe = false`) posterior a la creación de la alerta → `acked`, y se envía una confirmación.
   - `attempts >= 30` → `expired`, y se envía un aviso final.
   - Pasaron 2 minutos desde el último envío → reenvío con contador (`🔔 Recordatorio n/30`).
4. **Actualizar alerta** en la tabla y enviar los mensajes.

**Por qué polling y no webhook:** la instancia de Evolution ya tiene webhooks configurados para otros proyectos. `findMessages` evita tocar esa configuración.

**Requisito clave:** la instancia de Evolution debe ser un **número distinto al personal**. Los mensajes enviados desde la propia cuenta no generan notificación.

## Modelo de datos

### `flights_observations`
| Columna | Tipo | Descripción |
|---|---|---|
| observed_at | date | Momento de la consulta |
| run_id | string | ID de ejecución n8n |
| source | string | `gf_calendar`, `gf_verified`, `gf_verified_none` |
| outbound_date / return_date | string | YYYY-MM-DD |
| trip_days | number | Duración consultada |
| price_cop | number | Precio ida y vuelta en COP |
| price_usd / trm | number | Equivalente USD y TRM usada |
| airlines, stops, duration_min, layovers | — | Solo en verificados (tramo de ida) |
| price_level, typical_low, typical_high | — | `price_insights` de Google |

### `flights_alerts`
| Columna | Tipo | Descripción |
|---|---|---|
| alert_key | string | `salida\|regreso\|precio` (único) |
| created_at | date | Creación |
| status | string | `pending` / `acked` / `expired` |
| level | string | `fire` / `watch` / `record` |
| price_cop, outbound_date, return_date | — | Datos de la oferta |
| message | string | Texto enviado |
| attempts, last_sent_at, acked_at | — | Control de insistencia |

## Limitaciones conocidas
- La verificación revisa las escalas del **tramo de ida** que devuelve Google. El filtro `exclude_conns` debería aplicar a todo el itinerario, pero el regreso debe revisarse manualmente antes de pagar (la alerta lo recuerda).
- El `@lid` (`231232650666227@lid`) está fijo en Config. Si algún día cambia (por ejemplo, al reinstalar WhatsApp o cambiar de instancia), las respuestas dejarían de detectarse: se obtiene listando contactos de la instancia (`chat/findContacts`) y buscando el pushName.
- El plan gratis de SerpApi limita la frecuencia (ver `presupuesto-serpapi.md`).
