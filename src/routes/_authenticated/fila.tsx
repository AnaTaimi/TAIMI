import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useAtualizarLead, useLeads, useRealtimeAtendimentos, useSessao } from "@/lib/dados";
import {
  COLUNAS,
  MOTIVOS_PERDA,
  calcularSla,
  encerrado,
  linkWhatsapp,
  nomeLead,
  ordenarFila,
  statusValido,
  valorVendaValido,
  type Atendimento,
} from "@/lib/taimi";
import { CardLead } from "@/components/CardLead";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Keyboard } from "lucide-react";

export const Route = createFileRoute("/_authenticated/fila")({
  head: () => ({
    meta: [
      { title: "Fila de atendimento — CRM TAIMI" },
      {
        name: "description",
        content: "Kanban dos leads da Ana com cronômetro de SLA ao vivo e ações em um clique.",
      },
      { property: "og:title", content: "Fila de atendimento — CRM TAIMI" },
      {
        property: "og:description",
        content: "Kanban dos leads da Ana com cronômetro de SLA ao vivo.",
      },
    ],
  }),
  component: PaginaFila,
});

function PaginaFila() {
  const { leads, isLoading } = useLeads();
  const novos = useRealtimeAtendimentos();
  const atualizar = useAtualizarLead();
  const { nomeConsultor } = useSessao();

  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroConsultor, setFiltroConsultor] = useState("todos");
  const [filtroPeriodo, setFiltroPeriodo] = useState("30");
  const [soNecessidade, setSoNecessidade] = useState(false);
  const [soEstourado, setSoEstourado] = useState(false);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [dialogo, setDialogo] = useState<{ tipo: "fechar" | "perder"; lead: Atendimento } | null>(
    null,
  );
  const [valorFechado, setValorFechado] = useState("");
  const [destinoVenda, setDestinoVenda] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");

  function abrirFechamento(lead: Atendimento) {
    setValorFechado(lead.valor_fechado != null ? String(lead.valor_fechado) : "");
    setDestinoVenda(lead.destino ?? "");
    setDialogo({ tipo: "fechar", lead });
  }


  const consultores = useMemo(
    () => [...new Set(leads.map((l) => l.consultor_responsavel).filter(Boolean))] as string[],
    [leads],
  );

  const filtrados = useMemo(() => {
    const limite =
      filtroPeriodo === "todos"
        ? 0
        : Date.now() - Number(filtroPeriodo) * 24 * 60 * 60 * 1000;
    return leads.filter((lead) => {
      if (filtroTipo !== "todos" && String(lead.tipo ?? 1) !== filtroTipo) return false;
      if (filtroConsultor !== "todos" && lead.consultor_responsavel !== filtroConsultor)
        return false;
      if (limite && new Date(lead.created_at).getTime() < limite) return false;
      if (soNecessidade && !lead.necessidades_especificas) return false;
      if (soEstourado && !calcularSla(lead).estourado) return false;
      return true;
    });
  }, [leads, filtroTipo, filtroConsultor, filtroPeriodo, soNecessidade, soEstourado]);

  const porColuna = useMemo(() => {
    const mapa: Record<string, Atendimento[]> = {};
    for (const coluna of COLUNAS) mapa[coluna.id] = [];
    for (const lead of filtrados) mapa[statusValido(lead.status_operacao)]!.push(lead);
    for (const chave of Object.keys(mapa)) mapa[chave] = ordenarFila(mapa[chave]!);
    return mapa;
  }, [filtrados]);

  const ordemNavegacao = useMemo(
    () => COLUNAS.flatMap((c) => porColuna[c.id] ?? []),
    [porColuna],
  );

  function assumir(lead: Atendimento) {
    atualizar.mutate({
      id: lead.id,
      valores: {
        consultor_responsavel: nomeConsultor,
        assumido_em: new Date().toISOString(),
        status_operacao: "em_atendimento",
      },
    });
  }

  useEffect(() => {
    function aoTeclar(evento: KeyboardEvent) {
      const alvo = evento.target as HTMLElement | null;
      if (alvo && ["INPUT", "TEXTAREA", "SELECT"].includes(alvo.tagName)) return;
      if (!ordemNavegacao.length) return;
      const indice = ordemNavegacao.findIndex((l) => l.id === selecionado);

      if (evento.key === "ArrowDown" || evento.key === "j") {
        evento.preventDefault();
        const proximo = ordemNavegacao[Math.min(indice + 1, ordemNavegacao.length - 1)] ?? ordemNavegacao[0];
        setSelecionado(proximo!.id);
        document.querySelector(`[data-card-lead="${proximo!.id}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (evento.key === "ArrowUp" || evento.key === "k") {
        evento.preventDefault();
        const anterior = ordemNavegacao[Math.max(indice - 1, 0)] ?? ordemNavegacao[0];
        setSelecionado(anterior!.id);
        document.querySelector(`[data-card-lead="${anterior!.id}"]`)?.scrollIntoView({ block: "nearest" });
      } else if (evento.key.toLowerCase() === "a" && indice >= 0) {
        evento.preventDefault();
        assumir(ordemNavegacao[indice]!);
      } else if (evento.key.toLowerCase() === "w" && indice >= 0) {
        evento.preventDefault();
        window.open(linkWhatsapp(ordemNavegacao[indice]!.telefone), "_blank");
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  function aoSoltar(evento: DragEndEvent) {
    const destino = evento.over?.id as string | undefined;
    const leadId = evento.active.id as string;
    if (!destino) return;
    const lead = leads.find((l) => l.id === leadId);
    if (!lead || statusValido(lead.status_operacao) === destino) return;

    if (destino === "fechado") {
      abrirFechamento(lead);
      return;
    }

    if (destino === "perdido") {
      setDialogo({ tipo: "perder", lead });
      return;
    }
    const reabrindo = encerrado(lead);
    if (reabrindo) {
      const ok = window.confirm(
        `Reabrir o card de ${nomeLead(lead)}? A reabertura fica registrada em seu nome (${nomeConsultor}).`,
      );
      if (!ok) return;
    }

    atualizar.mutate({
      id: leadId,
      valores: {
        status_operacao: destino,
        ...(reabrindo
          ? {
              fechou: false,
              fechado_em: null,
              valor_fechado: null,
              motivo_perda: null,
              reaberto_em: new Date().toISOString(),
              reaberto_por: nomeConsultor,
            }
          : {}),
        ...(destino === "em_atendimento" && !lead.assumido_em
          ? { consultor_responsavel: nomeConsultor, assumido_em: new Date().toISOString() }
          : {}),
      },
    });
  }

  const valorNumerico = valorVendaValido(valorFechado);
  const podeConfirmar =
    dialogo?.tipo === "fechar"
      ? valorNumerico != null && destinoVenda.trim() !== ""
      : Boolean(motivoPerda);

  function confirmarDialogo() {
    if (!dialogo || !podeConfirmar) return;
    if (dialogo.tipo === "fechar") {
      atualizar.mutate({
        id: dialogo.lead.id,
        valores: {
          status_operacao: "fechado",
          fechou: true,
          fechado_em: new Date().toISOString(),
          valor_fechado: valorNumerico,
          destino: destinoVenda.trim(),
        },
      });
    } else {
      atualizar.mutate({
        id: dialogo.lead.id,
        valores: {
          status_operacao: "perdido",
          fechou: false,
          motivo_perda: motivoPerda,
        },
      });
    }
    setDialogo(null);
    setValorFechado("");
    setDestinoVenda("");
    setMotivoPerda("");
  }


  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-primary">Fila de atendimento</h1>
          <p className="text-sm text-muted-foreground">
            Cada card é uma família esperando resposta. Tipo 3 primeiro, sempre.
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Keyboard className="size-4" />
          ↑ ↓ navegar · A assumir · W abrir WhatsApp
        </p>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-suave">
        <Select value={filtroTipo} onValueChange={setFiltroTipo}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Temperatura" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as temperaturas</SelectItem>
            <SelectItem value="3">🔥 Viajante</SelectItem>
            <SelectItem value="2">🌤 Interessado</SelectItem>
            <SelectItem value="1">❄️ Curioso</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filtroConsultor} onValueChange={setFiltroConsultor}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Consultora" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas as consultoras</SelectItem>
            {consultores.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filtroPeriodo} onValueChange={setFiltroPeriodo}>
          <SelectTrigger className="w-[170px]">
            <SelectValue placeholder="Período" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="1">Últimas 24h</SelectItem>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="todos">Tudo</SelectItem>
          </SelectContent>
        </Select>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <Switch checked={soNecessidade} onCheckedChange={setSoNecessidade} />
          Só com necessidade específica 💛
        </label>

        <label className="flex items-center gap-2 text-sm text-foreground">
          <Switch checked={soEstourado} onCheckedChange={setSoEstourado} />
          Só SLA estourado
        </label>
      </section>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-32 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <DndContext sensors={sensors} onDragEnd={aoSoltar}>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {COLUNAS.map((coluna) => (
              <Coluna
                key={coluna.id}
                id={coluna.id}
                titulo={coluna.titulo}
                leads={porColuna[coluna.id] ?? []}
                novos={novos}
                selecionado={selecionado}
                onAssumir={assumir}
                onFechar={(lead) => abrirFechamento(lead)}
                onPerder={(lead) => setDialogo({ tipo: "perder", lead })}
              />
            ))}
          </div>
        </DndContext>
      )}

      <Dialog open={dialogo !== null} onOpenChange={(aberto) => !aberto && setDialogo(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialogo?.tipo === "fechar" ? "Marcar como fechado" : "Marcar como perdido"}
            </DialogTitle>
            <DialogDescription>
              {dialogo ? nomeLead(dialogo.lead) : ""} ·{" "}
              {dialogo?.lead.destino || "destino a definir"}
            </DialogDescription>
          </DialogHeader>

          {dialogo?.tipo === "fechar" ? (
            <div className="space-y-2">
              <Label htmlFor="destino-venda">Destino da venda</Label>
              <Input
                id="destino-venda"
                value={destinoVenda}
                onChange={(e) => setDestinoVenda(e.target.value)}
                placeholder="Ex.: Gramado, Orlando, Portugal..."
                aria-invalid={destinoVenda.trim() === ""}
                autoFocus
              />
              <Label htmlFor="valor">Valor fechado (R$)</Label>
              <Input
                id="valor"
                inputMode="decimal"
                value={valorFechado}
                onChange={(e) => setValorFechado(e.target.value)}
                placeholder="18400"
                aria-invalid={valorFechado !== "" && valorNumerico == null}
              />
              <p className="text-xs text-muted-foreground">
                {valorFechado !== "" && valorNumerico == null
                  ? "Informe um valor maior que zero."
                  : "Confirme o destino e informe somente números positivos."}
              </p>
            </div>

          ) : (
            <div className="space-y-2">
              <Label htmlFor="motivo">Motivo da perda</Label>
              <Select value={motivoPerda} onValueChange={setMotivoPerda}>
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
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogo(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmarDialogo} disabled={!podeConfirmar}>
              Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Coluna({
  id,
  titulo,
  leads,
  novos,
  selecionado,
  onAssumir,
  onFechar,
  onPerder,
}: {
  id: string;
  titulo: string;
  leads: Atendimento[];
  novos: string[];
  selecionado: string | null;
  onAssumir: (lead: Atendimento) => void;
  onFechar: (lead: Atendimento) => void;
  onPerder: (lead: Atendimento) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <section
      ref={setNodeRef}
      className={`flex min-h-40 flex-col gap-3 rounded-xl border p-3 transition-colors ${
        isOver ? "border-secondary bg-morno-soft" : "border-border bg-muted/40"
      }`}
    >
      <header className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-primary">{titulo}</h2>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs text-muted-foreground">
          {leads.length}
        </span>
      </header>

      {leads.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
          Nada por aqui agora. Arraste um card para esta etapa quando o atendimento avançar.
        </p>
      ) : (
        leads.map((lead) => (
          <CardLead
            key={lead.id}
            lead={lead}
            novo={novos.includes(lead.id)}
            selecionado={selecionado === lead.id}
            onAssumir={onAssumir}
            onFechar={onFechar}
            onPerder={onPerder}
          />
        ))
      )}
    </section>
  );
}
