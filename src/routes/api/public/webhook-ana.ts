import { createFileRoute } from "@tanstack/react-router";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-ana-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function normalizarTelefone(bruto: unknown): string {
  const digitos = String(bruto ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (!digitos) return "";
  if (digitos.startsWith("55") && digitos.length >= 12) return digitos;
  if (digitos.length === 10 || digitos.length === 11) return `55${digitos}`;
  return digitos;
}

const MAPA_STATUS: Record<string, string> = {
  com_ana: "com_ana",
  em_conversa: "com_ana",
  conversando: "com_ana",
  ana: "com_ana",
  em_atendimento_ana: "com_ana",
  aguardando: "aguardando",
  aguardando_consultor: "aguardando",
  novo: "aguardando",
  em_atendimento: "em_atendimento",
  atendendo: "em_atendimento",
  assumido: "em_atendimento",
  proposta: "proposta",
  proposta_enviada: "proposta",
  fechado: "fechado",
  ganho: "fechado",
  perdido: "perdido",
  perda: "perdido",
};

function normalizarStatus(valor: unknown): string | null {
  const chave = String(valor ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return MAPA_STATUS[chave] ?? null;
}

function texto(valor: unknown): string | null {
  if (valor === null || valor === undefined) return null;
  const s = typeof valor === "string" ? valor.trim() : String(valor);
  return s === "" ? null : s;
}

function booleano(valor: unknown): boolean | null {
  if (typeof valor === "boolean") return valor;
  if (valor === null || valor === undefined || valor === "") return null;
  const s = String(valor).toLowerCase();
  if (["true", "sim", "1", "yes"].includes(s)) return true;
  if (["false", "nao", "não", "0", "no"].includes(s)) return false;
  return null;
}

function inteiro(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const n = Number.parseInt(String(valor).replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

function slaPadrao(tipo: number | null, informado: unknown): number | null {
  const dado = inteiro(informado);
  if (dado !== null) return dado;
  if (tipo === 3) return 15;
  if (tipo === 2) return 120;
  return null;
}

export const Route = createFileRoute("/api/public/webhook-ana")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      POST: async ({ request }) => {
        const limpar = (v: string | null | undefined) =>
          (v ?? "").trim().replace(/^["'<]+|["'>]+$/g, "").trim();

        const esperado = limpar(
          process.env["ANA_WEBHOOK_TOKEN_V2"] ?? process.env["ANA_WEBHOOK_TOKEN"],
        );
        if (!esperado) return json({ error: "Webhook não configurado" }, 500);

        const url = new URL(request.url);
        const candidatos: string[] = [];
        const diagnostico: string[] = [];
        request.headers.forEach((valor, nome) => {
          if (nome.toLowerCase() === "cookie") return;
          candidatos.push(limpar(valor));
          candidatos.push(limpar(valor.replace(/^Bearer\s+/i, "")));
          candidatos.push(limpar(nome));
          diagnostico.push(`${nome}:${limpar(valor).length}`);
        });
        for (const [chave, valor] of url.searchParams.entries()) {
          candidatos.push(limpar(valor));
          diagnostico.push(`?${chave}:${limpar(valor).length}`);
        }
        if (!candidatos.includes(esperado)) {
          return json({ error: "Token inválido", recebido: diagnostico }, 401);
        }




        const cru = await request.text();
        let corpo: Record<string, unknown>;
        const tentarParse = (texto: string): Record<string, unknown> | null => {
          try {
            const v = JSON.parse(texto);
            return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
          } catch {
            return null;
          }
        };
        // Escapa quebras de linha/controles literais dentro de strings (n8n interpola texto cru).
        const sanear = (texto: string) => {
          let dentro = false;
          let escapado = false;
          let saida = "";
          for (const ch of texto) {
            if (dentro) {
              if (escapado) {
                saida += ch;
                escapado = false;
                continue;
              }
              if (ch === "\\") {
                saida += ch;
                escapado = true;
                continue;
              }
              if (ch === '"') {
                dentro = false;
                saida += ch;
                continue;
              }
              if (ch === "\n") { saida += "\\n"; continue; }
              if (ch === "\r") { saida += "\\r"; continue; }
              if (ch === "\t") { saida += "\\t"; continue; }
              if (ch < " ") { saida += ""; continue; }
              saida += ch;
              continue;
            }
            if (ch === '"') dentro = true;
            saida += ch;
          }
          return saida;
        };
        const analisado =
          tentarParse(cru) ??
          tentarParse(sanear(cru)) ??
          tentarParse(sanear(cru).replace(/,\s*([}\]])/g, "$1"));
        if (!analisado) {
          return json({ error: "JSON inválido", amostra: cru.slice(0, 300) }, 400);
        }
        corpo = analisado;


        // Aceita { evento, payload }, { registro_para_salvar } ou o registro direto.
        const bruto = (corpo["payload"] ??
          corpo["registro_para_salvar"] ??
          corpo["registro"] ??
          corpo) as Record<string, unknown>;

        const telefone = normalizarTelefone(
          bruto["telefone"] ?? bruto["remoteJid_clean"] ?? bruto["remoteJid"] ?? bruto["whatsapp"],
        );
        if (!telefone) return json({ error: "telefone é obrigatório" }, 400);

        const tipo = inteiro(bruto["tipo"]);
        const tipoRecebido = tipo === 2 || tipo === 3 ? tipo : 1;
        const qualificado =
          tipoRecebido >= 2 ||
          (booleano(bruto["salvar_agora"] ?? bruto["qualificado"]) ?? false) ||
          (booleano(bruto["handoff"]) ?? false);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        // Números da equipe não viram lead.
        const { data: consultor } = await supabaseAdmin
          .from("consultores")
          .select("id, nome")
          .eq("telefone", telefone)
          .eq("ativo", true)
          .maybeSingle();
        if (consultor) {
          return json({ ok: true, ignorado: "numero_de_consultor", telefone });
        }

        const { data: existente } = await supabaseAdmin
          .from("ana_atendimentos")
          .select("id, ticket_id, status_operacao, tipo, created_at")
          .eq("telefone", telefone)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        // Toda conversa do mesmo número permanece no primeiro ticket desse lead.
        const ticket =
          (existente as { ticket_id?: string } | null)?.ticket_id ??
          texto(bruto["ticket_id"]) ??
          `WA-${telefone}`;
        const tipoExistente = (existente as { tipo?: number } | null)?.tipo ?? 1;
        const tipoFinal = Math.max(tipoRecebido, tipoExistente);

        const statusInformado = normalizarStatus(bruto["status_operacao"]);
        const statusAtual = (existente as { status_operacao?: string } | null)?.status_operacao;
        const statusTravado = statusAtual && statusAtual !== "com_ana" ? statusAtual : null;
        const status =
          statusTravado ?? statusInformado ?? (qualificado ? "aguardando" : "com_ana");

        const bruteForce: Record<string, unknown> = {
          ticket_id: ticket,
          hora_local: texto(bruto["hora_local"]),
          canal: texto(bruto["canal"]) ?? "WhatsApp",
          agente: texto(bruto["agente"]) ?? "Ana",
          versao_agente: texto(bruto["versao_agente"]),
          instance: texto(bruto["instance"]),
          nome: texto(bruto["nome"]),
          telefone,
          push_name: texto(bruto["push_name"] ?? bruto["pushName"]),
          tipo: tipoFinal,
          tipo_nome: texto(bruto["tipo_nome"]),
          destino: texto(bruto["destino"]),
          origem: texto(bruto["origem"]),
          periodo_viagem: texto(bruto["periodo_viagem"]),
          flexibilidade_data: texto(bruto["flexibilidade_data"]),
          quantidade_pessoas: texto(bruto["quantidade_pessoas"]),
          criancas: texto(bruto["criancas"]),
          necessidades_especificas: texto(bruto["necessidades_especificas"]),
          servico: texto(bruto["servico"]),
          quer_sugestoes: texto(bruto["quer_sugestoes"]),
          como_conheceu: texto(bruto["como_conheceu"]),
          pediu_preco: booleano(bruto["pediu_preco"]),
          pedido_do_lead: texto(bruto["pedido_do_lead"]),
          onde_parou: texto(bruto["onde_parou"]),
          motivo_alerta: texto(bruto["motivo_alerta"]),
          resumo_conversa: texto(bruto["resumo_conversa"]),
          ultima_mensagem_lead: texto(bruto["ultima_mensagem_lead"]),
          ultima_resposta_ana: texto(bruto["ultima_resposta_ana"]),
          mensagens_agrupadas: inteiro(bruto["mensagens_agrupadas"]),
          resultado: texto(bruto["resultado"]),
          status_operacao: status,
          sla_minutos: qualificado ? slaPadrao(tipoFinal, bruto["sla_minutos"]) : null,
          alertou_consultor: booleano(bruto["alertou_consultor"]),
          dentro_horario_comercial: booleano(bruto["dentro_horario_comercial"]),
          origem_registro: texto(bruto["origem_registro"]) ?? "ana",
          // Toda mensagem que chega renova o relógio de silêncio do lead.
          ultima_interacao_em: new Date().toISOString(),
        };

        // Não sobrescreve dados já preenchidos com nulos vindos de mensagens novas.
        const registro: Record<string, unknown> = {};
        for (const [chave, valor] of Object.entries(bruteForce)) {
          if (valor !== null && valor !== undefined) registro[chave] = valor;
        }
        if (!existente) {
          registro["created_at"] = texto(bruto["created_at"]) ?? new Date().toISOString();
        }

        const { data, error } = await supabaseAdmin
          .from("ana_atendimentos")
          .upsert(registro as never, { onConflict: "ticket_id" })
          .select("id, ticket_id")
          .single();

        if (error) {
          console.error("[webhook-ana] falha ao salvar", error.message);
          return json({ error: error.message }, 500);
        }

        // ---- histórico de mensagens ----
        const agora = new Date().toISOString();
        const listaBruta = Array.isArray(bruto["mensagens"])
          ? (bruto["mensagens"] as Array<Record<string, unknown>>)
          : [];

        const candidatas: Array<{ direcao: string; conteudo: string; enviado_em: string }> = [];
        for (const m of listaBruta) {
          const conteudo = texto(m["conteudo"] ?? m["texto"] ?? m["mensagem"] ?? m["content"]);
          if (!conteudo) continue;
          const dir = String(m["direcao"] ?? m["role"] ?? "lead").toLowerCase();
          candidatas.push({
            direcao: ["ana", "assistant", "saida", "agente"].includes(dir) ? "ana" : "lead",
            conteudo,
            enviado_em: texto(m["enviado_em"] ?? m["data"] ?? m["timestamp"]) ?? agora,
          });
        }
        if (candidatas.length === 0) {
          const doLead = texto(bruto["ultima_mensagem_lead"]);
          const daAna = texto(bruto["ultima_resposta_ana"]);
          if (doLead) candidatas.push({ direcao: "lead", conteudo: doLead, enviado_em: agora });
          if (daAna) candidatas.push({ direcao: "ana", conteudo: daAna, enviado_em: agora });
        }

        let salvas = 0;
        if (candidatas.length > 0) {
          const { data: recentes } = await supabaseAdmin
            .from("ana_mensagens")
            .select("direcao, conteudo")
            .eq("ticket_id", ticket)
            .order("enviado_em", { ascending: false })
            .limit(10);

          const jaExistem = new Set(
            ((recentes ?? []) as Array<{ direcao: string; conteudo: string }>).map(
              (m) => `${m.direcao}::${m.conteudo}`,
            ),
          );

          const novas = candidatas
            .filter((m) => {
              const chave = `${m.direcao}::${m.conteudo}`;
              if (jaExistem.has(chave)) return false;
              jaExistem.add(chave);
              return true;
            })
            .map((m) => ({
              atendimento_id: data?.id ?? null,
              ticket_id: ticket,
              telefone,
              direcao: m.direcao,
              conteudo: m.conteudo,
              enviado_em: m.enviado_em,
            }));

          if (novas.length > 0) {
            const { error: erroMsg } = await supabaseAdmin
              .from("ana_mensagens")
              .insert(novas as never);
            if (erroMsg) console.error("[webhook-ana] falha nas mensagens", erroMsg.message);
            else salvas = novas.length;
          }
        }

        return json({
          ok: true,
          id: data?.id,
          ticket_id: data?.ticket_id,
          status,
          mensagens_salvas: salvas,
        });
      },
    },
  },
});
