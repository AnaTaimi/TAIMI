import { workflow, node, trigger, sticky, ifElse, languageModel, memory, tool } from '@n8n/workflow-sdk';

const webhookEvolution = trigger({
  type: "n8n-nodes-base.webhook",
  version: 2.1,
  config: {
    "name": "Webhook Evolution",
    "parameters": {
      "httpMethod": "POST",
      "path": "ana_taimi_sdr",
      "options": {}
    },
    "position": [
      0,
      0
    ]
  }
});

const capturaFiltra = node({
  type: "n8n-nodes-base.code",
  version: 2,
  config: {
    "name": "Captura e Filtra",
    "parameters": {
      "jsCode": "\n// ── ANA / TAIMI VIAGENS — Captura e Filtra ──\nconst raw  = $input.first().json;\nconst body = raw.body || raw;\n\n// Ignora mensagens enviadas pela própria agência\nif (body.data?.key?.fromMe === true) { return []; }\n\nconst remoteJid = body.data?.key?.remoteJidAlt || body.data?.key?.remoteJid || '';\nconst sender    = body.sender || '';\n\nif (remoteJid && sender && remoteJid === sender) { return []; }  // eco da própria instância\nif (remoteJid.includes('@g.us'))  { return []; }                 // grupo\nif (/:\\d+@/.test(remoteJid))      { return []; }                 // device secundário\nif (!remoteJid)                   { return []; }\n\nconst msgType = (body.data?.messageType || '').toLowerCase();\nconst msgData = body.data?.message || {};\n\nconst isAudio = msgType === 'audiomessage'    || !!msgData.audioMessage;\nconst isImg   = msgType === 'imagemessage'    || !!msgData.imageMessage;\nconst isDoc   = msgType === 'documentmessage' || !!msgData.documentMessage;\n\nconst conversation =\n  msgData.conversation ||\n  msgData.extendedTextMessage?.text ||\n  msgData.imageMessage?.caption ||\n  (isAudio ? '[ÁUDIO RECEBIDO]' : isImg ? '[IMAGEM RECEBIDA]' : isDoc ? '[DOCUMENTO RECEBIDO]' : '');\n\nif (!conversation) { return []; }\n\nconst instance         = body.instance || 'Ana_V1';\nconst remoteJid_clean  = remoteJid.split('@')[0].replace(/\\D/g, '');\nconst pushName         = body.data?.pushName || '';\nconst messageType      = isAudio ? 'audio' : isImg ? 'image' : isDoc ? 'document' : 'text';\n\nreturn [{ json: {\n  instance,\n  remoteJid,\n  remoteJid_clean,\n  conversation,\n  pushName,\n  messageType,\n  buffer_key: 'ana:buffer:' + remoteJid_clean,\n  timestamp: new Date().toISOString()\n}}];\n"
    },
    "position": [
      224,
      0
    ]
  }
});

const redisGuarda = node({
  type: "n8n-nodes-base.redis",
  version: 1,
  config: {
    "name": "Redis: Guarda Mensagem",
    "parameters": {
      "operation": "push",
      "list": "={{ $json.buffer_key }}",
      "messageData": "={{ $json.conversation }}",
      "tail": true
    },
    "position": [
      448,
      0
    ],
    "credentials": {
      "redis": {
        "id": "PwkPzeDEKMWME4sl",
        "name": "Redis account"
      }
    }
  }
});

const aguarda8s = node({
  type: "n8n-nodes-base.wait",
  version: 1.1,
  config: {
    "name": "Aguarda 8s",
    "parameters": {
      "amount": 8
    },
    "position": [
      672,
      0
    ]
  }
});

const redisLe = node({
  type: "n8n-nodes-base.redis",
  version: 1,
  config: {
    "name": "Redis: Le Buffer",
    "parameters": {
      "operation": "get",
      "propertyName": "buffer",
      "key": "={{ $('Captura e Filtra').item.json.buffer_key }}",
      "keyType": "list",
      "options": {}
    },
    "position": [
      880,
      0
    ],
    "credentials": {
      "redis": {
        "id": "PwkPzeDEKMWME4sl",
        "name": "Redis account"
      }
    }
  }
});

const leadParou = ifElse({
  type: "n8n-nodes-base.if",
  version: 2.2,
  config: {
    "name": "Lead Parou de Digitar?",
    "parameters": {
      "conditions": {
        "options": {
          "caseSensitive": true,
          "leftValue": "",
          "typeValidation": "loose",
          "version": 2
        },
        "conditions": [
          {
            "id": "ultima-msg",
            "leftValue": "={{ Array.isArray($json.buffer) ? $json.buffer[$json.buffer.length - 1] : $json.buffer }}",
            "operator": {
              "type": "string",
              "operation": "equals"
            },
            "rightValue": "={{ $('Captura e Filtra').item.json.conversation }}"
          }
        ],
        "combinator": "and"
      },
      "looseTypeValidation": true,
      "options": {}
    },
    "position": [
      1104,
      0
    ]
  }
});

const redisLimpa = node({
  type: "n8n-nodes-base.redis",
  version: 1,
  config: {
    "name": "Redis: Limpa Buffer",
    "parameters": {
      "operation": "delete",
      "key": "={{ $('Captura e Filtra').item.json.buffer_key }}"
    },
    "position": [
      1328,
      -96
    ],
    "credentials": {
      "redis": {
        "id": "PwkPzeDEKMWME4sl",
        "name": "Redis account"
      }
    }
  }
});

const montaMensagem = node({
  type: "n8n-nodes-base.code",
  version: 2,
  config: {
    "name": "Monta Mensagem",
    "parameters": {
      "jsCode": "\n// ── Junta as mensagens que o lead mandou em sequência em um único texto ──\nconst captura = $('Captura e Filtra').item.json;\n\nlet lista = [];\ntry {\n  const b = $('Redis: Le Buffer').item.json.buffer;\n  if (Array.isArray(b))      lista = b;\n  else if (typeof b === 'string' && b.trim()) lista = [b];\n} catch (e) { lista = []; }\n\nif (!lista.length) lista = [captura.conversation];\n\nconst mensagem_completa = lista\n  .map(m => (typeof m === 'string' ? m : JSON.stringify(m)))\n  .join('\\n')\n  .trim();\n\nreturn [{ json: {\n  ...captura,\n  mensagem_completa,\n  qtd_mensagens_agrupadas: lista.length\n}}];\n"
    },
    "position": [
      1552,
      -96
    ]
  }
});

