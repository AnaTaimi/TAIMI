
// ── Lê o que a Ana fez, decide se alerta a consultora e monta o registro do dashboard ──
// IMPORTANTE (v1.0.3): lemos direto do no 'Ana'. O no da Evolution NAO repassa a entrada —
// ele devolve a resposta da propria API, entao $input.first() aqui perderia output e tools.
const saida    = $('Ana').item.json;
const output   = saida.output || '';
const captura  = $('Monta Mensagem').item.json;
const tel      = captura.remoteJid_clean;
const msgLead  = captura.mensagem_completa || '';

const steps = saida.intermediateSteps || saida.steps || [];

function parseSafe(obs) {
  if (!obs) return {};
  if (typeof obs === 'object') return obs;
  try { return JSON.parse(String(obs).replace(/```json|```/gi, '').trim()); }
  catch (e) { return {}; }
}

let dadosQualificacao = null;
let dadosRegistro     = null;
let chamouQualificar  = false;
let chamouRegistrar   = false;

for (const step of steps) {
  const tool = step?.action?.tool || step?.tool || '';
  const raw  = step?.observation ?? step?.result ?? step?.output ?? '{}';

  if (tool === 'qualificar_lead') {
    chamouQualificar  = true;
    dadosQualificacao = parseSafe(raw);
  }
  if (tool === 'registrar_atendimento') {
    chamouRegistrar = true;
    dadosRegistro   = parseSafe(raw);
  }
}

// ── Rede de segurança: detecta encaminhamento pelo texto da resposta ──
const regexHandoff = /consultora?\s+(vai|já|ir[áa])|passei\s+(pra|para)\s+(a\s+)?(nossa\s+)?consultora|acionei\s+(a\s+)?consultora|nossa\s+equipe\s+vai|vai\s+te\s+chamar|entrar[áa]?\s+em\s+contato|encaminhei|especialista\s+vai/i;
const textoIndicaHandoff = regexHandoff.test(output);

// ── Rede de segurança (GATILHO ESTREITO): só dispara em pedido inequívoco de preço,
// pagamento, fechamento ou atendimento humano. Perguntas de abertura como
// 'tem pacote pra Maceió?' NÃO acionam a consultora — quem decide é a tool. ──
const regexPedidoQuente = /(quanto\s+(custa|fica|sai|é|ficaria|seria|vai\s+ficar))|(valor(es)?)|(pre[çc]o)|(or[çc]amento)|\b(caro|barato)\b|(parcel)|\b(boleto|pix)\b|((quero|queria|posso|pode|vou|vamos)\s+(fechar|comprar|reservar|pagar))|(me\s+(manda|envia|passa)\b[^.!?]{0,25}(proposta|or[çc]amento|valor))|(falar\s+com\s+(?:\w+\s+)?(alguém|alguem|atendente|humano|consultor|consultora|vendedor|pessoa))/i;
const leadPediuQuente = regexPedidoQuente.test(msgLead);

const deveAlertar = chamouQualificar || textoIndicaHandoff || leadPediuQuente;

// ── Horário comercial (Piauí / America-Fortaleza) ──
const _agora = new Date();
const _local = new Date(_agora.toLocaleString('en-US', { timeZone: 'America/Fortaleza' }));
const _h     = _local.getHours() + _local.getMinutes() / 60;
const dentroHorario = _local.getDay() >= 1 && _local.getDay() <= 6 && _h >= 8 && _h < 19;

const TIPOS = { 1: 'CURIOSO', 2: 'INTERESSADO', 3: 'VIAJANTE' };

let tipo = dadosQualificacao?.tipo || dadosRegistro?.tipo || null;
if (!tipo) tipo = leadPediuQuente ? 2 : 1;
tipo = parseInt(tipo);

const nome = dadosQualificacao?.nome || dadosRegistro?.nome || captura.pushName || 'não informou';
const tid  = dadosQualificacao?.ticket_id || dadosRegistro?.ticket_id ||
             ('TAIMI-' + _agora.getTime().toString().slice(-8));

// ── Dados da viagem usados no alerta e no dashboard ──
const _destino     = dadosQualificacao?.destino || dadosRegistro?.destino || '';
const _periodo     = dadosQualificacao?.periodo_viagem || dadosRegistro?.periodo_viagem || '';
const _pessoas     = dadosQualificacao?.quantidade_pessoas || dadosRegistro?.quantidade_pessoas || '';
const _necessidade = dadosQualificacao?.necessidades_especificas || dadosRegistro?.necessidades_especificas || '';
const _pedido      = dadosQualificacao?.pedido_do_lead || '';

