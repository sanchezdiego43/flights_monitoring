import { workflow, node, trigger, sticky, newCredential, ifElse, expr } from '@n8n/workflow-sdk';

const cadaTresHoras = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'Cada 3 horas',
    parameters: { rule: { interval: [{ field: 'hours', hoursInterval: 3, triggerAtMinute: 7 }] } },
    position: [0, 200]
  },
  output: [{}]
});

const ejecucionManual = trigger({
  type: 'n8n-nodes-base.manualTrigger',
  version: 1,
  config: { name: 'Prueba manual', position: [0, 400] },
  output: [{}]
});

const configNode = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Config',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "return [{ json: {\n  tz: 'America/Bogota',\n  evolutionInstance: 'test1_whatsapp',\n  alertNumber: '573229000775',\n  origin: 'BOG',\n  destination: 'BNE',\n  outboundFrom: '2027-06-12',\n  outboundTo: '2027-06-24',\n  latestReturn: '2027-07-26',\n  tripLengths: [31, 35, 38],\n  verifyBelow: 6500000,\n  watchBelow: 6200000,\n  fireBelow: 5500000,\n  minSearchesReserve: 10,\n  realertDropPct: 0.02,\n  minHistoryForRecord: 3,\n  excludeAirlines: 'AA,UA,DL',\n  calendarExcludeConns: true,\n  blockedConnections: ['MIA','FLL','MCO','TPA','IAH','HOU','DFW','ATL','LAX','SFO','SEA','JFK','EWR','LGA','ORD','IAD','DCA','BOS','DEN','PHX','CLT','DTW','MSP','PHL','LAS','SAN','SLC','HNL','YYZ','YVR','YUL','YYC']\n} }];"
    },
    position: [220, 300]
  },
  output: [{ tz: 'America/Bogota', evolutionInstance: 'inst', alertNumber: '573000000000', origin: 'BOG', destination: 'BNE', outboundFrom: '2027-06-12', outboundTo: '2027-06-24', latestReturn: '2027-07-26', tripLengths: [31, 35, 38], verifyBelow: 6500000, watchBelow: 6200000, fireBelow: 5500000, minSearchesReserve: 10, realertDropPct: 0.02, minHistoryForRecord: 3, excludeAirlines: 'AA,UA,DL', blockedConnections: ['MIA'] }]
});

const revisarCupo = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Revisar cupo SerpApi',
    parameters: {
      method: 'GET',
      url: 'https://serpapi.com/account.json',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'serpApi',
      options: { response: { response: { neverError: true } } }
    },
    credentials: { serpApi: newCredential('SerpAPI account') },
    position: [440, 300]
  },
  output: [{ account_email: 'x@y.com', plan_searches_left: 240, total_searches_left: 240, this_month_usage: 10 }]
});

const planificar = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Planificar búsqueda',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst q = $input.first().json || {};\nconst raw = q.total_searches_left ?? q.plan_searches_left;\nconst left = raw === undefined || raw === null ? null : Number(raw);\nif (left !== null && left < cfg.minSearchesReserve) {\n  return [{ json: { go: false, searches_left: left, reason: 'Cupo SerpApi bajo, se omite la corrida' } }];\n}\nconst now = DateTime.now().setZone(cfg.tz);\nconst slot = Math.floor(now.hour / 3);\nconst idx = (now.ordinal + slot + 2) % cfg.tripLengths.length;\nconst tripDays = cfg.tripLengths[idx];\nconst lastOut = DateTime.fromISO(cfg.latestReturn).minus({ days: tripDays });\nconst capOut = DateTime.fromISO(cfg.outboundTo);\nconst end = lastOut < capOut ? lastOut : capOut;\nreturn [{ json: {\n  go: true,\n  searches_left: left,\n  trip_days: tripDays,\n  date_range_start: cfg.outboundFrom,\n  date_range_end: end.toISODate(),\n  run_id: String($execution.id)\n} }];"
    },
    position: [660, 300]
  },
  output: [{ go: true, searches_left: 240, trip_days: 35, date_range_start: '2027-06-12', date_range_end: '2027-06-21', run_id: '1' }]
});