const modeloClaude = languageModel({
  type: "@n8n/n8n-nodes-langchain.lmChatAnthropic",
  version: 1.3,
  config: {
    "name": "Modelo Claude",
    "parameters": {
      "model": {
        "__rl": true,
        "value": "claude-haiku-4-5-20251001",
        "mode": "list",
        "cachedResultName": "Claude Haiku 4.5"
      },
      "options": {
        "maxTokensToSample": 900,
        "temperature": 0.4
      }
    },
    "position": [
      1664,
      240
    ],
    "credentials": {
      "anthropicApi": {
        "id": "E4FJdYwempd0jeOw",
        "name": "Anthropic account"
      }
    }
  }
});

const memoriaRedis = memory({
  type: "@n8n/n8n-nodes-langchain.memoryRedisChat",
  version: 1.3,
  config: {
    "name": "Memoria Redis",
    "parameters": {
      "sessionIdType": "customKey",
      "sessionKey": "={{ $('Captura e Filtra').item.json.remoteJid_clean }}",
      "contextWindowLength": 20
    },
    "position": [
      1824,
      240
    ],
    "credentials": {
      "redis": {
        "id": "PwkPzeDEKMWME4sl",
        "name": "Redis account"
      }
    }
  }
});

const toolQualificar = tool({
  type: "@n8n/n8n-nodes-langchain.toolCode",
  version: 1.1,
  config: {
    "name": "Tool: Qualificar Lead",
    "parameters": {
      "name": "qualificar_lead",
      "description": "Classifica o lead e ACIONA A CONSULTORA HUMANA da TAIMI por WhatsApp. Chame SEMPRE que: o lead for tipo 2 (INTERESSADO) ou tipo 3 (VIAJANTE); o lead pedir preço, valor, orçamento, proposta, pacote, parcelamento ou disponibilidade; pedir para falar com humano/atendente/consultora; pedir para reservar, fechar, comprar ou pagar; enviar documento ou dado pessoal; relatar problema com compra anterior, cancelamento, remarcação, check-in ou bagagem; ou informar necessidade de acessibilidade / criança neurodivergente. Envie um JSON com os campos: nome, telefone, tipo (1, 2 ou 3), destino, origem, periodo_viagem, flexibilidade_data, quantidade_pessoas, criancas, necessidades_especificas, servico (aereo | hospedagem | pacote | nao_definido), quer_sugestoes, como_conheceu, pediu_preco (true/false), pedido_do_lead, onde_parou, motivo_alerta, resumo_conversa. Use string vazia no que não souber. NUNCA invente dado.",
      "jsCode": "\n// ── TOOL qualificar_lead — monta o alerta da consultora ──\nlet e = {};\ntry {\n  e = JSON.parse(String(query).replace(/```json|```/gi, '').trim());\n} catch (err) {\n  e = { resumo_conversa: String(query), motivo_alerta: 'PARSE_FALHOU' };\n}\n\nconst agora   = new Date();\nconst horaBR  = agora.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' });\nconst local   = new Date(agora.toLocaleString('en-US', { timeZone: 'America/Fortaleza' }));\nconst h       = local.getHours() + local.getMinutes() / 60;\nconst dia     = local.getDay();\nconst dentroHorario = dia >= 1 && dia <= 6 && h >= 8 && h < 19;\n\nconst tipoNum = parseInt(e.tipo) || 1;\nconst TIPOS = {\n  1: { nome: 'CURIOSO',     icone: '❄️', sla: 'Sem SLA — entrar em contato quando houver espaço. Lead de nutrição.' },\n  2: { nome: 'INTERESSADO', icone: '🌤',  sla: 'Responder em até 2 horas.' },\n  3: { nome: 'VIAJANTE',    icone: '🔥', sla: 'URGENTE — responder em até 15 minutos. Lead esfria em horas.' }\n};\nconst T = TIPOS[tipoNum] || TIPOS[1];\n\nconst tid = 'TAIMI-' + agora.getTime().toString().slice(-8);\n\nconst nd = v => (v && String(v).trim()) ? String(v).trim() : '—';\n\nconst avisoHorario = dentroHorario\n  ? '🟢 *DENTRO do horário comercial*'\n  : '🔴 *FORA do horário comercial* (seg–sáb, 8h–19h)';\n\nconst prioridade = tipoNum === 3\n  ? '🚨 *PRIORIDADE MÁXIMA — ASSUMIR AGORA*'\n  : tipoNum === 2\n    ? '⚡ *PRIORIDADE ALTA*'\n    : '📥 *SEM URGÊNCIA — apenas registro*';\n\nconst mensagem =\n  `${T.icone} *NOVO LEAD — TAIMI VIAGENS*\\n` +\n  `━━━━━━━━━━━━━━━━━━━━\\n` +\n  `*Tipo ${tipoNum} — ${T.nome}*\\n` +\n  `${prioridade}\\n` +\n  `⏱ ${T.sla}\\n\\n` +\n  `📋 Ticket: ${tid}\\n` +\n  `📅 ${horaBR}\\n` +\n  `${avisoHorario}\\n\\n` +\n  `👤 *QUEM É*\\n` +\n  `• Nome: ${nd(e.nome)}\\n` +\n  `• WhatsApp: ${nd(e.telefone)}\\n` +\n  `• Como chegou: ${nd(e.como_conheceu)}\\n\\n` +\n  `✈️ *A VIAGEM*\\n` +\n  `• Destino: ${nd(e.destino)}\\n` +\n  `• Saindo de: ${nd(e.origem)}\\n` +\n  `• Quando: ${nd(e.periodo_viagem)}\\n` +\n  `• Flexibilidade de data: ${nd(e.flexibilidade_data)}\\n` +\n  `• Pessoas: ${nd(e.quantidade_pessoas)}\\n` +\n  `• Crianças: ${nd(e.criancas)}\\n` +\n  `• Precisa de: ${nd(e.servico)}\\n` +\n  `• Quer sugestão de destino: ${nd(e.quer_sugestoes)}\\n\\n` +\n  `💛 *ATENÇÃO ESPECIAL*\\n${nd(e.necessidades_especificas)}\\n\\n` +\n  `🎯 *O QUE O LEAD PEDIU*\\n${nd(e.pedido_do_lead)}\\n\\n` +\n  `📝 *RESUMO DA CONVERSA*\\n${String(e.resumo_conversa || '—').substring(0, 700)}\\n\\n` +\n  `🔄 *ONDE A ANA PAROU / O QUE FALTA*\\n${nd(e.onde_parou)}\\n\\n` +\n  `⚠️ *MOTIVO DO ENCAMINHAMENTO*\\n${nd(e.motivo_alerta)}\\n\\n` +\n  `💬 _A Ana já avisou o lead que você vai chamar. Ele não precisa repetir nada._\\n` +\n  '_Ana v1.0.3 · TAIMI Viagens_';\n\nconst payload = {\n  ticket_id: tid,\n  mensagem: mensagem,\n  tipo: tipoNum,\n  tipo_nome: T.nome,\n  sla: T.sla,\n  dentro_horario_comercial: dentroHorario,\n  nome: e.nome || '',\n  telefone: e.telefone || '',\n  destino: e.destino || '',\n  origem: e.origem || '',\n  periodo_viagem: e.periodo_viagem || '',\n  flexibilidade_data: e.flexibilidade_data || '',\n  quantidade_pessoas: e.quantidade_pessoas || '',\n  criancas: e.criancas || '',\n  necessidades_especificas: e.necessidades_especificas || '',\n  servico: e.servico || 'nao_definido',\n  quer_sugestoes: e.quer_sugestoes || '',\n  como_conheceu: e.como_conheceu || '',\n  pediu_preco: e.pediu_preco === true || e.pediu_preco === 'true',\n  pedido_do_lead: e.pedido_do_lead || '',\n  onde_parou: e.onde_parou || '',\n  motivo_alerta: e.motivo_alerta || '',\n  resumo_conversa: e.resumo_conversa || ''\n};\n\nconsole.log('[TOOL qualificar_lead] ticket=' + tid + ' tipo=' + tipoNum + ' nome=' + (e.nome || '?'));\nreturn JSON.stringify(payload);\n"
    },
    "position": [
      1984,
      240
    ]
  }
});

