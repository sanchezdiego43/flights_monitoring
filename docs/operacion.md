# Operación

## Puesta en marcha (checklist)
1. En n8n, abrir **Flights · Escáner BOG-BNE** y asignar la credencial `SerpAPI account` a los nodos *Revisar cupo SerpApi*, *SerpApi calendario* y *Verificar sin EE.UU.*
2. Revisar que los nodos de Evolution usen la credencial de la instancia con el número de alertas.
3. En el nodo **Config** de ambos workflows: `evolutionInstance` y `alertNumber`.
4. Ejecutar **Prueba manual** del escáner y revisar la ejecución.
5. Prueba de WhatsApp: insertar una alerta de prueba en `flights_alerts` (`status = pending`) y confirmar que llegan los recordatorios y que se detienen al responder.
6. Publicar (activar) ambos workflows.

## Ajustes frecuentes (nodo Config)
| Quiero… | Cambiar |
|---|---|
| Otras fechas | `outboundFrom`, `outboundTo`, `latestReturn` |
| Otras duraciones | `tripLengths` |
| Otros umbrales | `fireBelow`, `watchBelow`, `verifyBelow` |
| Permitir Canadá (si hay visa) | quitar `YYZ`, `YVR`, `YUL`, `YYC` de `blockedConnections` |
| Más / menos insistencia | `maxAttempts`, `resendEveryMs` (workflow de alertas) |

## Consultas útiles
- Mínimo de los últimos 7 días: filtrar `flights_observations` por `observed_at` y ordenar por `price_cop`.
- Detener alertas manualmente: cambiar `status` a `acked` en `flights_alerts`.

## Depuración
| Síntoma | Revisar |
|---|---|
| No corre el escáner | ¿Workflow publicado? Ejecución en *Executions* |
| `go: false` en *Planificar búsqueda* | Cupo SerpApi bajo (`searches_left`) |
| Calendario sin precios | Respuesta de *SerpApi calendario* (parámetros, error de SerpApi) |
| La alerta no deja de insistir | Salida de *Buscar respuestas WhatsApp (LID)*: ¿aparece tu respuesta con `fromMe: false`? Si no, el `@lid` cambió: actualiza `replyLidJid` en Config |
| No llega WhatsApp | Instancia conectada en Evolution; número con indicativo 57 |
