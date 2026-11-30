# Bitácora

## 2026-11-30 — v0.1 puesta en marcha
- Investigación de fuentes: SerpApi Google Flights como principal. Amadeus Self-Service cerró el 17-jul-2026. Scraping directo de OTAs descartado.
- Decisión: plan gratis de SerpApi (250/mes). Escaneo cada 3h con 1 consulta al calendario por corrida, rotando duraciones de 31/35/38 días.
- Decisión: alertas por WhatsApp con Evolution API desde una instancia con un número distinto al personal, para que las notificaciones suenen. Se insiste cada 2 min hasta recibir respuesta (máx. 30).
- Decisión: detectar la respuesta con `chat/findMessages` (polling) para no tocar los webhooks existentes de Evolution.
- Creadas las Data Tables `flights_observations` y `flights_alerts`.
- Creados los workflows `Flights · Escáner BOG-BNE` (`PCqR7rs6wj3BieAy`) y `Flights · Alertas insistentes` (`bkQQcsi1ehspAmtR`).
- Probados con datos simulados: el filtro descarta itinerarios vía EE.UU., el mensaje se arma bien y las decisiones de reenvío/ack funcionan.
- Cambio pedido por Diego: escaneo **cada 3h** (8 corridas/día). Reserva de cupo subida a 10 búsquedas.
- Configurado: instancia Evolution `test1_whatsapp` (número distinto al personal), alertas a +57 322 900 0775.
- **Primera corrida real** (35 días, salidas 12–21 jun 2027): $6.619.080 – $6.706.580 COP ida y vuelta (~US$1.890–1.920 con TRM $3.498,46). Google marca todas como `low_price`. Ninguna bajó de 6,5M, así que no se gastó verificación.
- **Prueba A/B de `exclude_conns` en el calendario:** SerpApi descarta el parámetro (no aparece en `search_parameters`) y devolvió el mismo resultado en caché. Conclusión: el calendario **no** filtra aeropuertos de conexión. Se mantiene el diseño de dos pasos (calendario barato → verificación sin EE.UU. solo para candidatos). El flag `calendarExcludeConns` en Config no tiene efecto.
- Dato útil: las respuestas en caché de SerpApi (~1h) no consumen búsquedas. El ciclo del plan gratis se renueva el **18 de cada mes**.
- Prueba real de WhatsApp: el recordatorio 1/30 se envió correctamente. `findMessages` devuelve el chat con `remoteJid = 573229000775@s.whatsapp.net`.
- Ambos workflows **publicados y activos** (30-nov-2026, ~12:15 COT).
- Nota de seguridad: la respuesta de `/account.json` incluye la API key de SerpApi y queda en el log de ejecuciones de n8n (instancia privada).

## 2026-11-30 — fix: respuestas bajo @lid
- Problema: Diego respondió la prueba, pero el sistema siguió insistiendo.
- Causa: WhatsApp guarda la respuesta bajo el ID `231232650666227@lid` y no bajo `573229000775@s.whatsapp.net`; `findMessages` filtrando por número no la veía. Se diagnosticó listando contactos de la instancia (workflow temporal, ya archivado).
- Fix: el workflow de alertas consulta ambos IDs (`alertNumber` y `replyLidJid` en Config) y une los resultados. Prueba real: la respuesta de las 12:14 se detectó, la alerta quedó `acked` y llegó la confirmación ✅.