// ── Mensagem de alerta para a consultora (sempre completa) ──
const PAINEL = 'https://brand-guide-builder-00.lovable.app';
let mensagemConsultor = null;
if (deveAlertar) {
  const icone = tipo === 3 ? '🔥' : tipo === 2 ? '🌤' : '❄️';
  const prazo = tipo === 3 ? '⏱ Responder em até *15 minutos*'
              : tipo === 2 ? '⏱ Responder em até *2 horas*'
              : '⏱ Sem prazo definido';
  const extra = dadosQualificacao?.mensagem ? `\n📝 *NOTA DA ANA*\n${String(dadosQualificacao.mensagem).substring(0, 400)}\n` : '';

  mensagemConsultor =
    `${icone} *NOVO LEAD QUALIFICADO — TAIMI VIAGENS*\n` +
    `━━━━━━━━━━━━━━━━━━━━\n` +
    `*Tipo ${tipo} — ${TIPOS[tipo]}*\n` +
    `${prazo}\n` +
    `📋 Ticket: ${tid}\n` +
    `📅 ${_agora.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })} · ${dentroHorario ? '🟢 dentro do horário' : '🔴 fora do horário'}\n\n` +
    `👤 *Nome:* ${nome}\n` +
    `📱 *WhatsApp:* ${tel}\n` +
    `📍 *Destino:* ${_destino || 'não informado'}\n` +
    `🗓 *Período:* ${_periodo || 'não informado'}\n` +
    `👨‍👩‍👧 *Pessoas:* ${_pessoas || 'não informado'}\n` +
    (_necessidade ? `💛 *Atenção especial:* ${_necessidade}\n` : '') +
    (_pedido ? `\n🎯 *O que pediu*\n${String(_pedido).substring(0, 300)}\n` : '') +
    `\n💬 *ÚLTIMA MENSAGEM DO LEAD*\n${msgLead.substring(0, 400)}\n` +
    `\n🤖 *RESPOSTA DA ANA*\n${output.substring(0, 400)}\n` +
    extra +
    `\n🔗 *Abrir o card no painel*\n${PAINEL}/l/${tel}\n` +
    `\n_Ana v1.0.6 — TAIMI Viagens_`;
}

// ── Registro que alimenta o dashboard ──
const registro = {
  ticket_id: tid,
  created_at: _agora.toISOString(),
  hora_local: _agora.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }),
  canal: 'WhatsApp',
  agente: 'Ana',
  versao_agente: '1.0.6',
  instance: captura.instance,

  nome: nome,
  telefone: tel,
  push_name: captura.pushName || '',

  tipo: tipo,
  tipo_nome: TIPOS[tipo] || 'CURIOSO',

  destino: _destino,
  origem: dadosQualificacao?.origem || dadosRegistro?.origem || '',
  periodo_viagem: _periodo,
  flexibilidade_data: dadosQualificacao?.flexibilidade_data || '',
  quantidade_pessoas: _pessoas,
  criancas: dadosQualificacao?.criancas || dadosRegistro?.criancas || '',
  necessidades_especificas: _necessidade,
  servico: dadosQualificacao?.servico || dadosRegistro?.servico || 'nao_definido',
  quer_sugestoes: dadosQualificacao?.quer_sugestoes || dadosRegistro?.quer_sugestoes || '',
  como_conheceu: dadosQualificacao?.como_conheceu || dadosRegistro?.como_conheceu || '',
  pediu_preco: dadosQualificacao?.pediu_preco ?? dadosRegistro?.pediu_preco ?? leadPediuQuente,

  pedido_do_lead: _pedido,
  onde_parou: dadosQualificacao?.onde_parou || '',
  motivo_alerta: dadosQualificacao?.motivo_alerta || (deveAlertar && !chamouQualificar ? 'DETECCAO_AUTOMATICA' : ''),

  resumo_conversa: (dadosQualificacao?.resumo_conversa || dadosRegistro?.resumo_conversa || output).substring(0, 1200),
  ultima_mensagem_lead: msgLead.substring(0, 600),
  ultima_resposta_ana: output.substring(0, 600),
  mensagens_agrupadas: captura.qtd_mensagens_agrupadas || 1,

  resultado: deveAlertar
    ? 'QUALIFICADO_ENCAMINHADO'
    : (dadosRegistro?.resultado || 'EM_QUALIFICACAO'),
  status_operacao: deveAlertar ? 'AGUARDANDO_CONSULTOR' : 'EM_ATENDIMENTO_ANA',
  sla_minutos: tipo === 3 ? 15 : tipo === 2 ? 120 : null,
  alertou_consultor: deveAlertar,
  dentro_horario_comercial: dentroHorario
};

const salvarAgora = deveAlertar || chamouRegistrar;

console.log('[VERIFICA ANA] tipo=' + tipo + ' alertar=' + deveAlertar +
            ' chamouQualificar=' + chamouQualificar +
            ' chamouRegistrar=' + chamouRegistrar +
            ' salvar=' + salvarAgora);

return [{ json: {
  deve_alertar: deveAlertar,
  salvar_agora: salvarAgora,
  mensagem_consultor: mensagemConsultor || '',
  instance: captura.instance,
  tipo: tipo,
  registro_para_salvar: registro,
  _debug: {
    chamou_qualificar: chamouQualificar,
    chamou_registrar: chamouRegistrar,
    texto_indica_handoff: textoIndicaHandoff,
    lead_pediu_quente: leadPediuQuente,
    steps: steps.length
  }
}}];