const hayCupo = ifElse({
  version: 2.3,
  config: {
    name: '¿Hay cupo?',
    parameters: {
      conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'loose' },
        conditions: [{ leftValue: expr('{{ $json.go }}'), operator: { type: 'boolean', operation: 'true', singleValue: true }, rightValue: '' }],
        combinator: 'and'
      }
    },
    position: [880, 300]
  }
});

const obtenerTrm = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Obtener TRM',
    parameters: {
      method: 'GET',
      url: 'https://www.datos.gov.co/resource/32sa-8pi3.json',
      sendQuery: true,
      specifyQuery: 'keypair',
      queryParameters: { parameters: [{ name: '$order', value: 'vigenciadesde DESC' }, { name: '$limit', value: '1' }] },
      options: { response: { response: { neverError: true } }, timeout: 15000 }
    },
    onError: 'continueRegularOutput',
    alwaysOutputData: true,
    executeOnce: true,
    position: [1100, 200]
  },
  output: [{ valor: '3326.96', unidad: 'COP', vigenciadesde: '2026-11-30T00:00:00.000', vigenciahasta: '2026-11-30T00:00:00.000' }]
});

const calendario = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'SerpApi calendario',
    parameters: {
      method: 'GET',
      url: 'https://serpapi.com/search.json',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'serpApi',
      sendQuery: true,
      specifyQuery: 'keypair',
      queryParameters: { parameters: [
        { name: 'engine', value: 'google_flights_calendar' },
        { name: 'departure_id', value: expr("{{ $('Config').first().json.origin }}") },
        { name: 'arrival_id', value: expr("{{ $('Config').first().json.destination }}") },
        { name: 'type', value: '1' },
        { name: 'round_trip_days', value: expr("{{ $('Planificar búsqueda').first().json.trip_days }}") },
        { name: 'date_range_start', value: expr("{{ $('Planificar búsqueda').first().json.date_range_start }}") },
        { name: 'date_range_end', value: expr("{{ $('Planificar búsqueda').first().json.date_range_end }}") },
        { name: 'exclude_airlines', value: expr("{{ $('Config').first().json.excludeAirlines }}") },
        { name: 'exclude_conns', value: expr("{{ $('Config').first().json.calendarExcludeConns ? $('Config').first().json.blockedConnections.join(',') : '' }}") },
        { name: 'currency', value: 'COP' },
        { name: 'gl', value: 'co' },
        { name: 'hl', value: 'es' }
      ] },
      options: { timeout: 60000 }
    },
    credentials: { serpApi: newCredential('SerpAPI account') },
    executeOnce: true,
    position: [1320, 200]
  },
  output: [{ search_metadata: { status: 'Success' }, prices: [{ outbound_date: '2027-06-18', return_date: '2027-07-23', price: 6400000, low_price: true }] }]
});

const normalizarCalendario = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Normalizar calendario',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst plan = $('Planificar búsqueda').first().json;\nconst r = $input.first().json || {};\nlet trm = null;\ntry { trm = Number($('Obtener TRM').first().json.valor) || null; } catch (e) { trm = null; }\nconst list = Array.isArray(r.prices) ? r.prices : (Array.isArray(r.calendar) ? r.calendar : []);\nconst now = new Date().toISOString();\nconst rows = [];\nfor (const p of list) {\n  const price = Number(p.price);\n  const out = p.outbound_date || p.departure_date || p.departure;\n  const ret = p.return_date || p.return;\n  if (!price || !out) continue;\n  if (out < cfg.outboundFrom || out > cfg.outboundTo) continue;\n  if (ret && ret > cfg.latestReturn) continue;\n  rows.push({\n    observed_at: now,\n    run_id: plan.run_id,\n    source: 'gf_calendar',\n    outbound_date: out,\n    return_date: ret || null,\n    trip_days: plan.trip_days,\n    price_cop: price,\n    price_usd: trm ? Math.round(price / trm) : null,\n    trm: trm,\n    airlines: null,\n    stops: null,\n    duration_min: null,\n    layovers: null,\n    price_level: p.low_price ? 'low_in_range' : null,\n    typical_low: null,\n    typical_high: null\n  });\n}\nreturn rows.map(json => ({ json }));"
    },
    position: [1540, 200]
  },
  output: [{ observed_at: '2026-11-30T17:00:00.000Z', run_id: '1', source: 'gf_calendar', outbound_date: '2027-06-18', return_date: '2027-07-23', trip_days: 35, price_cop: 6400000, price_usd: 1924, trm: 3326.96, airlines: null, stops: null, duration_min: null, layovers: null, price_level: 'low_in_range', typical_low: null, typical_high: null }]
});