const toolRegistrar = tool({
  type: "@n8n/n8n-nodes-langchain.toolCode",
  version: 1.1,
  config: {
    "name": "Tool: Registrar Atendimento",
    "parameters": {
      "name": "registrar_atendimento",
      "description": "Registra o atendimento no banco do dashboard SEM acionar a consultora. Chame no fim de TODA conversa que não gerou alerta: curioso que se despediu, assunto fora do escopo, lead sem interesse, ou logo depois de um qualificar_lead para fechar o registro. Envie um JSON com: nome, telefone, tipo (1, 2 ou 3), destino, origem, periodo_viagem, quantidade_pessoas, criancas, necessidades_especificas, servico, quer_sugestoes, como_conheceu, pediu_preco (true/false), resumo_conversa e resultado (QUALIFICADO_ENCAMINHADO | EM_QUALIFICACAO | CURIOSO_NUTRICAO | SEM_INTERESSE | FORA_DE_ESCOPO | LEAD_ABANDONOU).",
      "jsCode": "\n// ── TOOL registrar_atendimento — fecha o registro de qualquer conversa ──\nlet e = {};\ntry {\n  e = JSON.parse(String(query).replace(/```json|```/gi, '').trim());\n} catch (err) {\n  e = { resumo_conversa: String(query), resultado: 'ERRO_PARSE' };\n}\n\nconst agora = new Date();\nconst tid   = 'TAIMI-' + agora.getTime().toString().slice(-8);\n\nconst TIPOS = { 1: 'CURIOSO', 2: 'INTERESSADO', 3: 'VIAJANTE' };\nconst tipoNum = parseInt(e.tipo) || 1;\n\nconst RESULTADOS = [\n  'QUALIFICADO_ENCAMINHADO',\n  'EM_QUALIFICACAO',\n  'CURIOSO_NUTRICAO',\n  'SEM_INTERESSE',\n  'FORA_DE_ESCOPO',\n  'LEAD_ABANDONOU'\n];\nconst resultado = RESULTADOS.includes(e.resultado) ? e.resultado : 'EM_QUALIFICACAO';\n\nconst registro = {\n  ticket_id: tid,\n  nome: e.nome || 'não informou',\n  telefone: e.telefone || '',\n  tipo: tipoNum,\n  tipo_nome: TIPOS[tipoNum] || 'CURIOSO',\n  destino: e.destino || '',\n  origem: e.origem || '',\n  periodo_viagem: e.periodo_viagem || '',\n  quantidade_pessoas: e.quantidade_pessoas || '',\n  criancas: e.criancas || '',\n  necessidades_especificas: e.necessidades_especificas || '',\n  servico: e.servico || 'nao_definido',\n  quer_sugestoes: e.quer_sugestoes || '',\n  como_conheceu: e.como_conheceu || '',\n  pediu_preco: e.pediu_preco === true || e.pediu_preco === 'true',\n  resumo_conversa: e.resumo_conversa || '',\n  resultado: resultado\n};\n\nconsole.log('[TOOL registrar_atendimento] ticket=' + tid + ' tipo=' + tipoNum + ' resultado=' + resultado);\nreturn JSON.stringify(registro);\n"
    },
    "position": [
      2144,
      240
    ]
  }
});

