# Presupuesto SerpApi (plan gratis)

Plan Free: **250 búsquedas/mes**, 50/hora. Consultar `/account.json` no consume búsquedas.

| Concepto | Cálculo | Búsquedas/mes |
|---|---|---|
| Calendario | 8 corridas/día (cada 3h) × 30–31 días | 240–248 |
| Verificación | 1 por corrida, solo si calendario < 6,5M | variable |
| **Total** | | **≥ 240, al límite del plan** |

El ciclo se renueva el **18 de cada mes** (`plan_renewal_date`). Las respuestas en caché de SerpApi (misma búsqueda en ~1h) no consumen cupo.

## Protección
- Antes de cada corrida se revisa el cupo. Si quedan menos de `minSearchesReserve` (10), **la corrida se omite** y esas búsquedas quedan reservadas para verificar una oferta.
- En meses de 31 días, o con varias verificaciones, el escáner puede pausarse los últimos 1–2 días del ciclo de facturación de SerpApi.

## Opciones si se queda corto
1. Volver a cada 4h (180/mes + verificaciones).
2. Plan Starter de SerpApi (US$25, 1.000/mes) durante la temporada de compra.
3. Fase 2: Travelpayouts como fuente gratuita complementaria.
