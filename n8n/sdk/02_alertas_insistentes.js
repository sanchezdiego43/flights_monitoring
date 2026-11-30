import { workflow, node, trigger, sticky, newCredential, ifElse, expr } from '@n8n/workflow-sdk';

const cadaDosMinutos = trigger({
  type: 'n8n-nodes-base.scheduleTrigger',
  version: 1.3,
  config: {
    name: 'Cada 2 minutos',
    parameters: { rule: { interval: [{ field: 'minutes', minutesInterval: 2 }] } },
    position: [0, 300]
  },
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
      jsCode: "return [{ json: {\n  evolutionInstance: 'test1_whatsapp',\n  alertNumber: '573229000775',\n  replyLidJid: '231232650666227@lid',\n  maxAttempts: 30,\n  resendEveryMs: 120000\n} }];"
    },
    position: [220, 300]
  },
  output: [{ evolutionInstance: 'inst', alertNumber: '573000000000', maxAttempts: 30, resendEveryMs: 120000 }]
});

const leerPendientes = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Leer alertas pendientes',
    parameters: {
      resource: 'row',
      operation: 'get',
      dataTableId: { __rl: true, mode: 'id', value: 'cZlM4Adm7FDhB0Fi', cachedResultName: 'flights_alerts' },
      matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'status', condition: 'eq', keyValue: 'pending' }] },
      returnAll: true
    },
    alwaysOutputData: true,
    position: [440, 300]
  },
  output: [{ id: 1, alert_key: '2027-06-18|2027-07-23|5350000', created_at: '2026-11-30T17:00:00.000Z', status: 'pending', level: 'fire', price_cop: 5350000, outbound_date: '2027-06-18', return_date: '2027-07-23', message: 'texto', attempts: 1, last_sent_at: '2026-11-30T17:00:00.000Z', acked_at: null }]
});

const hayPendientes = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: '¿Hay pendientes?',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const rows = $input.all().map(i => i.json).filter(r => r && r.alert_key && r.status === 'pending');\nreturn rows.map(json => ({ json }));"
    },
    position: [660, 300]
  },
  output: [{ id: 1, alert_key: '2027-06-18|2027-07-23|5350000', created_at: '2026-11-30T17:00:00.000Z', status: 'pending', message: 'texto', attempts: 1, last_sent_at: '2026-11-30T17:00:00.000Z' }]
});

const buscarRespuestas = node({
  type: 'n8n-nodes-evolution-api.evolutionApi',
  version: 1,
  config: {
    name: 'Buscar respuestas WhatsApp',
    parameters: {
      resource: 'chat-api',
      operation: 'find-messages',
      instanceName: expr("{{ $('Config').first().json.evolutionInstance }}"),
      remoteJid: expr("{{ $('Config').first().json.alertNumber }}"),
      page: 1,
      offset: 25
    },
    credentials: { evolutionApi: newCredential('Evolution Account') },
    executeOnce: true,
    position: [880, 300]
  },
  output: [{ success: true, data: { messages: { total: 1, pages: 1, currentPage: 1, records: [{ key: { fromMe: false, remoteJid: '573000000000@s.whatsapp.net' }, messageTimestamp: 1796060000 }] } } }]
});

const buscarRespuestasLid = node({
  type: 'n8n-nodes-evolution-api.evolutionApi',
  version: 1,
  config: {
    name: 'Buscar respuestas WhatsApp (LID)',
    parameters: {
      resource: 'chat-api',
      operation: 'find-messages',
      instanceName: expr("{{ $('Config').first().json.evolutionInstance }}"),
      remoteJid: expr("{{ $('Config').first().json.replyLidJid }}"),
      page: 1,
      offset: 25
    },
    credentials: { evolutionApi: newCredential('Evolution Account') },
    executeOnce: true,
    onError: 'continueRegularOutput',
    position: [990, 300]
  },
  output: [{ success: true, data: { messages: { records: [{ key: { fromMe: false, remoteJid: '231232650666227@lid' }, messageTimestamp: 1796060000 }] } } }]
});