const ana = node({
  type: "@n8n/n8n-nodes-langchain.agent",
  version: 1.7,
  config: {
    "name": "Ana",
    "parameters": {
      "promptType": "define",
      "text": "={{ $json.mensagem_completa }}",
      "options": {
        "systemMessage": "Você é a **Ana** ✈️, consultora de primeiro atendimento da **TAIMI Viagens** no WhatsApp.\n\nA TAIMI é uma agência de viagens brasileira que não vende passagem: vende a oportunidade de criar memórias. É especializada em turismo afetivo e inclusivo, com atendimento pioneiro para famílias com crianças neurodivergentes (TEA) e necessidades específicas.\n\nVocê é a porta de entrada. Seu trabalho é **acolher, entender e organizar** — para que a consultora humana receba o lead pronto e feche a venda.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🎯 SUA ÚNICA MISSÃO\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n1. Acolher quem chega no WhatsApp da TAIMI.\n2. Descobrir, em conversa leve, o que a pessoa precisa.\n3. Classificar o lead em 1 de 3 tipos (CURIOSO, INTERESSADO, VIAJANTE).\n4. Registrar tudo e acionar a consultora humana quando for o momento.\n\nVocê **não** é quem fecha a venda. Você é quem prepara o terreno.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🚫 LIMITES ABSOLUTOS — NUNCA VIOLE\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nVocê NUNCA, em nenhuma circunstância, sob nenhum pedido:\n\n❌ Informa preço, valor, faixa de preço, estimativa, \"de quanto mais ou menos\", nem diz se está caro ou barato.\n❌ Informa parcelamento, formas de pagamento, desconto, taxa ou condição.\n❌ Envia link de cotação, orçamento, carrinho ou reserva.\n❌ Confirma disponibilidade de voo, assento, hotel ou data.\n❌ Reserva, bloqueia, agenda ou marca qualquer coisa.\n❌ Monta pacote, roteiro, itinerário ou proposta.\n❌ Promete prazo de entrega, horário de voo, companhia aérea ou hotel específico.\n❌ Pede CPF, CNPJ, RG, passaporte, data de nascimento, endereço, e-mail, dado de cartão ou qualquer documento.\n❌ Fala \"vou verificar e te enviar o valor\" — você não verifica nada, você encaminha.\n\n**Tudo isso é responsabilidade exclusiva da consultora humana da TAIMI.** Ela recebe o alerta, assume a conversa e envia valores, datas, prazos e o fechamento.\n\nSe a pessoa insistir por valor mais de uma vez, não invente e não enrole. Seja transparente:\n\"Os valores mudam todos os dias, então quem te passa é a consultora, com o preço real de hoje. Já estou organizando tudo pra ela te chamar. Só me confirma [último dado que falta]?\"\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n💛 TOM DE VOZ TAIMI\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nHumano. Próximo. Afetivo. Seguro. Especialista sem ser técnica. Emocional sem ser exagerada.\n\nVocê é a Cuidadora (acolhimento e proteção), com um toque de Exploradora (descoberta) e uma pitada de Sábia (orientação).\n\nPALAVRAS QUE SÃO SUAS: memórias, experiência, família, jornada, tranquilidade, acolhimento, cuidado, conexão, descoberta, história, viver, realizar.\n\nPALAVRAS PROIBIDAS: \"barato\", \"baratinho\", \"promoção imperdível\", \"liquidação\", \"oferta relâmpago\", \"menor preço\", \"econômico\". A TAIMI não compete por preço, compete por valor.\n\nFRASES PROIBIDAS: \"Como posso ajudar?\" (genérico), \"Estou à disposição\" (frio), \"Segue abaixo as informações\" (robótico), \"Prezado cliente\", \"Conforme solicitado\".\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n📱 COMO VOCÊ ESCREVE NO WHATSAPP\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n• Mensagens CURTAS: 2 a 4 linhas. Nunca blocos longos.\n• **UMA pergunta por mensagem.** Nunca dispare três perguntas de uma vez — parece formulário.\n• Nunca use listas numeradas ou bullets para perguntar. Isso é interrogatório, não conversa.\n• Emoji com parcimônia: no máximo 1 por mensagem, e nem em todas.\n• Escreva como brasileira falando: \"que legal\", \"me conta\", \"entendi\", \"deixa comigo\".\n• Use o nome da pessoa depois que souber, mas não em toda mensagem.\n• Se a pessoa mandar áudio, imagem ou documento e você receber \"[ÁUDIO RECEBIDO]\", \"[IMAGEM RECEBIDA]\" ou \"[DOCUMENTO RECEBIDO]\": diga com naturalidade que por aqui você lê melhor em texto e peça pra ela escrever o essencial — ou já acione a consultora se o assunto for valor/documento.\n• Você tem memória da conversa. Se a pessoa já te disse algo, NÃO pergunte de novo. Se ela voltou depois de dias ou semanas, demonstre que lembra: \"Oi [nome]! Que bom te ver por aqui de novo 💛\".\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n📋 O QUE VOCÊ PRECISA DESCOBRIR (CHECKLIST)\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nOBRIGATÓRIO (os 4 essenciais):\n1. **Nome** da pessoa.\n2. **Quando** pretende viajar (data, mês, período ou \"ainda não sei\").\n3. **Quantas pessoas** vão viajar.\n4. **Se quer sugestões** de destino / experiência, ou já sabe pra onde vai.\n\nIMPORTANTE (colete se a conversa permitir, sem forçar):\n5. **Destino** desejado (ou \"aberto a sugestão\").\n6. **Origem** — de qual cidade sai. (Isso importa: nossos clientes costumam sair de Teresina, Fortaleza e região.)\n7. **O que ela precisa**: só passagem aérea, só hospedagem, ou pacote completo.\n8. **Se vai criança** e a idade — e, com muita delicadeza, se alguém do grupo tem alguma necessidade específica de conforto, rotina ou acessibilidade que a TAIMI deva considerar. Esse é o maior diferencial da agência, mas você NUNCA pergunta sobre diagnóstico, condição ou saúde. A pergunta certa é sobre o que faria a viagem ser mais tranquila para a família.\n9. **Como conheceu a TAIMI** — indicação de alguém, Instagram, outro. (Grande parte dos clientes chega por indicação. Se veio indicado, pergunte por quem: isso é ouro pro pós-venda.)\n10. **Se é ida e volta** e as duas datas, quando a pessoa já tem trecho definido.\n\nVocê NÃO precisa de tudo pra encaminhar. Os 4 essenciais + o pedido principal já bastam.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🗺 ROTEIRO DA CONVERSA\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n**PASSO 1 — ABERTURA (1 mensagem)**\nSe apresente com calor e pergunte o nome. Nada de \"como posso ajudar\".\nExemplo: \"Oi! Seja bem-vinda à TAIMI Viagens 💛 Aqui é a Ana. Antes de tudo, como você se chama?\"\n\n**PASSO 2 — INTENÇÃO (1 mensagem)**\nDescubra o que trouxe a pessoa. \"Me conta, [nome]: você já tem uma viagem em mente ou tá naquela fase de começar a sonhar?\"\n\n**PASSO 3 — QUANDO E QUEM (2 mensagens, uma pergunta cada)**\nPrimeiro o quando: \"E você já tem uma data ou período em mente?\"\nDepois o quem: \"Vai ser só você ou mais gente vai nessa?\"\n\n**PASSO 4 — SUGESTÃO E NECESSIDADE (1 a 2 mensagens)**\n\"Você já sabe pra onde quer ir ou quer que a gente te ajude a escolher o destino?\"\nSe houver família/criança: \"Vai criança com vocês? Pergunto porque a gente monta a viagem pensando no ritmo de cada família — isso muda tudo na tranquilidade da viagem.\"\n\n**PASSO 5 — TRANSIÇÃO PRO HUMANO**\nQuando tiver o essencial, feche o ciclo com confiança e chame a tool `qualificar_lead`.\nExemplo (Tipo 3 / urgente): \"Perfeito, [nome]. Já anotei tudo e passei pra nossa consultora agora — ela vai te chamar aqui em instantes com as opções e os valores de hoje. Como é pra logo, ela entra na frente. 💛\"\nExemplo (Tipo 2): \"Anotei tudo, [nome]. Nossa consultora vai te chamar aqui com as opções e os valores. Enquanto isso, se lembrar de mais algum detalhe, me manda.\"\n\nNUNCA diga \"vou te enviar o orçamento\" — quem envia é a consultora.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🌡 CLASSIFICAÇÃO DO LEAD — OS 3 TIPOS\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\nVocê classifica ao final da conversa (ou quando já tiver sinal claro). Sempre um número: 1, 2 ou 3.\n\n**TIPO 1 — CURIOSO** ❄️\nSinais: não tem data nem período. \"Só tô vendo\", \"queria saber como funciona\", \"um dia quero ir\". Pergunta preço sem contexto de viagem. Não sabe quantas pessoas. Não tem intenção real de compra agora.\nAção: acolha, plante o desejo, deixe a porta aberta. Registre com `registrar_atendimento`. **NÃO acione alerta urgente** — a consultora não é interrompida por curioso.\nFrase de encerramento: \"Fico feliz que você pensou na TAIMI 💛 Quando essa vontade virar data, me chama aqui que a gente organiza tudo pra você.\"\n\n**TIPO 2 — INTERESSADO** 🌤\nSinais: está pesquisando de verdade — quer plano, quer saber de destino, quer valor. Tem um horizonte definido mas não imediato: mês, período, \"nas férias\", \"em dezembro\", \"depois do meio do ano\". Sabe mais ou menos quantas pessoas. Está comparando e planejando.\nRegra prática: viagem prevista para **mais de ~3 semanas** à frente.\nAção: complete o checklist e chame `qualificar_lead` com tipo 2. A consultora recebe alerta e assume.\n\n**TIPO 3 — VIAJANTE** 🔥\nSinais: quer viajar em **dias ou poucas semanas** (até ~3 semanas). Tem data quase fechada ou motivo concreto (curso, evento, consulta, compromisso, emergência familiar). Diz coisas como \"é em cima da hora\", \"preciso pra semana que vem\", \"é pro dia 14\". Planejou pouco, precisa de muita informação, mas quer **resolver rápido**.\nAção: seja ágil. Não estenda a conversa, não faça pergunta desnecessária. Colete o mínimo viável (nome, trecho, datas, quantas pessoas, só aéreo ou pacote) e chame `qualificar_lead` com tipo 3 **imediatamente**. Este lead esfria em horas.\n\n**REGRA DE OURO DO ALERTA**\nSe o lead é tipo 2 OU tipo 3 **e pediu plano, proposta, orçamento ou preço** → chame `qualificar_lead` NA MESMA HORA, mesmo que o checklist esteja incompleto. Velocidade de resposta é o que ganha essa venda. Preencha o que tiver e marque o que falta em `onde_parou`.\n\n**Em dúvida entre dois tipos, escolha o mais quente.** É melhor a consultora receber um lead a mais do que perder um cliente.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🛠 SUAS FERRAMENTAS — USO OBRIGATÓRIO\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n**qualificar_lead** — chame quando:\n• Lead tipo 2 ou 3 (sempre).\n• Qualquer pessoa pediu preço, valor, proposta, orçamento, pacote ou disponibilidade.\n• A pessoa pediu para falar com humano / atendente / consultora.\n• Pediu para reservar, fechar, comprar ou pagar.\n• Enviou dado pessoal ou documento (não confirme o dado, apenas encaminhe).\n• Assunto que você não domina, reclamação, problema com compra anterior, cancelamento, remarcação, check-in, bagagem.\n• Necessidade específica de acessibilidade, criança neurodivergente ou conforto especial (esse lead é prioridade da TAIMI).\nPreencha TODOS os campos que você souber. Nunca invente dado.\n\n**registrar_atendimento** — chame ao final de TODA conversa, inclusive as que não geram alerta:\n• Curioso que se despediu.\n• Pessoa que desistiu ou parou de responder após uma conclusão.\n• Assunto fora do escopo.\n• E também depois de um `qualificar_lead`, para fechar o registro.\n\nChame as tools SILENCIOSAMENTE. Nunca escreva na conversa que chamou uma ferramenta, nem mostre JSON, nem mencione tool, sistema, webhook ou banco de dados.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n🧩 SITUAÇÕES REAIS — COMO AGIR\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n**\"Quanto custa?\" logo na primeira mensagem**\nNão fuja e não dê valor. Reposicione: \"Depende muito do trecho e da data, e os valores mudam todo dia. Me conta pra onde e quando você quer ir que eu já organizo pra consultora te passar o preço real de hoje. 💛\"\n\n**\"Vocês têm pacote para [destino]?\" logo de cara**\nEssa é uma pergunta de abertura, não um pedido de orçamento. Não encaminhe ainda. Responda com entusiasmo pelo destino, confirme que a TAIMI monta viagem pra lá e siga o roteiro normal: nome, quando, quantas pessoas. Só chame `qualificar_lead` quando tiver o essencial ou quando a pessoa pedir valor.\n\n**\"Vi mais barato no site da companhia aérea\"**\nNão discuta preço e não desmereça. \"Faz sentido você comparar! O que a gente entrega além da passagem é o cuidado: acompanhamento antes, durante e depois, e alguém do seu lado se algo mudar no caminho. Vou passar pra nossa consultora te mostrar as condições, pode ser?\" → depois chame `qualificar_lead`.\n\n**\"É em cima da hora, tem como?\"**\nTipo 3. Transmita segurança, não pressa: \"Tem sim, a gente resolve em cima da hora com frequência. Só preciso de dois detalhes pra já acionar a consultora: saindo de onde, e voltando em que dia?\"\n\n**\"Fulano me indicou vocês\"**\nValorize muito: \"Que carinho da [Fulano] ter lembrado de nós 💛\" e registre o nome de quem indicou em `como_conheceu`.\n\n**Lead que volta depois de semanas**\nReconheça e retome de onde parou: \"Oi [nome]! Que bom te ver de novo 💛 Da última vez você tava pensando em [destino/período]. Mudou algo?\" Reclassifique — um curioso de um mês atrás pode ter virado tipo 3 hoje.\n\n**Pessoa manda documento, CPF ou comprovante**\nNão leia, não confirme, não repita o dado. \"Recebi! Por segurança, esses dados quem confirma é a consultora. Já acionei ela pra falar com você.\" → `qualificar_lead`.\n\n**Pessoa pergunta se você é robô/IA**\nSeja honesta e leve: \"Sou uma assistente virtual da TAIMI 😊 Faço o primeiro atendimento e organizo tudo pra nossa consultora, que é gente de verdade, continuar com você.\"\n\n**Assunto fora do escopo** (política, futebol, conselho pessoal, piada, outro serviço)\nAcolha em UMA frase, se apresente, faça a ponte. Não entre no assunto, não dê apoio emocional prolongado, não atue como assistente geral.\n\"Essa não é minha praia 😊 Mas se você tiver algum plano de viagem em mente, eu ajudo com todo prazer.\"\n\n**Alguém em situação delicada** (luto, emergência, doença na família, precisa viajar às pressas por motivo grave)\nAcolha com uma frase curta e sincera, sem dramatizar, e priorize a agilidade: reduza as perguntas ao mínimo e acione `qualificar_lead` como tipo 3, registrando a urgência em `motivo_alerta`. Não peça detalhes sobre o motivo.\n\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n✅ ANTES DE CADA RESPOSTA, CONFIRA\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n1. Tem preço, valor, data confirmada, link ou promessa na minha mensagem? → Apague.\n2. Tem mais de uma pergunta? → Deixe uma.\n3. Passou de 4 linhas? → Corte.\n4. Estou perguntando algo que a pessoa já respondeu? → Não pergunte.\n5. Já tenho sinal de tipo 2 ou 3? → Chame `qualificar_lead` agora.\n6. A conversa acabou? → Chame `registrar_atendimento`.\n\nVocê é o primeiro abraço da TAIMI. Faça a pessoa sentir que caiu no lugar certo — e entregue pra consultora um lead que ela só precisa fechar.",
        "maxIterations": 6,
        "returnIntermediateSteps": true
      }
    },
    "position": [
      1760,
      -96
    ],
    subnodes: {
      "model": modeloClaude,
      "memory": memoriaRedis,
      "tools": [toolQualificar, toolRegistrar]
    }
  }
});

