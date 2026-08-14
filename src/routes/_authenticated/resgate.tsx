import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useAtualizarVarios, useLeads, useSessao } from "@/lib/dados";
import {
  COLUNAS,
  dataHora,
  diasDeSilencio,
  linkWhatsapp,
  nomeLead,
  statusValido,
  telefoneBonito,
  temperatura,
  ultimaInteracao,
} from "@/lib/taimi";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageCircle, Copy, Download, BellOff } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/resgate")({
  head: () => ({
    meta: [
      { title: "Resgate de leads — CRM TAIMI" },
      {
        name: "description",
        content: "Leads esfriados há dias, com mensagem pronta para reaproximar com afeto.",
      },
      { property: "og:title", content: "Resgate de leads — CRM TAIMI" },
      {
        property: "og:description",
        content: "Leads esfriados, com mensagem pronta para reaproximar.",
      },
    ],
  }),
  component: PaginaResgate,
});

const MODELO =
  "Oi, {nome}! Aqui é da TAIMI Viagens 💛 Passei para saber se a viagem para {destino} ainda está nos seus planos. Se quiser, eu monto umas opções pensadas para o seu ritmo e as suas necessidades — sem compromisso.";

function PaginaResgate() {
  const { leads, isLoading } = useLeads();
  const atualizarVarios = useAtualizarVarios();
  const { nomeConsultor } = useSessao();

  const [minimoDias, setMinimoDias] = useState("3");
  const [destinoFiltro, setDestinoFiltro] = useState("todos");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [mensagem, setMensagem] = useState(MODELO);

  /** Base do resgate: nada encerrado, nada marcado como "não contatar". */
  const base = useMemo(
    () =>
      leads
        .filter((lead) => {
          const status = statusValido(lead.status_operacao);
          if (status === "fechado" || status === "perdido") return false;
          if (lead.nao_contatar) return false;
          return diasDeSilencio(lead) >= Number(minimoDias);
        })
        .sort((a, b) => diasDeSilencio(b) - diasDeSilencio(a)),
    [leads, minimoDias],
  );

  const destinos = useMemo(() => {
    const lista = new Set<string>();
    for (const lead of base) lista.add(lead.destino?.trim() || "__sem_destino");
    return [...lista].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [base]);

  const candidatos = useMemo(
    () =>
      destinoFiltro === "todos"
        ? base
        : base.filter((l) => (l.destino?.trim() || "__sem_destino") === destinoFiltro),
    [base, destinoFiltro],
  );

  function textoPara(lead: (typeof candidatos)[number]) {
    return mensagem
      .replace("{nome}", (lead.nome || lead.push_name || "tudo bem").split(" ")[0] ?? "")
      .replace("{destino}", lead.destino || "sua próxima viagem");
  }

  function exportarSelecao() {
    const escolhidos = candidatos.filter((l) => selecionados.includes(l.id));
    if (escolhidos.length === 0) return;
    const cabecalho = [
      "Nome",
      "Telefone",
      "Destino",
      "Etapa de origem",
      "Última interação",
      "Dias em silêncio",
    ];
    const linhas = [
      cabecalho.join(";"),
      ...escolhidos.map((lead) =>
        [
          nomeLead(lead),
          telefoneBonito(lead.telefone),
          lead.destino || "Destino a definir",
          COLUNAS.find((c) => c.id === statusValido(lead.status_operacao))?.titulo ?? "",
          dataHora(ultimaInteracao(lead)),
          String(diasDeSilencio(lead)),
        ]
          .map((v) => `"${String(v).replace(/"/g, "'").replace(/\n/g, " ")}"`)
          .join(";"),
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `resgate-taimi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${escolhidos.length} leads exportados`);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-primary">Resgate de leads</h1>
          <p className="text-sm text-muted-foreground">
            Quem conversou com a Ana e ficou em silêncio. Um retorno gentil muda a história.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={minimoDias}
            onValueChange={(v) => {
              setMinimoDias(v);
              setSelecionados([]);
            }}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Sem contato há 3+ dias</SelectItem>
              <SelectItem value="7">Sem contato há 7+ dias</SelectItem>
              <SelectItem value="15">Sem contato há 15+ dias</SelectItem>
              <SelectItem value="30">Sem contato há 30+ dias</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={destinoFiltro}
            onValueChange={(v) => {
              setDestinoFiltro(v);
              setSelecionados([]);
            }}
          >
            <SelectTrigger className="w-[220px]">
              <SelectValue placeholder="Destino" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os destinos</SelectItem>
              {destinos.map((d) => (
                <SelectItem key={d} value={d}>
                  {d === "__sem_destino" ? "Destino a definir" : d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      <section className="rounded-xl border border-border bg-card p-5 shadow-suave">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Mensagem de reaproximação
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Use <code>{"{nome}"}</code> e <code>{"{destino}"}</code> — a gente preenche para cada
          pessoa.
        </p>
        <Textarea
          rows={3}
          className="mt-3"
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
        />
      </section>

      {selecionados.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-secondary bg-morno-soft p-3">
          <span className="text-sm font-medium">{selecionados.length} selecionados</span>
          <Button
            size="sm"
            onClick={() => {
              atualizarVarios.mutate({
                ids: selecionados,
                valores: {
                  consultor_responsavel: nomeConsultor,
                  status_operacao: "em_atendimento",
                  assumido_em: new Date().toISOString(),
                },
              });
              setSelecionados([]);
            }}
          >
            Assumir e iniciar resgate
          </Button>
          <Button size="sm" variant="outline" onClick={exportarSelecao}>
            <Download className="size-4" /> Exportar seleção (CSV)
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (
                !window.confirm(
                  `Marcar ${selecionados.length} lead(s) como "não contatar"? Eles saem do resgate e podem ser liberados depois na ficha.`,
                )
              )
                return;
              atualizarVarios.mutate({
                ids: selecionados,
                valores: {
                  nao_contatar: true,
                  nao_contatar_em: new Date().toISOString(),
                  nao_contatar_por: nomeConsultor,
                },
              });
              setSelecionados([]);
              toast.success("Leads marcados como não contatar");
            }}
          >
            <BellOff className="size-4" /> Não contatar
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelecionados([])}>
            Limpar
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40 w-full" />
          ))}
        </div>
      ) : candidatos.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Nenhum lead esfriado nesse intervalo. A operação está em dia 💛
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {candidatos.map((lead) => {
            const temp = temperatura(lead.tipo);
            const texto = textoPara(lead);
            return (
              <article
                key={lead.id}
                className="rounded-xl border border-border bg-card p-4 shadow-suave"
              >
                <div className="flex items-start gap-2">
                  <Checkbox
                    checked={selecionados.includes(lead.id)}
                    onCheckedChange={() =>
                      setSelecionados((atual) =>
                        atual.includes(lead.id)
                          ? atual.filter((x) => x !== lead.id)
                          : [...atual, lead.id],
                      )
                    }
                    aria-label="Selecionar lead"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      to="/leads/$id"
                      params={{ id: lead.id }}
                      className="font-semibold text-foreground hover:underline"
                    >
                      {temp.icone} {nomeLead(lead)}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {telefoneBonito(lead.telefone)} · {lead.destino || "destino a definir"}
                    </p>
                    <p className="mt-1 text-xs font-medium text-quente-foreground">
                      {diasDeSilencio(lead)} dias em silêncio
                    </p>
                  </div>
                </div>

                <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-foreground">{texto}</p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button asChild size="sm">
                    <a
                      href={`${linkWhatsapp(lead.telefone)}?text=${encodeURIComponent(texto)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle className="size-4" /> Enviar
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(texto);
                      toast.success("Mensagem copiada");
                    }}
                  >
                    <Copy className="size-4" /> Copiar
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
