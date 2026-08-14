import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useAtendimentos, useAtualizarLead, useMensagens, useSessao } from "@/lib/dados";
import {
  COLUNAS,
  MOTIVOS_PERDA,
  dataHora,
  encerrado,
  linkWhatsapp,
  moeda,
  motivoValido,
  nomeLead,
  statusValido,
  telefoneBonito,
  temperatura,
  ultimaInteracao,
  valorVendaValido,
} from "@/lib/taimi";
import { SlaBadge } from "@/components/SlaBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ArrowLeft, MessageCircle, BellOff } from "lucide-react";

export const Route = createFileRoute("/_authenticated/leads/$id")({
  head: () => ({
    meta: [
      { title: "Ficha do lead — CRM TAIMI" },
      {
        name: "description",
        content: "Histórico da conversa com a Ana, dados da viagem e ações da consultora.",
      },
      { property: "og:title", content: "Ficha do lead — CRM TAIMI" },
      {
        property: "og:description",
        content: "Histórico da conversa com a Ana e dados da viagem.",
      },
    ],
  }),
  component: PaginaLead,
});

function PaginaLead() {
  const { id } = Route.useParams();
  const { data, isLoading } = useAtendimentos();
  const atualizar = useAtualizarLead();
  const lead0 = data?.find((l) => l.id === id);
  const mensagens = useMensagens(lead0?.telefone);
  const { nomeConsultor } = useSessao();

  const lead = data?.find((l) => l.id === id);
  const historico = useMemo(
    () =>
      (data ?? [])
        .filter((l) => lead && l.telefone === lead.telefone)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [data, lead],
  );

  const [confirmarNaoContatar, setConfirmarNaoContatar] = useState(false);
  const [observacoes, setObservacoes] = useState("");
  const [valor, setValor] = useState("");
  const [motivo, setMotivo] = useState("");
  const [destinoVenda, setDestinoVenda] = useState("");

  useEffect(() => {
    if (!lead) return;
    setObservacoes(lead.observacoes_consultor ?? "");
    setValor(lead.valor_fechado != null ? String(lead.valor_fechado) : "");
    setMotivo(motivoValido(lead.motivo_perda));
    setDestinoVenda(lead.destino ?? "");
  }, [lead?.id]);


  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="rounded-xl border border-border bg-card p-10 text-center">
        <p className="text-foreground">Não encontramos esse lead.</p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/leads">Voltar para a lista</Link>
        </Button>
      </div>
    );
  }

  const temp = temperatura(lead.tipo);

  return (
    <div className="space-y-5">
      <Link
        to="/leads"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Todos os leads
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-border bg-card p-5 shadow-suave">
        <div>
          <h1 className="flex items-center gap-2 text-2xl text-primary">
            <span>{temp.icone}</span>
            {nomeLead(lead)}
            {lead.necessidades_especificas ? <span title="Atenção especial">💛</span> : null}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {telefoneBonito(lead.telefone)} · entrou em {dataHora(lead.created_at)} ·{" "}
            {lead.canal || "WhatsApp"}
          </p>
          <p className="text-sm text-muted-foreground">
            Última interação em {dataHora(ultimaInteracao(lead))}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <SlaBadge lead={lead} />
            <span className={`rounded-full border px-2 py-0.5 text-xs ${temp.classe}`}>
              {temp.rotulo}
            </span>
            {lead.nao_contatar ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                title={`Marcado por ${lead.nao_contatar_por ?? "—"} em ${dataHora(lead.nao_contatar_em)}`}
              >
                <BellOff className="size-3" /> Não contatar
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={statusValido(lead.status_operacao)}
            onValueChange={(v) => atualizar.mutate({ id: lead.id, valores: { status_operacao: v } })}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COLUNAS.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.titulo}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {!lead.assumido_em ? (
            <Button
              onClick={() =>
                atualizar.mutate({
                  id: lead.id,
                  valores: {
                    consultor_responsavel: nomeConsultor,
                    assumido_em: new Date().toISOString(),
                    status_operacao: "em_atendimento",
                  },
                })
              }
            >
              Assumir atendimento
            </Button>
          ) : null}

          <Button asChild variant="outline">
            <a href={linkWhatsapp(lead.telefone)} target="_blank" rel="noreferrer">
              <MessageCircle className="size-4" /> Abrir WhatsApp
            </a>
          </Button>

          <Button
            variant={lead.nao_contatar ? "secondary" : "outline"}
            onClick={() => {
              if (lead.nao_contatar) {
                atualizar.mutate({
                  id: lead.id,
                  valores: { nao_contatar: false, nao_contatar_em: null, nao_contatar_por: null },
                });
                return;
              }
              setConfirmarNaoContatar(true);
            }}
          >
            <BellOff className="size-4" />
            {lead.nao_contatar ? "Liberar contato" : "Não contatar"}
          </Button>

          <AlertDialog open={confirmarNaoContatar} onOpenChange={setConfirmarNaoContatar}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Marcar {nomeLead(lead)} como “não contatar”?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  A pessoa sai da lista de resgate e o registro fica em nome de {nomeConsultor}.
                  Você pode liberar o contato depois, aqui mesmo na ficha.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    atualizar.mutate({
                      id: lead.id,
                      valores: {
                        nao_contatar: true,
                        nao_contatar_em: new Date().toISOString(),
                        nao_contatar_por: nomeConsultor,
                      },
                    })
                  }
                >
                  Marcar não contatar
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="space-y-5 lg:col-span-2">
          <Bloco titulo="O que a família quer">
            <Dado rotulo="Pedido" valor={lead.pedido_do_lead} />
            <Dado rotulo="Destino" valor={lead.destino} />
            <Dado rotulo="Saindo de" valor={lead.origem} />
            <Dado rotulo="Quando" valor={lead.periodo_viagem} />
            <Dado rotulo="Flexibilidade" valor={lead.flexibilidade_data} />
            <Dado rotulo="Quantas pessoas" valor={lead.quantidade_pessoas} />
            <Dado rotulo="Crianças" valor={lead.criancas} />
            <Dado rotulo="Serviço" valor={lead.servico} />
            <Dado rotulo="Quer sugestões" valor={lead.quer_sugestoes} />
            <Dado rotulo="Como conheceu" valor={lead.como_conheceu} />
          </Bloco>

          {lead.necessidades_especificas ? (
            <div className="rounded-xl border border-secondary bg-morno-soft p-5">
              <h2 className="text-sm font-semibold text-primary">
                💛 Cuidados que essa viagem exige
              </h2>
              <p className="mt-2 text-sm text-foreground">{lead.necessidades_especificas}</p>
            </div>
          ) : null}

          <Bloco titulo="Conversa com a Ana">
            <Dado rotulo="Resumo" valor={lead.resumo_conversa} />
            <Dado rotulo="Onde parou" valor={lead.onde_parou} />
            <Dado rotulo="Última mensagem do lead" valor={lead.ultima_mensagem_lead} />
            <Dado rotulo="Última resposta da Ana" valor={lead.ultima_resposta_ana} />
            <Dado rotulo="Motivo do alerta" valor={lead.motivo_alerta} />
          </Bloco>

          <Bloco titulo="Histórico de mensagens do WhatsApp">
            <div className="col-span-full space-y-3">
              {mensagens.isLoading ? (
                <Skeleton className="h-20 w-full" />
              ) : (mensagens.data ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nenhuma mensagem registrada ainda para este número.
                </p>
              ) : (
                (mensagens.data ?? []).map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.direcao === "ana"
                        ? "ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-morno-soft p-3 text-sm"
                        : "mr-auto max-w-[85%] rounded-2xl rounded-bl-sm border border-border bg-background p-3 text-sm"
                    }
                  >
                    <p className="text-xs font-medium text-muted-foreground">
                      {m.direcao === "ana" ? "Ana" : nomeLead(lead)} · {dataHora(m.enviado_em)}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-foreground">{m.conteudo}</p>
                  </div>
                ))
              )}
            </div>
          </Bloco>


          <Bloco titulo="Histórico de interações">
            <ul className="col-span-full space-y-3">
              {historico.map((registro) => (
                <li
                  key={registro.id}
                  className="rounded-lg border border-border bg-background p-3 text-sm"
                >
                  <p className="text-xs text-muted-foreground">
                    {dataHora(registro.created_at)} · {temperatura(registro.tipo).rotulo} ·{" "}
                    {registro.resultado || "sem resultado registrado"}
                  </p>
                  <p className="mt-1 text-foreground">
                    {registro.resumo_conversa || registro.pedido_do_lead || "Sem resumo."}
                  </p>
                </li>
              ))}
            </ul>
          </Bloco>
        </section>

        <aside className="space-y-5">
          <Bloco titulo="Registro da consultora" colunaUnica>
            <div className="space-y-2">
              <Label htmlFor="obs">Observações</Label>
              <Textarea
                id="obs"
                rows={5}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="O que foi combinado, preferências da família, próximos passos..."
              />
              <Button
                size="sm"
                onClick={() =>
                  atualizar.mutate({
                    id: lead.id,
                    valores: { observacoes_consultor: observacoes },
                  })
                }
              >
                Salvar observações
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="destino-venda">Destino da venda</Label>
              <Input
                id="destino-venda"
                value={destinoVenda}
                onChange={(e) => setDestinoVenda(e.target.value)}
                placeholder="Ex.: Gramado, Orlando, Portugal..."
                aria-invalid={destinoVenda.trim() === ""}
              />
              <Label htmlFor="valor">Valor fechado (R$)</Label>
              <Input
                id="valor"
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                aria-invalid={valor !== "" && valorVendaValido(valor) == null}
              />
              <p className="text-xs text-muted-foreground">
                Confirme o destino e informe apenas números positivos.
              </p>
              <Button
                size="sm"
                variant="secondary"
                disabled={valorVendaValido(valor) == null || destinoVenda.trim() === ""}
                onClick={() =>
                  atualizar.mutate({
                    id: lead.id,
                    valores: {
                      status_operacao: "fechado",
                      fechou: true,
                      fechado_em: new Date().toISOString(),
                      valor_fechado: valorVendaValido(valor),
                      destino: destinoVenda.trim(),
                    },
                  })
                }
              >
                Marcar como fechado
              </Button>
            </div>



            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo da perda</Label>
              <Select value={motivo} onValueChange={setMotivo}>
                <SelectTrigger id="motivo">
                  <SelectValue placeholder="Escolha o motivo" />
                </SelectTrigger>
                <SelectContent>
                  {MOTIVOS_PERDA.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                disabled={!motivo}
                onClick={() =>
                  atualizar.mutate({
                    id: lead.id,
                    valores: {
                      status_operacao: "perdido",
                      fechou: false,
                      motivo_perda: motivo,
                    },
                  })
                }
              >
                Marcar como perdido
              </Button>
            </div>

            {encerrado(lead) ? (
              <div className="space-y-2 rounded-lg border border-dashed border-border p-3">
                <p className="text-xs text-muted-foreground">
                  Card encerrado — o prazo parou de contar. Reabrir volta o atendimento para a fila
                  e fica registrado em seu nome.
                </p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    const ok = window.confirm(
                      `Reabrir o card de ${nomeLead(lead)}? A reabertura será registrada em nome de ${nomeConsultor}.`,
                    );
                    if (!ok) return;
                    atualizar.mutate({
                      id: lead.id,
                      valores: {
                        status_operacao: lead.assumido_em ? "em_atendimento" : "aguardando",
                        fechou: false,
                        fechado_em: null,
                        valor_fechado: null,
                        motivo_perda: null,
                        reaberto_em: new Date().toISOString(),
                        reaberto_por: nomeConsultor,
                      },
                    });
                    setValor("");
                    setMotivo("");
                  }}
                >
                  Reabrir card
                </Button>
              </div>
            ) : null}
          </Bloco>

          <Bloco titulo="Status atual" colunaUnica>
            <Dado rotulo="Consultora" valor={lead.consultor_responsavel} />
            <Dado rotulo="Assumido em" valor={lead.assumido_em ? dataHora(lead.assumido_em) : null} />
            <Dado rotulo="Fechado em" valor={lead.fechado_em ? dataHora(lead.fechado_em) : null} />
            <Dado rotulo="Valor" valor={lead.valor_fechado != null ? moeda(lead.valor_fechado) : null} />
            <Dado rotulo="Motivo da perda" valor={lead.motivo_perda} />
            <Dado
              rotulo="Reaberto por"
              valor={
                lead.reaberto_por
                  ? `${lead.reaberto_por} · ${dataHora(lead.reaberto_em)}`
                  : null
              }
            />
            <Dado rotulo="Ticket" valor={lead.ticket_id} />
          </Bloco>
        </aside>
      </div>
    </div>
  );
}

function Bloco({
  titulo,
  children,
  colunaUnica,
}: {
  titulo: string;
  children: React.ReactNode;
  colunaUnica?: boolean;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-suave">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </h2>
      <div className={colunaUnica ? "space-y-5" : "grid gap-4 sm:grid-cols-2"}>{children}</div>
    </section>
  );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="text-sm text-foreground">{valor || "—"}</p>
    </div>
  );
}