const guardarCalendario = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Guardar calendario',
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: { __rl: true, mode: 'id', value: 'JYwIKKO3q8QygShJ', cachedResultName: 'flights_observations' },
      columns: { mappingMode: 'autoMapInputData', value: null },
      options: { optimizeBulk: true }
    },
    position: [1760, 200]
  },
  output: [{ id: 1 }]
});

const elegirCandidato = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Elegir candidato',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst rows = $('Normalizar calendario').all().map(i => i.json).filter(r => r.price_cop > 0);\nif (!rows.length) return [];\nrows.sort((a, b) => a.price_cop - b.price_cop);\nconst best = rows[0];\nif (best.price_cop >= cfg.verifyBelow) return [];\nreturn [{ json: best }];"
    },
    position: [1980, 200]
  },
  output: [{ observed_at: '2026-11-30T17:00:00.000Z', run_id: '1', source: 'gf_calendar', outbound_date: '2027-06-18', return_date: '2027-07-23', trip_days: 35, price_cop: 6400000, price_usd: 1924, trm: 3326.96 }]
});

const verificar = node({
  type: 'n8n-nodes-base.httpRequest',
  version: 4.4,
  config: {
    name: 'Verificar sin EE.UU.',
    parameters: {
      method: 'GET',
      url: 'https://serpapi.com/search.json',
      authentication: 'predefinedCredentialType',
      nodeCredentialType: 'serpApi',
      sendQuery: true,
      specifyQuery: 'keypair',
      queryParameters: { parameters: [
        { name: 'engine', value: 'google_flights' },
        { name: 'departure_id', value: expr("{{ $('Config').first().json.origin }}") },
        { name: 'arrival_id', value: expr("{{ $('Config').first().json.destination }}") },
        { name: 'type', value: '1' },
        { name: 'outbound_date', value: expr('{{ $json.outbound_date }}') },
        { name: 'return_date', value: expr('{{ $json.return_date }}') },
        { name: 'exclude_airlines', value: expr("{{ $('Config').first().json.excludeAirlines }}") },
        { name: 'exclude_conns', value: expr("{{ $('Config').first().json.blockedConnections.join(',') }}") },
        { name: 'currency', value: 'COP' },
        { name: 'gl', value: 'co' },
        { name: 'hl', value: 'es' }
      ] },
      options: { timeout: 60000 }
    },
    credentials: { serpApi: newCredential('SerpAPI account') },
    position: [2200, 200]
  },
  output: [{ search_metadata: { google_flights_url: 'https://www.google.com/travel/flights' }, best_flights: [{ price: 5300000, total_duration: 2100, flights: [{ airline: 'LATAM', departure_airport: { id: 'BOG' }, arrival_airport: { id: 'SCL' } }], layovers: [{ id: 'SCL', duration: 120 }] }], other_flights: [], price_insights: { lowest_price: 5300000, price_level: 'low', typical_price_range: [6000000, 7400000] } }]
});

const leerHistorico = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Leer histórico verificado',
    parameters: {
      resource: 'row',
      operation: 'get',
      dataTableId: { __rl: true, mode: 'id', value: 'JYwIKKO3q8QygShJ', cachedResultName: 'flights_observations' },
      matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'source', condition: 'eq', keyValue: 'gf_verified' }] },
      returnAll: true
    },
    executeOnce: true,
    alwaysOutputData: true,
    position: [2420, 200]
  },
  output: [{ id: 1, source: 'gf_verified', price_cop: 6100000 }]
});

const leerAlertas = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Leer alertas',
    parameters: {
      resource: 'row',
      operation: 'get',
      dataTableId: { __rl: true, mode: 'id', value: 'cZlM4Adm7FDhB0Fi', cachedResultName: 'flights_alerts' },
      returnAll: true
    },
    executeOnce: true,
    alwaysOutputData: true,
    position: [2640, 200]
  },
  output: [{ id: 1, alert_key: '2027-06-18|2027-07-23|5400000', outbound_date: '2027-06-18', return_date: '2027-07-23', price_cop: 5400000 }]
});

