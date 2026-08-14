import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useAtendimentos } from "@/lib/dados";
import {
  calcularSla,
  duracao,
  leadsAtuais,
  moeda,
  numero,
  percentual,
  statusValido,
  temperatura,
  TEMPERATURAS,
} from "@/lib/taimi";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Relatórios — CRM TAIMI" },
      {
        name: "description",
        content: "Indicadores de volume, temperatura, SLA e conversão dos leads da TAIMI.",
      },
      { property: "og:title", content: "Relatórios — CRM TAIMI" },
      {
        property: "og:description",
        content: "Volume, temperatura, SLA e conversão dos leads da TAIMI.",
      },
    ],
  }),
  component: PaginaDashboard,
});

function PaginaDashboard() {
  const { data, isLoading } = useAtendimentos();
  const [periodo, setPeriodo] = useState("30");

  const metricas = useMemo(() => {
    const registros = data ?? [];
    const limite =
      periodo === "todos" ? 0 : Date.now() - Number(periodo) * 24 * 60 * 60 * 1000;
    const janela = registros.filter(
      (r) => !limite || new Date(r.created_at).getTime() >= limite,
    );
    const leads = leadsAtuais(janela);

    const porTipo = [3, 2, 1].map((tipo) => ({
      nome: `${TEMPERATURAS[tipo as 1 | 2 | 3].icone} ${TEMPERATURAS[tipo as 1 | 2 | 3].nome}`,
      valor: leads.filter((l) => (l.tipo ?? 1) === tipo).length,
      cor: TEMPERATURAS[tipo as 1 | 2 | 3].cor,
    }));

    const porDia = new Map<string, number>();
    for (const lead of leads) {
      const dia = lead.created_at.slice(0, 10);
      porDia.set(dia, (porDia.get(dia) ?? 0) + 1);
    }
    const serieDias = [...porDia.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([dia, valor]) => ({
        dia: dia.slice(8, 10) + "/" + dia.slice(5, 7),
        valor,
      }));

    const porHora = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, valor: 0 }));
    for (const lead of leads) {
      const h = new Date(lead.created_at).getHours();
      porHora[h]!.valor += 1;
    }

    const assumidos = leads.filter((l) => l.assumido_em);
    const tempoMedio = assumidos.length
      ? Math.round(
          assumidos.reduce((soma, l) => soma + calcularSla(l).decorridos, 0) / assumidos.length,
        )
      : 0;

    const comSla = leads.filter((l) => temperatura(l.tipo).sla != null);
    const dentroSla = comSla.filter((l) => !calcularSla(l).estourado).length;

    // Receita conta pela DATA DA VENDA (fechado_em), não pela entrada do lead.
    const todosLeads = leadsAtuais(registros);
    const dataVenda = (l: (typeof todosLeads)[number]) =>
      new Date(l.fechado_em ?? l.created_at).getTime();
    const vendas = todosLeads.filter((l) => l.fechou && (!limite || dataVenda(l) >= limite));
    const receita = vendas.reduce((soma, l) => soma + (l.valor_fechado ?? 0), 0);

    const agora = new Date();
    const inicioMes = new Date(agora.getFullYear(), agora.getMonth(), 1).getTime();
    const vendasMesLista = todosLeads.filter((l) => l.fechou && dataVenda(l) >= inicioMes);
    const receitaMes = vendasMesLista.reduce((soma, l) => soma + (l.valor_fechado ?? 0), 0);

    const fechadosDaJanela = leads.filter((l) => l.fechou);

    const perdas = new Map<string, number>();
    for (const l of leads.filter((l) => statusValido(l.status_operacao) === "perdido")) {
      const motivo = l.motivo_perda || "Não informado";
      perdas.set(motivo, (perdas.get(motivo) ?? 0) + 1);
    }

    const consultoras = new Map<string, { total: number; fechados: number; receita: number }>();
    for (const l of leads) {
      const nome = l.consultor_responsavel;
      if (!nome) continue;
      const atual = consultoras.get(nome) ?? { total: 0, fechados: 0, receita: 0 };
      atual.total += 1;
      consultoras.set(nome, atual);
    }
    for (const l of vendas) {
      const nome = l.consultor_responsavel;
      if (!nome) continue;
      const atual = consultoras.get(nome) ?? { total: 0, fechados: 0, receita: 0 };
      atual.fechados += 1;
      atual.receita += l.valor_fechado ?? 0;
      consultoras.set(nome, atual);
    }

    return {
      total: leads.length,
      porTipo,
      serieDias,
      porHora,
      tempoMedio,
      taxaSla: comSla.length ? dentroSla / comSla.length : 1,
      conversao: leads.length ? fechadosDaJanela.length / leads.length : 0,
      fechados: vendas.length,
      receita,
      receitaMes,
      vendasMes: vendasMesLista.length,
      ticket: vendas.length ? receita / vendas.length : 0,
      perdas: [...perdas.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([motivo, valor]) => ({ motivo, valor })),
      consultoras: [...consultoras.entries()].sort((a, b) => b[1].receita - a[1].receita),
      comNecessidade: leads.filter((l) => l.necessidades_especificas).length,
    };

  }, [data, periodo]);

  if (isLoading) {
    return (
      <div className="grid gap-4 md:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl text-primary">Relatórios</h1>
          <p className="text-sm text-muted-foreground">
            Como a operação está cuidando de quem chega até a Ana.
          </p>
        </div>
        <Select value={periodo} onValueChange={setPeriodo}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">Últimos 7 dias</SelectItem>
            <SelectItem value="30">Últimos 30 dias</SelectItem>
            <SelectItem value="90">Últimos 90 dias</SelectItem>
            <SelectItem value="todos">Tudo</SelectItem>
          </SelectContent>
        </Select>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi rotulo="Leads no período" valor={numero(metricas.total)} />
        <Kpi rotulo="Tempo médio de resposta" valor={duracao(metricas.tempoMedio)} />
        <Kpi rotulo="Dentro do SLA" valor={percentual(metricas.taxaSla)} />
        <Kpi rotulo="Taxa de conversão" valor={percentual(metricas.conversao)} />
        <Kpi rotulo="Viagens fechadas" valor={numero(metricas.fechados)} />
        <Kpi rotulo="Receita (por data da venda)" valor={moeda(metricas.receita)} />
        <Kpi
          rotulo={`Vendas do mês (${numero(metricas.vendasMes)})`}
          valor={moeda(metricas.receitaMes)}
        />
        <Kpi rotulo="Ticket médio" valor={moeda(metricas.ticket)} />

        <Kpi
          rotulo="Com necessidade específica 💛"
          valor={numero(metricas.comNecessidade)}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Painel titulo="Leads por dia">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={metricas.serieDias}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="dia" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="valor" stroke="var(--primary)" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </Painel>

        <Painel titulo="Distribuição por temperatura">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie
                data={metricas.porTipo}
                dataKey="valor"
                nameKey="nome"
                innerRadius={60}
                outerRadius={95}
                paddingAngle={3}
              >
                {metricas.porTipo.map((fatia) => (
                  <Cell key={fatia.nome} fill={fatia.cor} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <ul className="mt-2 flex flex-wrap justify-center gap-4 text-sm text-muted-foreground">
            {metricas.porTipo.map((fatia) => (
              <li key={fatia.nome}>
                {fatia.nome}: <strong className="text-foreground">{fatia.valor}</strong>
              </li>
            ))}
          </ul>
        </Painel>

        <Painel titulo="Horários de maior movimento">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={metricas.porHora}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="hora" tick={{ fontSize: 10 }} interval={1} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="valor" fill="var(--secondary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Painel>

        <Painel titulo="Motivos de perda">
          {metricas.perdas.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nenhuma perda registrada no período.
            </p>
          ) : (
            <ul className="space-y-2">
              {metricas.perdas.map((p) => (
                <li key={p.motivo} className="flex items-center justify-between text-sm">
                  <span className="text-foreground">{p.motivo}</span>
                  <span className="text-muted-foreground">{p.valor}</span>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      <Painel titulo="Desempenho por consultora">
        {metricas.consultoras.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Ninguém assumiu leads nesse período ainda.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="pb-2">Consultora</th>
                  <th className="pb-2">Leads</th>
                  <th className="pb-2">Fechados</th>
                  <th className="pb-2">Conversão</th>
                  <th className="pb-2">Receita</th>
                </tr>
              </thead>
              <tbody>
                {metricas.consultoras.map(([nome, dados]) => (
                  <tr key={nome} className="border-t border-border">
                    <td className="py-2 font-medium text-foreground">{nome}</td>
                    <td className="py-2">{dados.total}</td>
                    <td className="py-2">{dados.fechados}</td>
                    <td className="py-2">{percentual(dados.fechados / dados.total)}</td>
                    <td className="py-2">{moeda(dados.receita)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Painel>
    </div>
  );
}

function Kpi({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-suave">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{rotulo}</p>
      <p className="mt-1 font-display text-2xl text-primary">{valor}</p>
    </div>
  );
}

function Painel({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-suave">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
        {titulo}
      </h2>
      {children}
    </section>
  );
}
