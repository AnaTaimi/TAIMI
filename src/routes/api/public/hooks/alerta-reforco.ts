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

const PAINEL = "https://brand-guide-builder-00.lovable.app";

const TIPOS: Record<number, { icone: string; nome: string }> = {
  1: { icone: "❄️", nome: "CURIOSO" },
  2: { icone: "🌤", nome: "INTERESSADO" },
  3: { icone: "🔥", nome: "VIAJANTE" },
};

export const Route = createFileRoute("/api/public/hooks/alerta-reforco")({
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
        request.headers.forEach((valor, nome) => {
          if (nome.toLowerCase() === "cookie") return;
          candidatos.push(limpar(valor));
          candidatos.push(limpar(valor.replace(/^Bearer\s+/i, "")));
          candidatos.push(limpar(nome));
        });
        for (const [, valor] of url.searchParams.entries()) candidatos.push(limpar(valor));
        if (!candidatos.includes(esperado)) return json({ error: "Token inválido" }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const limite = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        const { data, error } = await supabaseAdmin
          .from("ana_atendimentos")
          .select(
            "id, ticket_id, nome, push_name, telefone, tipo, destino, periodo_viagem, quantidade_pessoas, necessidades_especificas, created_at",
          )
          .eq("status_operacao", "aguardando")
          .is("assumido_em", null)
          .is("alerta_reforco_em", null)
          .lte("created_at", limite)
          .order("created_at", { ascending: true })
          .limit(20);

        if (error) return json({ error: error.message }, 500);

        const pendentes = data ?? [];
        if (pendentes.length === 0) return json({ ok: true, alertas: [] });

        const agora = new Date().toISOString();
        const { error: erroUpdate } = await supabaseAdmin
          .from("ana_atendimentos")
          .update({ alerta_reforco_em: agora })
          .in(
            "id",
            pendentes.map((l) => l.id),
          );
        if (erroUpdate) return json({ error: erroUpdate.message }, 500);

        const alertas = pendentes.map((l) => {
          const t = TIPOS[l.tipo ?? 1] ?? TIPOS[1]!;
          const nome = l.nome || l.push_name || l.telefone;
          const minutos = Math.max(
            5,
            Math.round((Date.now() - new Date(l.created_at).getTime()) / 60000),
          );
          const mensagem =
            `⏰ *LEMBRETE — LEAD AINDA NÃO ASSUMIDO*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `${t.icone} *Tipo ${l.tipo ?? 1} — ${t.nome}*\n` +
            `📋 Ticket: ${l.ticket_id}\n` +
            `🕒 Aguardando há ${minutos} min\n\n` +
            `👤 *Nome:* ${nome}\n` +
            `📱 *WhatsApp:* ${l.telefone}\n` +
            `📍 *Destino:* ${l.destino || "não informado"}\n` +
            `🗓 *Período:* ${l.periodo_viagem || "não informado"}\n` +
            `👨‍👩‍👧 *Pessoas:* ${l.quantidade_pessoas || "não informado"}\n` +
            (l.necessidades_especificas
              ? `💛 *Atenção especial:* ${l.necessidades_especificas}\n`
              : "") +
            `\n🔗 *Abrir o card no painel*\n${PAINEL}/l/${l.telefone}\n` +
            `\n_Lembrete único — nenhum outro aviso será enviado para este lead._`;

          return {
            id: l.id,
            ticket_id: l.ticket_id,
            telefone: l.telefone,
            remote_jid: `${l.telefone}@s.whatsapp.net`,
            link_card: `${PAINEL}/l/${l.telefone}`,
            mensagem,
          };
        });

        return json({ ok: true, total: alertas.length, alertas });
      },
    },
  },
});
