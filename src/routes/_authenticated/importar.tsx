import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { CHAVE_ATENDIMENTOS } from "@/lib/dados";
import { normalizarTelefone, telefoneBonito, telefoneValido } from "@/lib/taimi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { toast } from "sonner";
import { UploadCloud, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/importar")({
  head: () => ({
    meta: [
      { title: "Importar planilha — CRM TAIMI" },
      {
        name: "description",
        content: "Suba a planilha de leads antigos, confira o mapeamento e importe sem duplicar.",
      },
      { property: "og:title", content: "Importar planilha — CRM TAIMI" },
      {
        property: "og:description",
        content: "Importe leads antigos com mapeamento de colunas e verificação de duplicados.",
      },
    ],
  }),
  component: PaginaImportar,
});

const CAMPOS = [
  { chave: "nome", rotulo: "Nome" },
  { chave: "telefone", rotulo: "Telefone (obrigatório)" },
  { chave: "destino", rotulo: "Destino" },
  { chave: "periodo_viagem", rotulo: "Período da viagem" },
  { chave: "quantidade_pessoas", rotulo: "Quantidade de pessoas" },
  { chave: "necessidades_especificas", rotulo: "Necessidades específicas" },
  { chave: "pedido_do_lead", rotulo: "Pedido / observação" },
  { chave: "como_conheceu", rotulo: "Como conheceu" },
] as const;

type Linha = Record<string, unknown>;

function PaginaImportar() {
  const queryClient = useQueryClient();
  const [colunas, setColunas] = useState<string[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [mapa, setMapa] = useState<Record<string, string>>({});
  const [tipoPadrao, setTipoPadrao] = useState("1");
  const [importando, setImportando] = useState(false);
  const [resultado, setResultado] = useState<{
    importados: number;
    ignorados: number;
    invalidos: number;
  } | null>(null);

  async function aoEscolherArquivo(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    if (!arquivo) return;
    const buffer = await arquivo.arrayBuffer();
    const planilha = XLSX.read(buffer);
    const primeira = planilha.SheetNames[0];
    if (!primeira) return;
    const dados = XLSX.utils.sheet_to_json<Linha>(planilha.Sheets[primeira]!, { defval: "" });
    const cabecalhos = dados.length ? Object.keys(dados[0]!) : [];

    const automatico: Record<string, string> = {};
    for (const campo of CAMPOS) {
      const achado = cabecalhos.find((c) =>
        c.toLowerCase().includes(campo.chave.split("_")[0] ?? campo.chave),
      );
      if (achado) automatico[campo.chave] = achado;
    }

    setColunas(cabecalhos);
    setLinhas(dados);
    setMapa(automatico);
    setResultado(null);
  }

  async function importar() {
    const colunaTelefone = mapa["telefone"];
    if (!colunaTelefone) {
      toast.error("Escolha qual coluna tem o telefone.");
      return;
    }
    setImportando(true);

    const { data: existentes } = await supabase
      .from("ana_atendimentos")
      .select("telefone")
      .limit(5000);
    const jaTemos = new Set((existentes ?? []).map((r) => r.telefone));

    let invalidos = 0;
    let ignorados = 0;
    const registros: Record<string, unknown>[] = [];
    const vistos = new Set<string>();

    linhas.forEach((linha, indice) => {
      const telefone = normalizarTelefone(String(linha[colunaTelefone] ?? ""));
      if (!telefoneValido(telefone)) {
        invalidos += 1;
        return;
      }
      if (jaTemos.has(telefone) || vistos.has(telefone)) {
        ignorados += 1;
        return;
      }
      vistos.add(telefone);

      const registro: Record<string, unknown> = {
        ticket_id: `IMPORT-${Date.now()}-${indice}`,
        telefone,
        tipo: Number(tipoPadrao),
        canal: "importacao",
        origem_registro: "planilha",
        status_operacao: "aguardando",
      };
      for (const campo of CAMPOS) {
        if (campo.chave === "telefone") continue;
        const coluna = mapa[campo.chave];
        if (coluna && linha[coluna] !== "" && linha[coluna] != null) {
          registro[campo.chave] = String(linha[coluna]);
        }
      }
      registros.push(registro);
    });

    if (registros.length) {
      const { error } = await supabase.from("ana_atendimentos").insert(registros as never);
      if (error) {
        setImportando(false);
        toast.error(`Não foi possível importar: ${error.message}`);
        return;
      }
    }

    await queryClient.invalidateQueries({ queryKey: CHAVE_ATENDIMENTOS });
    setImportando(false);
    setResultado({ importados: registros.length, ignorados, invalidos });
    toast.success(`${registros.length} leads importados`);
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl text-primary">Importar planilha</h1>
        <p className="text-sm text-muted-foreground">
          Traga a base antiga para dentro do painel. Telefones repetidos não entram duas vezes.
        </p>
      </header>

      <section className="rounded-xl border border-dashed border-border bg-card p-8 text-center shadow-suave">
        <UploadCloud className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 text-sm text-foreground">Arquivo .xlsx, .xls ou .csv</p>
        <Input
          type="file"
          accept=".xlsx,.xls,.csv"
          onChange={aoEscolherArquivo}
          className="mx-auto mt-4 max-w-sm"
        />
      </section>

      {colunas.length > 0 ? (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-suave">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Mapear colunas ({linhas.length} linhas encontradas)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {CAMPOS.map((campo) => (
                <div key={campo.chave} className="space-y-2">
                  <Label>{campo.rotulo}</Label>
                  <Select
                    value={mapa[campo.chave] ?? "__vazio"}
                    onValueChange={(v) =>
                      setMapa((atual) => {
                        const copia = { ...atual };
                        if (v === "__vazio") delete copia[campo.chave];
                        else copia[campo.chave] = v;
                        return copia;
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Não importar" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__vazio">Não importar</SelectItem>
                      {colunas.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}

              <div className="space-y-2">
                <Label>Temperatura padrão</Label>
                <Select value={tipoPadrao} onValueChange={setTipoPadrao}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">🔥 Viajante</SelectItem>
                    <SelectItem value="2">🌤 Interessado</SelectItem>
                    <SelectItem value="1">❄️ Curioso</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button className="mt-5" onClick={importar} disabled={importando}>
              {importando ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
              Importar leads
            </Button>
          </section>

          <section className="overflow-x-auto rounded-xl border border-border bg-card shadow-suave">
            <h2 className="p-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Prévia das 5 primeiras linhas
            </h2>
            <Table>
              <TableHeader>
                <TableRow>
                  {CAMPOS.filter((c) => mapa[c.chave]).map((c) => (
                    <TableHead key={c.chave}>{c.rotulo}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {linhas.slice(0, 5).map((linha, i) => (
                  <TableRow key={i}>
                    {CAMPOS.filter((c) => mapa[c.chave]).map((c) => {
                      const bruto = String(linha[mapa[c.chave]!] ?? "");
                      return (
                        <TableCell key={c.chave} className="text-sm">
                          {c.chave === "telefone" ? telefoneBonito(bruto) : bruto || "—"}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </>
      ) : null}

      {resultado ? (
        <section className="rounded-xl border border-secondary bg-morno-soft p-5">
          <p className="text-sm text-foreground">
            <strong>{resultado.importados}</strong> leads importados ·{" "}
            <strong>{resultado.ignorados}</strong> já existiam ·{" "}
            <strong>{resultado.invalidos}</strong> com telefone inválido.
          </p>
        </section>
      ) : null}
    </div>
  );
}