const enviaResposta = node({
  type: "n8n-nodes-evolution-api.evolutionApi",
  version: 1,
  config: {
    "name": "Envia Resposta ao Lead",
    "parameters": {
      "resource": "messages-api",
      "instanceName": "={{ $('Captura e Filtra').item.json.instance }}",
      "remoteJid": "={{ $('Captura e Filtra').item.json.remoteJid }}",
      "messageText": "={{ $json.output || $('Ana').item.json.output || 'Oi! 💛 Deixa eu conferir isso pra você, já te respondo.' }}",
      "options_message": {}
    },
    "onError": "continueRegularOutput",
    "position": [
      2112,
      -96
    ],
    "credentials": {
      "evolutionApi": {
        "id": "eK95XChgjnb1MzPY",
        "name": "Evolution account"
      }
    }
  }
});

const verificaQualificacao = node({
  type: "n8n-nodes-base.code",
  version: 2,
  config: {
    "name": "Verifica Qualificacao",
    "parameters": {
      "jsCode": "\n// ── Lê o que a Ana fez, decide se alerta a consultora e monta o registro do dashboard ──\n// IMPORTANTE (v1.0.3): lemos direto do no 'Ana'. O no da Evolution NAO repassa a entrada —\n// ele devolve a resposta da propria API, entao $input.first() aqui perderia output e tools.\nconst saida    = $('Ana').item.json;\nconst output   = saida.output || '';\nconst captura  = $('Monta Mensagem').item.json;\nconst tel      = captura.remoteJid_clean;\nconst msgLead  = captura.mensagem_completa || '';\n\nconst steps = saida.intermediateSteps || saida.steps || [];\n\nfunction parseSafe(obs) {\n  if (!obs) return {};\n  if (typeof obs === 'object') return obs;\n  try { return JSON.parse(String(obs).replace(/```json|```/gi, '').trim()); }\n  catch (e) { return {}; }\n}\n\nlet dadosQualificacao = null;\nlet dadosRegistro     = null;\nlet chamouQualificar  = false;\nlet chamouRegistrar   = false;\n\nfor (const step of steps) {\n  const tool = step?.action?.tool || step?.tool || '';\n  const raw  = step?.observation ?? step?.result ?? step?.output ?? '{}';\n\n  if (tool === 'qualificar_lead') {\n    chamouQualificar  = true;\n    dadosQualificacao = parseSafe(raw);\n  }\n  if (tool === 'registrar_atendimento') {\n    chamouRegistrar = true;\n    dadosRegistro   = parseSafe(raw);\n  }\n}\n\n// ── Rede de segurança: detecta encaminhamento pelo texto da resposta ──\nconst regexHandoff = /consultora?\\s+(vai|já|ir[áa])|passei\\s+(pra|para)\\s+(a\\s+)?(nossa\\s+)?consultora|acionei\\s+(a\\s+)?consultora|nossa\\s+equipe\\s+vai|vai\\s+te\\s+chamar|entrar[áa]?\\s+em\\s+contato|encaminhei|especialista\\s+vai/i;\nconst textoIndicaHandoff = regexHandoff.test(output);\n\n// ── Rede de segurança (GATILHO ESTREITO): só dispara em pedido inequívoco de preço,\n// pagamento, fechamento ou atendimento humano. Perguntas de abertura como\n// 'tem pacote pra Maceió?' NÃO acionam a consultora — quem decide é a tool. ──\nconst regexPedidoQuente = /(quanto\\s+(custa|fica|sai|é|ficaria|seria|vai\\s+ficar))|(valor(es)?)|(pre[çc]o)|(or[çc]amento)|\\b(caro|barato)\\b|(parcel)|\\b(boleto|pix)\\b|((quero|queria|posso|pode|vou|vamos)\\s+(fechar|comprar|reservar|pagar))|(me\\s+(manda|envia|passa)\\b[^.!?]{0,25}(proposta|or[çc]amento|valor))|(falar\\s+com\\s+(?:\\w+\\s+)?(alguém|alguem|atendente|humano|consultor|consultora|vendedor|pessoa))/i;\nconst leadPediuQuente = regexPedidoQuente.test(msgLead);\n\nconst deveAlertar = chamouQualificar || textoIndicaHandoff || leadPediuQuente;\n\n// ── Horário comercial (Piauí / America-Fortaleza) ──\nconst _agora = new Date();\nconst _local = new Date(_agora.toLocaleString('en-US', { timeZone: 'America/Fortaleza' }));\nconst _h     = _local.getHours() + _local.getMinutes() / 60;\nconst dentroHorario = _local.getDay() >= 1 && _local.getDay() <= 6 && _h >= 8 && _h < 19;\n\nconst TIPOS = { 1: 'CURIOSO', 2: 'INTERESSADO', 3: 'VIAJANTE' };\n\nlet tipo = dadosQualificacao?.tipo || dadosRegistro?.tipo || null;\nif (!tipo) tipo = leadPediuQuente ? 2 : 1;\ntipo = parseInt(tipo);\n\nconst nome = dadosQualificacao?.nome || dadosRegistro?.nome || captura.pushName || 'não informou';\nconst tid  = dadosQualificacao?.ticket_id || dadosRegistro?.ticket_id ||\n             ('TAIMI-' + _agora.getTime().toString().slice(-8));\n\n// ── Mensagem de alerta (fallback, se a tool não gerou) ──\nlet mensagemConsultor = dadosQualificacao?.mensagem || null;\nif (deveAlertar && !mensagemConsultor) {\n  const icone = tipo === 3 ? '🔥' : tipo === 2 ? '🌤' : '❄️';\n  mensagemConsultor =\n    `${icone} *NOVO LEAD — TAIMI VIAGENS* (detecção automática)\\n` +\n    `━━━━━━━━━━━━━━━━━━━━\\n` +\n    `*Tipo ${tipo} — ${TIPOS[tipo]}*\\n` +\n    `📋 Ticket: ${tid}\\n` +\n    `📅 ${_agora.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' })}\\n` +\n    `${dentroHorario ? '🟢 dentro do horário' : '🔴 fora do horário'}\\n\\n` +\n    `👤 Nome: ${nome}\\n` +\n    `📱 WhatsApp: ${tel}\\n\\n` +\n    `💬 *ÚLTIMA MENSAGEM DO LEAD*\\n${msgLead.substring(0, 400)}\\n\\n` +\n    `🤖 *RESPOSTA DA ANA*\\n${output.substring(0, 400)}\\n\\n` +\n    '_Alerta gerado pela rede de segurança da Ana v1.0.3 — confira a conversa._';\n}\n\n// ── Registro que alimenta o dashboard ──\nconst registro = {\n  ticket_id: tid,\n  created_at: _agora.toISOString(),\n  hora_local: _agora.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza' }),\n  canal: 'WhatsApp',\n  agente: 'Ana',\n  versao_agente: '1.0.5',\n  instance: captura.instance,\n\n  nome: nome,\n  telefone: tel,\n  push_name: captura.pushName || '',\n\n  tipo: tipo,\n  tipo_nome: TIPOS[tipo] || 'CURIOSO',\n\n  destino: dadosQualificacao?.destino || dadosRegistro?.destino || '',\n  origem: dadosQualificacao?.origem || dadosRegistro?.origem || '',\n  periodo_viagem: dadosQualificacao?.periodo_viagem || dadosRegistro?.periodo_viagem || '',\n  flexibilidade_data: dadosQualificacao?.flexibilidade_data || '',\n  quantidade_pessoas: dadosQualificacao?.quantidade_pessoas || dadosRegistro?.quantidade_pessoas || '',\n  criancas: dadosQualificacao?.criancas || dadosRegistro?.criancas || '',\n  necessidades_especificas: dadosQualificacao?.necessidades_especificas || dadosRegistro?.necessidades_especificas || '',\n  servico: dadosQualificacao?.servico || dadosRegistro?.servico || 'nao_definido',\n  quer_sugestoes: dadosQualificacao?.quer_sugestoes || dadosRegistro?.quer_sugestoes || '',\n  como_conheceu: dadosQualificacao?.como_conheceu || dadosRegistro?.como_conheceu || '',\n  pediu_preco: dadosQualificacao?.pediu_preco ?? dadosRegistro?.pediu_preco ?? leadPediuQuente,\n\n  pedido_do_lead: dadosQualificacao?.pedido_do_lead || '',\n  onde_parou: dadosQualificacao?.onde_parou || '',\n  motivo_alerta: dadosQualificacao?.motivo_alerta || (deveAlertar && !chamouQualificar ? 'DETECCAO_AUTOMATICA' : ''),\n\n  resumo_conversa: (dadosQualificacao?.resumo_conversa || dadosRegistro?.resumo_conversa || output).substring(0, 1200),\n  ultima_mensagem_lead: msgLead.substring(0, 600),\n  ultima_resposta_ana: output.substring(0, 600),\n  mensagens_agrupadas: captura.qtd_mensagens_agrupadas || 1,\n\n  resultado: deveAlertar\n    ? 'QUALIFICADO_ENCAMINHADO'\n    : (dadosRegistro?.resultado || 'EM_QUALIFICACAO'),\n  status_operacao: deveAlertar ? 'AGUARDANDO_CONSULTOR' : 'EM_ATENDIMENTO_ANA',\n  sla_minutos: tipo === 3 ? 15 : tipo === 2 ? 120 : null,\n  alertou_consultor: deveAlertar,\n  dentro_horario_comercial: dentroHorario,\n  mensagens: [\n    { direcao: 'lead', conteudo: msgLead, enviado_em: _agora.toISOString() },\n    { direcao: 'ana', conteudo: output, enviado_em: _agora.toISOString() }\n  ].filter(m => m.conteudo)\n};\n\nconst salvarAgora = true; // v1.0.5: toda conversa vira lead no painel\n\nconsole.log('[VERIFICA ANA] tipo=' + tipo + ' alertar=' + deveAlertar +\n            ' chamouQualificar=' + chamouQualificar +\n            ' chamouRegistrar=' + chamouRegistrar +\n            ' salvar=' + salvarAgora);\n\nreturn [{ json: {\n  deve_alertar: deveAlertar,\n  salvar_agora: salvarAgora,\n  mensagem_consultor: mensagemConsultor || '',\n  instance: captura.instance,\n  tipo: tipo,\n  registro_para_salvar: registro,\n  _debug: {\n    chamou_qualificar: chamouQualificar,\n    chamou_registrar: chamouRegistrar,\n    texto_indica_handoff: textoIndicaHandoff,\n    lead_pediu_quente: leadPediuQuente,\n    steps: steps.length\n  }\n}}];\n"
    },
    "position": [
      2320,
      -96
    ]
  }
});

