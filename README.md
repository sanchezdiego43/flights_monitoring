# flights_monitoring

Monitor 24/7 de precios de vuelos **Bogotá (BOG) → Brisbane (BNE)** para junio–julio de 2027, construido sobre **n8n self-hosted** (VPS / Easypanel). Cuando aparece una tarifa buena, envía alertas por **WhatsApp (Evolution API)** y sigue insistiendo hasta que se responda el mensaje.

> Estado: v0.1 **activo** desde el 30-nov-2026. Instancia Evolution `test1_whatsapp` → alertas a +57 322 900 0775.

## Requisitos del viaje

| Parámetro | Valor |
|---|---|
| Ruta | BOG → BNE, ida y vuelta, 1 adulto, económica |
| Salida | 12 – 24 jun 2027 |
| Regreso máximo | 26 jul 2027 |
| Duración | 31 / 35 / 38 días (rotando) — ~25 días hábiles de vacaciones |
| Restricción | **Sin escalas en EE.UU.** (sin visa americana). También se excluye Canadá |
| Precio promedio observado | ~7.000.000 COP |
| Umbral "oferta" | < 5.500.000 COP |

## Arquitectura

```
          ┌──────────────────┐   ┌─────────────────┐   ┌────────────────┐
          │ SerpApi          │   │ TRM             │   │ (fase 2)       │
          │ Google Flights   │   │ datos.gov.co    │   │ Travelpayouts  │
          └────────┬─────────┘   └────────┬────────┘   └───────┬────────┘
                   └───────────┬──────────┴────────────────────┘
                               ▼
          ┌─────────────────────────────────────────────┐
          │ n8n · Flights · Escáner BOG-BNE (cada 3h)    │
          │ cupo → calendario → normalizar (COP)        │
          │ → verificar sin EE.UU. → evaluar reglas     │
          └───────┬───────────────────────────┬─────────┘
                  ▼                           ▼
     Data Table flights_observations   Data Table flights_alerts
                                              │
                                              ▼
          ┌─────────────────────────────────────────────┐
          │ n8n · Flights · Alertas insistentes (2 min) │
          │ reenvía WhatsApp hasta recibir respuesta    │
          └─────────────────────────────────────────────┘
```

Detalle en [`docs/arquitectura.md`](docs/arquitectura.md).

## Componentes en n8n

| Workflow | ID | Trigger | Qué hace |
|---|---|---|---|
| Flights · Escáner BOG-BNE | `PCqR7rs6wj3BieAy` | Cada 3 h (+ manual) | Consulta precios, guarda histórico, crea alertas y envía el 1er WhatsApp |
| Flights · Alertas insistentes | `bkQQcsi1ehspAmtR` | Cada 2 min | Reenvía alertas pendientes hasta recibir respuesta (máx. 30) |

| Data Table | ID | Uso |
|---|---|---|
| `flights_observations` | `JYwIKKO3q8QygShJ` | Histórico de precios (calendario y verificados) |
| `flights_alerts` | `cZlM4Adm7FDhB0Fi` | Alertas y su estado (`pending` / `acked` / `expired`) |

El código fuente de cada workflow (n8n Workflow SDK) está en [`n8n/sdk/`](n8n/sdk/).

## Credenciales (en n8n, nunca en el repo)

| Credencial n8n | Tipo | Usada por |
|---|---|---|
| `SerpAPI account` | serpApi | Revisar cupo, SerpApi calendario, Verificar sin EE.UU. |
| Evolution API (instancia con número distinto al personal) | evolutionApi | Envío y lectura de WhatsApp |

## Documentación

- [`docs/arquitectura.md`](docs/arquitectura.md) — diseño, fuentes de datos y decisiones
- [`docs/reglas-de-alerta.md`](docs/reglas-de-alerta.md) — umbrales y lógica de alertas
- [`docs/presupuesto-serpapi.md`](docs/presupuesto-serpapi.md) — consumo del plan gratis
- [`docs/operacion.md`](docs/operacion.md) — cómo operar, ajustar y depurar
- [`docs/bitacora.md`](docs/bitacora.md) — registro de cambios