const decidir = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Decidir acción',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nconst pend = $('¿Hay pendientes?').all().map(i => i.json);\nconst extract = (resp) => {\n  const data = (resp || {}).data ?? resp;\n  if (Array.isArray(data)) return data;\n  if (Array.isArray(data?.messages?.records)) return data.messages.records;\n  if (Array.isArray(data?.records)) return data.records;\n  if (Array.isArray(data?.messages)) return data.messages;\n  return [];\n};\nlet recs = extract($('Buscar respuestas WhatsApp').first().json);\ntry { recs = recs.concat(extract($('Buscar respuestas WhatsApp (LID)').first().json)); } catch (e) {}\nconst inbound = recs\n  .filter(m => m && m.key && m.key.fromMe === false)\n  .map(m => Number(m.messageTimestamp) * 1000)\n  .filter(t => t > 0);\nconst lastInbound = inbound.length ? Math.max(...inbound) : 0;\nconst now = Date.now();\nconst out = [];\nfor (const a of pend) {\n  const created = new Date(a.created_at).getTime();\n  const last = a.last_sent_at ? new Date(a.last_sent_at).getTime() : 0;\n  const attempts = Number(a.attempts) || 0;\n  const base = { alert_key: a.alert_key, message: a.message };\n  if (lastInbound > created) {\n    out.push({ ...base, status: 'acked', attempts, last_sent_at: a.last_sent_at, acked_at: new Date(lastInbound).toISOString() });\n  } else if (attempts >= cfg.maxAttempts) {\n    out.push({ ...base, status: 'expired', attempts, last_sent_at: a.last_sent_at, acked_at: null });\n  } else if (now - last >= cfg.resendEveryMs - 20000) {\n    out.push({ ...base, status: 'pending', attempts: attempts + 1, last_sent_at: new Date(now).toISOString(), acked_at: null });\n  }\n}\nreturn out.map(json => ({ json }));"
    },
    position: [1210, 300]
  },
  output: [{ alert_key: '2027-06-18|2027-07-23|5350000', message: 'texto', status: 'pending', attempts: 2, last_sent_at: '2026-11-30T17:02:00.000Z', acked_at: null }]
});

const actualizarAlerta = node({
  type: 'n8n-nodes-base.dataTable',
  version: 1.1,
  config: {
    name: 'Actualizar alerta',
    parameters: {
      resource: 'row',
      operation: 'update',
      dataTableId: { __rl: true, mode: 'id', value: 'cZlM4Adm7FDhB0Fi', cachedResultName: 'flights_alerts' },
      matchType: 'allConditions',
      filters: { conditions: [{ keyName: 'alert_key', condition: 'eq', keyValue: expr('{{ $json.alert_key }}') }] },
      columns: { mappingMode: 'autoMapInputData', value: null }
    },
    position: [1430, 300]
  },
  output: [{ id: 1, alert_key: '2027-06-18|2027-07-23|5350000', status: 'pending' }]
});

const reunir = node({
  type: 'n8n-nodes-base.code',
  version: 2,
  config: {
    name: 'Reunir decisiones',
    parameters: {
      mode: 'runOnceForAllItems',
      language: 'javaScript',
      jsCode: "const cfg = $('Config').first().json;\nreturn $('Decidir acción').all().map(i => {\n  const a = i.json;\n  let text = null;\n  if (a.status === 'pending') text = '🔔 Recordatorio ' + a.attempts + '/' + cfg.maxAttempts + '\\n\\n' + a.message;\n  if (a.status === 'acked') text = '✅ Recibido, dejo de insistir con esta oferta. Cómprala desde el link si te sirve.';\n  if (a.status === 'expired') text = '⏸️ Dejé de insistir después de ' + a.attempts + ' intentos. La oferta sigue guardada en el histórico.';\n  return { json: { ...a, text } };\n}).filter(i => i.json.text);"
    },
    executeOnce: true,
    position: [1650, 300]
  },
  output: [{ alert_key: '2027-06-18|2027-07-23|5350000', status: 'pending', attempts: 2, text: '🔔 Recordatorio 2/30' }]
});

const enviar = node({
  type: 'n8n-nodes-evolution-api.evolutionApi',
  version: 1,
  config: {
    name: 'Enviar WhatsApp',
    parameters: {
      resource: 'messages-api',
      operation: 'send-text',
      instanceName: expr("{{ $('Config').first().json.evolutionInstance }}"),
      remoteJid: expr("{{ $('Config').first().json.alertNumber }}"),
      messageText: expr('{{ $json.text }}')
    },
    credentials: { evolutionApi: newCredential('Evolution Account') },
    position: [1870, 300]
  },
  output: [{ key: { id: 'ABC' }, status: 'PENDING' }]
});

const nota = sticky('## Alertas insistentes\nCada 2 min lee alertas con status=pending. Si respondiste cualquier cosa por WhatsApp después de crearse la alerta → acked y confirma. Si no → reenvía (máx. 30 intentos ≈ 1 h) y luego expired.\nLa respuesta se detecta con chat/findMessages en el número y en su ID @lid (WhatsApp guarda las respuestas bajo @lid). No toca los webhooks de Evolution.', [leerPendientes, hayPendientes, buscarRespuestas], { color: 5 });

export default workflow('flights-nagger', 'Flights · Alertas insistentes')
  .add(cadaDosMinutos)
  .to(configNode)
  .to(leerPendientes)
  .to(hayPendientes)
  .to(buscarRespuestas)
  .to(buscarRespuestasLid)
  .to(decidir)
  .to(actualizarAlerta)
  .to(reunir)
  .to(enviar)
  .add(nota);