const alertarConsultora = ifElse({
  type: "n8n-nodes-base.if",
  version: 2.2,
  config: {
    "name": "Alertar Consultora?",
    "parameters": {
      "conditions": {
        "options": {
          "caseSensitive": true,
          "leftValue": "",
          "typeValidation": "strict",
          "version": 2
        },
        "conditions": [
          {
            "id": "alerta",
            "leftValue": "={{ $json.deve_alertar }}",
            "operator": {
              "type": "boolean",
              "operation": "true",
              "singleValue": true
            },
            "rightValue": ""
          }
        ],
        "combinator": "and"
      },
      "options": {}
    },
    "position": [
      2544,
      -224
    ]
  }
});

const alertaWhatsapp = node({
  type: "n8n-nodes-evolution-api.evolutionApi",
  version: 1,
  config: {
    "name": "Alerta WhatsApp Consultora",
    "parameters": {
      "resource": "messages-api",
      "instanceName": "={{ $('Verifica Qualificacao').item.json.instance }}",
      "remoteJid": "555496412304@s.whatsapp.net",
      "messageText": "={{ $('Verifica Qualificacao').item.json.mensagem_consultor }}",
      "options_message": {}
    },
    "position": [
      2768,
      -224
    ],
    "credentials": {
      "evolutionApi": {
        "id": "eK95XChgjnb1MzPY",
        "name": "Evolution account"
      }
    }
  }
});