const evaluarOferta = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Evaluar oferta',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst cand = $('Elegir candidato').first().json;\nconst r = $('Verificar sin EE.UU.').first().json || {};\nconst blocked = new Set(cfg.blockedConnections);\nconst all = [...(r.best_flights || []), ...(r.other_flights || [])].filter(o => Number(o.price) > 0);\nconst clean = all.filter(o => {\n  const lay = (o.layovers || []).some(l => blocked.has(l.id));\n  const seg = (o.flights || []).some(f => blocked.has(f.arrival_airport?.id) || blocked.has(f.departure_airport?.id));\n  return !lay && !seg;\n});\nclean.sort((a, b) => Number(a.price) - Number(b.price));\nconst best = clean[0];\nconst pi = r.price_insights || {};\nconst range = Array.isArray(pi.typical_price_range) ? pi.typical_price_range : [];\nconst trm = cand.trm || null;\nconst price = best ? Number(best.price) : null;\nconst airlines = best ? [...new Set((best.flights || []).map(f => f.airline).filter(Boolean))].join(', ') : null;\nreturn [{ json: {\n  observed_at: new Date().toISOString(),\n  run_id: cand.run_id,\n  source: best ? 'gf_verified' : 'gf_verified_none',\n  outbound_date: cand.outbound_date,\n  return_date: cand.return_date,\n  trip_days: cand.trip_days,\n  price_cop: price,\n  price_usd: price && trm ? Math.round(price / trm) : null,\n  trm: trm,\n  airlines: airlines,\n  stops: best ? Math.max((best.flights || []).length - 1, 0) : null,\n  duration_min: best ? Number(best.total_duration) || null : null,\n  layovers: best ? (best.layovers || []).map(l => l.id).join(', ') : null,\n  price_level: pi.price_level || null,\n  typical_low: range[0] ?? null,\n  typical_high: range[1] ?? null\n} }];"
    },
    position: [2860, 200]
  },
  output: [{ observed_at: '2026-11-30T17:00:00.000Z', run_id: '1', source: 'gf_verified', outbound_date: '2027-06-18', return_date: '2027-07-23', trip_days: 35, price_cop: 5300000, price_usd: 1593, trm: 3326.96, airlines: 'LATAM', stops: 2, duration_min: 2100, layovers: 'SCL, SYD', price_level: 'low', typical_low: 6000000, typical_high: 7400000 }]
});

const guardarVerificada = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Guardar verificada',
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: { __rl: true, mode: 'id', value: 'JYwIKKO3q8QygShJ', cachedResultName: 'flights_observations' },
      columns: { mappingMode: 'autoMapInputData', value: null }
    },
    position: [3080, 200]
  },
  output: [{ id: 2 }]
});

