import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useAtualizarVarios, useLeads, useSessao } from "@/lib/dados";
import {
  COLUNAS,
  dataHora,
  linkWhatsapp,
  moeda,
  nomeLead,
  statusValido,
  telefoneBonito,
  temperatura,
  type Atendimento,
} from "@/lib/taimi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MessageCircle, Search, Download } from "lucide-react";

export const Route = createFileRoute("/_authenticated/leads/")({
  head: () => ({
    meta: [
      { title: "Todos os leads — CRM TAIMI" },
      {
        name: "description",
        content: "Lista completa de leads da TAIMI com busca, filtros e ações em lote.",
      },
      { property: "og:title", content: "Todos os leads — CRM TAIMI" },
      {
        property: "og:description",
        content: "Lista completa de leads da TAIMI com busca e filtros.",
      },
    ],
  }),
  component: PaginaLeads,
});

function PaginaLeads() {
  const { leads, isLoading } = useLeads();
  const atualizarVarios = useAtualizarVarios();
  const { nomeConsultor } = useSessao();

  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [tipo, setTipo] = useState("todos");
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [pagina, setPagina] = useState(0);
  const porPagina = 25;

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return leads
      .filter((lead) => {
        if (status !== "todos" && statusValido(lead.status_operacao) !== status) return false;
        if (tipo !== "todos" && String(lead.tipo ?? 1) !== tipo) return false;
        if (!termo) return true;
        return [lead.nome, lead.push_name, lead.telefone, lead.destino, lead.pedido_do_lead]
          .filter(Boolean)
          .some((campo) => String(campo).toLowerCase().includes(termo));
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [leads, busca, status, tipo]);

  const paginados = filtrados.slice(pagina * porPagina, pagina * porPagina + porPagina);
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));

  function alternar(id: string) {
    setSelecionados((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id],
    );
  }

  function exportarCsv() {
    const colunas: (keyof Atendimento)[] = [
      "created_at",
      "nome",
      "telefone",
      "tipo",
      "destino",
      "periodo_viagem",
      "quantidade_pessoas",
      "necessidades_especificas",
      "status_operacao",
      "consultor_responsavel",
      "valor_fechado",
      "motivo_perda",
    ];
    const linhas = [
      colunas.join(";"),
      ...filtrados.map((lead) =>
        colunas
          .map((c) => `"${String(lead[c] ?? "").replace(/"/g, "'").replace(/\n/g, " ")}"`)
          .join(";"),
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + linhas.join("\n")], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `leads-taimi-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-primary">Todos os leads</h1>
          <p className="text-sm text-muted-foreground">
            {filtrados.length} pessoas na base com esses filtros.
          </p>
        </div>
        <Button variant="outline" onClick={exportarCsv}>
          <Download className="size-4" /> Exportar CSV
        </Button>
      </header>

      <section className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 shadow-suave">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(0);
            }}
            placeholder="Buscar por nome, telefone, destino ou pedido"
            className="pl-9"
          />
        </div>

        <Select
          value={status}
          onValueChange={(v) => {
            setStatus(v);
            setPagina(0);
          }}
        >
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {COLUNAS.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.titulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={tipo}
          onValueChange={(v) => {
            setTipo(v);
            setPagina(0);
          }}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Temperatura" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todas</SelectItem>
            <SelectItem value="3">🔥 Viajante</SelectItem>
            <SelectItem value="2">🌤 Interessado</SelectItem>
            <SelectItem value="1">❄️ Curioso</SelectItem>
          </SelectContent>
        </Select>
      </section>

      {selecionados.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-secondary bg-morno-soft p-3">
          <span className="text-sm font-medium text-foreground">
            {selecionados.length} selecionados
          </span>
          <Button
            size="sm"
            onClick={() => {
              atualizarVarios.mutate({
                ids: selecionados,
                valores: {
                  consultor_responsavel: nomeConsultor,
                  assumido_em: new Date().toISOString(),
                  status_operacao: "em_atendimento",
                },
              });
              setSelecionados([]);
            }}
          >
            Assumir para mim
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              atualizarVarios.mutate({
                ids: selecionados,
                valores: { status_operacao: "perdido", fechou: false },
              });
              setSelecionados([]);
            }}
          >
            Marcar como perdido
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelecionados([])}>
            Limpar seleção
          </Button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-suave">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                <TableHead>Lead</TableHead>
                <TableHead>Temperatura</TableHead>
                <TableHead>Destino</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Consultora</TableHead>
                <TableHead>Entrada</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginados.map((lead) => {
                const temp = temperatura(lead.tipo);
                return (
                  <TableRow key={lead.id}>
                    <TableCell>
                      <Checkbox
                        checked={selecionados.includes(lead.id)}
                        onCheckedChange={() => alternar(lead.id)}
                        aria-label="Selecionar lead"
                      />
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/leads/$id"
                        params={{ id: lead.id }}
                        className="font-medium text-foreground hover:underline"
                      >
                        {nomeLead(lead)}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {telefoneBonito(lead.telefone)}
                        {lead.necessidades_especificas ? " · 💛" : ""}
                        {lead.nao_contatar ? " · 🔕 não contatar" : ""}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {temp.icone} {temp.nome}
                    </TableCell>
                    <TableCell className="text-sm">{lead.destino || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {COLUNAS.find((c) => c.id === statusValido(lead.status_operacao))?.titulo}
                    </TableCell>
                    <TableCell className="text-sm">{lead.consultor_responsavel || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {dataHora(lead.created_at)}
                    </TableCell>
                    <TableCell className="text-sm">{moeda(lead.valor_fechado)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild size="sm" variant="ghost">
                        <a href={linkWhatsapp(lead.telefone)} target="_blank" rel="noreferrer">
                          <MessageCircle className="size-4" />
                        </a>
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
              {paginados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-sm text-muted-foreground">
                    Nenhum lead encontrado com esses filtros.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        )}
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Página {pagina + 1} de {totalPaginas}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pagina === 0}
            onClick={() => setPagina((p) => p - 1)}
          >
            Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={pagina + 1 >= totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      </div>
    </div>
  );
}