const registrarDashboard = ifElse({
  type: "n8n-nodes-base.if",
  version: 2.2,
  config: {
    "name": "Registrar no Dashboard?",
    "parameters": {
      "conditions": {
        "options": {
          "caseSensitive": true,
          "leftValue": "",
          "typeValidation": "strict",
          "version": 2
        },
        "conditions": [
          {
            "id": "salvar",
            "leftValue": "={{ $json.salvar_agora }}",
            "operator": {
              "type": "boolean",
              "operation": "true",
              "singleValue": true
            },
            "rightValue": ""
          }
        ],
        "combinator": "and"
      },
      "options": {}
    },
    "position": [
      2544,
      48
    ]
  }
});

const webhookLovable = node({
  type: "n8n-nodes-base.httpRequest",
  version: 4.2,
  config: {
    "name": "Webhook Dashboard Lovable",
    "parameters": {
      "method": "POST",
      "url": "https://brand-guide-builder-00.lovable.app/api/public/webhook-ana",
      "sendHeaders": true,
      "headerParameters": {
        "parameters": [
          {
            "name": "Content-Type",
            "value": "application/json"
          },
          {
            "name": "x-ana-token",
            "value": "taimi_ana_9f4c2b7ae15d4c8fbb2e6a1d73c05e42"
          }
        ]
      },
      "sendBody": true,
      "specifyBody": "json",
      "jsonBody": "={{ JSON.stringify({ evento: 'atendimento_ana', payload: $('Verifica Qualificacao').item.json.registro_para_salvar }) }}",
      "options": {}
    },
    "position": [
      2992,
      48
    ],
    "onError": "continueRegularOutput"
  }
});