const prepararAlerta = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Preparar alerta',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst obs = $('Evaluar oferta').first().json;\nconst price = Number(obs.price_cop);\nif (!price) return [];\nconst hist = $('Leer histórico verificado').all().map(i => i.json).filter(h => h.source === 'gf_verified' && Number(h.price_cop) > 0);\nconst prevMin = hist.length ? Math.min(...hist.map(h => Number(h.price_cop))) : null;\nlet level = null;\nif (price < cfg.fireBelow) level = 'fire';\nelse if (price < cfg.watchBelow) level = 'watch';\nelse if (prevMin && hist.length >= cfg.minHistoryForRecord && price < prevMin * 0.98) level = 'record';\nif (!level) return [];\nconst same = $('Leer alertas').all().map(i => i.json).filter(a => a.outbound_date === obs.outbound_date && a.return_date === obs.return_date && Number(a.price_cop) > 0);\nif (same.length) {\n  const lastPrice = Math.min(...same.map(a => Number(a.price_cop)));\n  if (price > lastPrice * (1 - cfg.realertDropPct)) return [];\n}\nconst fmt = n => '$' + Math.round(n).toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');\nconst d = s => DateTime.fromISO(s).setLocale('es').toFormat('ccc d LLL yyyy');\nconst head = { fire: '🔥🔥 OFERTA BOG → BNE 🔥🔥', watch: '👀 Precio bajo BOG → BNE', record: '📉 Nuevo mínimo BOG → BNE' }[level];\nconst hrs = obs.duration_min ? Math.round(obs.duration_min / 60) + 'h ida' : '';\nconst typical = obs.typical_low && obs.typical_high ? '\\n📊 Google lo marca como \"' + (obs.price_level || '?') + '\" · típico ' + fmt(obs.typical_low) + ' – ' + fmt(obs.typical_high) : '';\nconst url = $('Verificar sin EE.UU.').first().json?.search_metadata?.google_flights_url || '';\nconst usd = obs.price_usd ? ' (~US$' + obs.price_usd + ')' : '';\nconst message = head + '\\n\\n' +\n  '💰 ' + fmt(price) + ' COP ida y vuelta' + usd + '\\n' +\n  '📅 Sale ' + d(obs.outbound_date) + ' · regresa ' + d(obs.return_date) + ' (' + obs.trip_days + ' días)\\n' +\n  '✈️ ' + (obs.airlines || '?') + ' · escalas: ' + (obs.layovers || 'n/d') + (hrs ? ' · ' + hrs : '') +\n  typical + '\\n\\n' +\n  '🔗 ' + url + '\\n\\n' +\n  'Revisa también las escalas del regreso antes de pagar.\\n' +\n  'Responde cualquier cosa para que deje de insistir.';\nconst now = new Date().toISOString();\nreturn [{ json: {\n  alert_key: obs.outbound_date + '|' + obs.return_date + '|' + price,\n  created_at: now,\n  status: 'pending',\n  level: level,\n  price_cop: price,\n  outbound_date: obs.outbound_date,\n  return_date: obs.return_date,\n  message: message,\n  attempts: 1,\n  last_sent_at: now,\n  acked_at: null\n} }];"
    },
    position: [3300, 200]
  },
  output: [{ alert_key: '2027-06-18|2027-07-23|5300000', created_at: '2026-11-30T17:00:00.000Z', status: 'pending', level: 'fire', price_cop: 5300000, outbound_date: '2027-06-18', return_date: '2027-07-23', message: 'texto', attempts: 1, last_sent_at: '2026-11-30T17:00:00.000Z', acked_at: null }]
});

const guardarAlerta = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Guardar alerta',
    parameters: {
      resource: 'row',
      operation: 'insert',
      dataTableId: { __rl: true, mode: 'id', value: 'cZlM4Adm7FDhB0Fi', cachedResultName: 'flights_alerts' },
      columns: { mappingMode: 'autoMapInputData', value: null }
    },
    position: [3520, 200]
  },
  output: [{ id: 1 }]
});

const enviarWhatsapp = node({
  type: 'n8n-nodes-evolution-api.evolutionApi',
  version: 1,
  config: {
    name: 'Enviar alerta WhatsApp',
    parameters: {
      resource: 'messages-api',
      operation: 'send-text',
      instanceName: expr("{{ $('Config').first().json.evolutionInstance }}"),
      remoteJid: expr("{{ $('Config').first().json.alertNumber }}"),
      messageText: expr("{{ $('Preparar alerta').first().json.message }}")
    },
    credentials: { evolutionApi: newCredential('Evolution Account') },
    position: [3740, 200]
  },
  output: [{ key: { id: 'ABC' }, status: 'PENDING' }]
});

const notaGeneral = sticky('## Escáner BOG → BNE\nCada 3h: revisa cupo SerpApi (gratis) → 1 consulta al calendario de Google Flights (rota 31/35/38 días) → guarda todo → si el mínimo baja de 6,5M verifica fechas excluyendo conexiones en EE.UU./Canadá → evalúa reglas → crea alerta pendiente y envía el primer WhatsApp. El workflow "Alertas insistentes" se encarga de repetir hasta que respondas.\nParámetros en el nodo **Config**. Docs: github.com/sanchezdiego43/flights_monitoring', [configNode, revisarCupo, planificar], { color: 4 });

export default workflow('flights-scanner', 'Flights · Escáner BOG-BNE')
  .add(cadaTresHoras)
  .to(configNode)
  .add(ejecucionManual)
  .to(configNode)
  .add(configNode)
  .to(revisarCupo)
  .to(planificar)
  .to(hayCupo.onTrue(obtenerTrm.to(calendario.to(normalizarCalendario.to(guardarCalendario.to(elegirCandidato.to(verificar.to(leerHistorico.to(leerAlertas.to(evaluarOferta.to(guardarVerificada.to(prepararAlerta.to(guardarAlerta.to(enviarWhatsapp))))))))))))))
  .add(notaGeneral);
