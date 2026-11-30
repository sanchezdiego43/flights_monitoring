# Bitácora

## 2026-11-30 — v0.1 puesta en marcha
- Investigación de fuentes: SerpApi Google Flights como principal. Amadeus Self-Service cerró el 17-jul-2026. Scraping directo de OTAs descartado.
- Decisión: plan gratis de SerpApi (250/mes). Escaneo cada 3h con 1 consulta al calendario por corrida, rotando duraciones de 31/35/38 días.
- Decisión: alertas por WhatsApp con Evolution API desde una instancia con un número distinto al personal, para que las notificaciones suenen. Se insiste cada 2 min hasta recibir respuesta (máx. 30).
- Decisión: detectar la respuesta con `chat/findMessages` (polling) para no tocar los webhooks existentes de Evolution.
- Creadas las Data Tables `flights_observations` y `flights_alerts`.
- Creados los workflows `Flights · Escáner BOG-BNE` (`PCqR7rs6wj3BieAy`) y `Flights · Alertas insistentes` (`bkQQcsi1ehspAmtR`).
- Probados con datos simulados: el filtro descarta itinerarios vía EE.UU., el mensaje se arma bien y las decisiones de reenvío/ack funcionan.
- Pendiente: nombre de la instancia de Evolution, credenciales SerpApi en los nodos HTTP, primera corrida real, prueba real de WhatsApp y activación.