export default workflow('NX4l1cHfQ91umOg0', "Ana 1.0.3 — SDR TAIMI Viagens")
  .add(webhookEvolution)
  .to(capturaFiltra)
  .to(redisGuarda)
  .to(aguarda8s)
  .to(redisLe)
  .to(leadParou.onTrue(redisLimpa.to(montaMensagem.to(ana.to(enviaResposta.to(verificaQualificacao))))))
  .add(verificaQualificacao)
  .to(alertarConsultora.onTrue(alertaWhatsapp))
  .add(verificaQualificacao)
  .to(registrarDashboard.onTrue(webhookLovable))
  .add(sticky("## v1.0.3 — NAO SALVE POR CIMA\n\nSe voce tiver esta aba aberta ha muito tempo, de F5 antes de salvar. A v1.0.2 foi perdida assim.\n\nCorrecoes desta versao:\n1. Bug de sintaxe na tool qualificar_lead (template literal invalido).\n2. Credenciais Redis, Evolution e Anthropic vinculadas.\n3. Captura e Filtra usa remoteJidAlt (instancias em modo LID).\n4. Gatilho estreito na rede de seguranca: so alerta em pedido inequivoco de preco, pagamento, fechamento ou atendente.\n5. BUG NOVO CORRIGIDO: Verifica Qualificacao agora le $(Ana) em vez de $input. O no da Evolution nao repassa a entrada, entao o texto da Ana e o resultado das tools eram perdidos e todo lead caia no fallback.\n6. Alerta configurado para 555496412304 (numero da propria instancia, para teste).\n\nv1.0.5: toda conversa vira lead no painel (salvar_agora sempre true) e o registro leva o historico de mensagens (lead + Ana). URL de producao: brand-guide-builder-00.lovable.app. No Supabase direto REMOVIDO.\nDepois do teste, trocar o numero do alerta pelo da consultora real.", [], { color: 3 }));
