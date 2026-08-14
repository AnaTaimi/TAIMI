export type Atendimento = {
  id: string;
  ticket_id: string;
  created_at: string;
  hora_local: string | null;
  canal: string | null;
  agente: string | null;
  versao_agente: string | null;
  instance: string | null;
  nome: string | null;
  telefone: string;
  push_name: string | null;
  tipo: number | null;
  tipo_nome: string | null;
  destino: string | null;
  origem: string | null;
  periodo_viagem: string | null;
  flexibilidade_data: string | null;
  quantidade_pessoas: string | null;
  criancas: string | null;
  necessidades_especificas: string | null;
  servico: string | null;
  quer_sugestoes: string | null;
  como_conheceu: string | null;
  pediu_preco: boolean | null;
  pedido_do_lead: string | null;
  onde_parou: string | null;
  motivo_alerta: string | null;
  resumo_conversa: string | null;
  ultima_mensagem_lead: string | null;
  ultima_resposta_ana: string | null;
  mensagens_agrupadas: number | null;
  resultado: string | null;
  status_operacao: string | null;
  sla_minutos: number | null;
  alertou_consultor: boolean | null;
  dentro_horario_comercial: boolean | null;
  origem_registro: string | null;
  consultor_responsavel: string | null;
  assumido_em: string | null;
  primeiro_contato_em: string | null;
  fechou: boolean | null;
  fechado_em: string | null;
  valor_fechado: number | null;
  motivo_perda: string | null;
  observacoes_consultor: string | null;
  reaberto_em?: string | null;
  reaberto_por?: string | null;
  ultima_interacao_em?: string | null;
  nao_contatar?: boolean | null;
  nao_contatar_em?: string | null;
  nao_contatar_por?: string | null;
};

/** Lista fechada de motivos de perda — mantém o agrupamento do painel consistente. */
export const MOTIVOS_PERDA = [
  "Preço acima do orçamento",
  "Adiou a viagem",
  "Fechou com concorrente",
  "Sem retorno do lead",
  "Destino/serviço indisponível",
  "Contato equivocado",
  "Outro motivo",
] as const;

export type MotivoPerda = (typeof MOTIVOS_PERDA)[number];

/** Converte texto livre antigo em um item da lista fechada. */
export function motivoValido(valor: string | null | undefined): MotivoPerda | "" {
  return (MOTIVOS_PERDA as readonly string[]).includes(valor ?? "")
    ? (valor as MotivoPerda)
    : "";
}

/** Aceita apenas número positivo como valor de venda. */
export function valorVendaValido(bruto: string): number | null {
  const limpo = bruto.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  const numero = Number(limpo);
  if (!limpo || !Number.isFinite(numero) || numero <= 0) return null;
  return numero;
}

/** Cards encerrados não têm mais prazo correndo. */
export function encerrado(lead: Atendimento): boolean {
  return lead.status_operacao === "fechado" || lead.status_operacao === "perdido";
}

export const TEMPERATURAS = {
  3: {
    tipo: 3,
    icone: "🔥",
    nome: "Viajante",
    rotulo: "Tipo 3 — Viajante",
    sla: 15,
    classe: "bg-quente-soft text-quente-foreground border-quente/40",
    ponto: "bg-quente",
    cor: "var(--quente)",
  },
  2: {
    tipo: 2,
    icone: "🌤",
    nome: "Interessado",
    rotulo: "Tipo 2 — Interessado",
    sla: 120,
    classe: "bg-morno-soft text-morno-foreground border-morno/40",
    ponto: "bg-morno",
    cor: "var(--morno)",
  },
  1: {
    tipo: 1,
    icone: "❄️",
    nome: "Curioso",
    rotulo: "Tipo 1 — Curioso",
    sla: null as number | null,
    classe: "bg-frio-soft text-frio-foreground border-frio/40",
    ponto: "bg-frio",
    cor: "var(--frio)",
  },
} as const;

export type TemperaturaInfo = (typeof TEMPERATURAS)[keyof typeof TEMPERATURAS];

export function temperatura(tipo: number | null | undefined): TemperaturaInfo {
  if (tipo === 3) return TEMPERATURAS[3];
  if (tipo === 2) return TEMPERATURAS[2];
  return TEMPERATURAS[1];
}

export const COLUNAS = [
  { id: "com_ana", titulo: "Em conversa com a Ana" },
  { id: "aguardando", titulo: "Aguardando consultor" },
  { id: "em_atendimento", titulo: "Em atendimento" },
  { id: "proposta", titulo: "Proposta enviada" },
  { id: "fechado", titulo: "Fechado" },
  { id: "perdido", titulo: "Perdido" },
] as const;

export type ColunaId = (typeof COLUNAS)[number]["id"];

export function statusValido(status: string | null | undefined): ColunaId {
  const encontrado = COLUNAS.find((c) => c.id === status);
  return (encontrado?.id ?? "aguardando") as ColunaId;
}

export function slaMinutos(lead: Atendimento): number | null {
  if (lead.sla_minutos != null) return lead.sla_minutos;
  return temperatura(lead.tipo).sla;
}

export type EstadoSla = {
  prazo: number | null;
  decorridos: number;
  restantes: number | null;
  estourado: boolean;
  parado: boolean;
  texto: string;
};

export function calcularSla(lead: Atendimento, agora: number = Date.now()): EstadoSla {
  const inicio = new Date(lead.created_at).getTime();
  const fechado = encerrado(lead);
  const marco = lead.assumido_em ?? (fechado ? lead.fechado_em : null);
  const fim = marco ? new Date(marco).getTime() : agora;
  const decorridos = Math.max(0, Math.floor((fim - inicio) / 60000));
  const prazo = slaMinutos(lead);
  const parado = Boolean(lead.assumido_em) || fechado;

  if (fechado) {
    return {
      prazo,
      decorridos,
      restantes: null,
      estourado: false,
      parado: true,
      texto: lead.status_operacao === "fechado" ? "venda fechada" : "encerrado",
    };
  }


  if (prazo == null) {
    return {
      prazo: null,
      decorridos,
      restantes: null,
      estourado: false,
      parado,
      texto: `${duracao(decorridos)} na base`,
    };
  }

  const restantes = prazo - decorridos;
  const estourado = restantes < 0 && !parado;
  return {
    prazo,
    decorridos,
    restantes,
    estourado,
    parado,
    texto: parado
      ? `assumido em ${duracao(decorridos)}`
      : estourado
        ? `atrasado ${duracao(-restantes)}`
        : `${duracao(restantes)} de prazo`,
  };
}

export function duracao(minutos: number): string {
  if (minutos < 1) return "menos de 1 min";
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) {
    const resto = minutos % 60;
    return resto ? `${horas}h ${resto}min` : `${horas}h`;
  }
  const dias = Math.floor(horas / 24);
  const restoH = horas % 24;
  return restoH ? `${dias}d ${restoH}h` : `${dias}d`;
}

const fmtData = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const fmtDataCurta = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });
const fmtMoeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmtNumero = new Intl.NumberFormat("pt-BR");

export function dataHora(valor: string | null | undefined): string {
  if (!valor) return "—";
  return fmtData.format(new Date(valor));
}

export function dataCurta(valor: string | null | undefined): string {
  if (!valor) return "—";
  return fmtDataCurta.format(new Date(valor));
}

export function moeda(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return fmtMoeda.format(valor);
}

export function numero(valor: number): string {
  return fmtNumero.format(valor);
}

export function percentual(valor: number): string {
  return `${(valor * 100).toFixed(1).replace(".", ",")}%`;
}

export function normalizarTelefone(bruto: string): string {
  const digitos = (bruto ?? "").replace(/\D/g, "");
  if (!digitos) return "";
  const semZeros = digitos.replace(/^0+/, "");
  if (semZeros.startsWith("55") && semZeros.length >= 12) return semZeros;
  if (semZeros.length === 10 || semZeros.length === 11) return `55${semZeros}`;
  return semZeros;
}

export function telefoneValido(normalizado: string): boolean {
  return /^55\d{10,11}$/.test(normalizado);
}

export function telefoneBonito(bruto: string | null | undefined): string {
  const t = normalizarTelefone(bruto ?? "");
  if (!telefoneValido(t)) return bruto ?? "—";
  const ddd = t.slice(2, 4);
  const resto = t.slice(4);
  return resto.length === 9
    ? `(${ddd}) ${resto.slice(0, 5)}-${resto.slice(5)}`
    : `(${ddd}) ${resto.slice(0, 4)}-${resto.slice(4)}`;
}

export function linkWhatsapp(telefone: string | null | undefined): string {
  return `https://wa.me/${normalizarTelefone(telefone ?? "")}`;
}

export function nomeLead(lead: Atendimento): string {
  return lead.nome || lead.push_name || telefoneBonito(lead.telefone);
}

export function leadsAtuais(registros: Atendimento[]): Atendimento[] {
  const mapa = new Map<string, Atendimento>();
  for (const r of registros) {
    const atual = mapa.get(r.telefone);
    if (!atual || new Date(r.created_at) > new Date(atual.created_at)) mapa.set(r.telefone, r);
  }
  return [...mapa.values()];
}

export function ordenarFila(leads: Atendimento[]): Atendimento[] {
  return [...leads].sort((a, b) => {
    const t = (b.tipo ?? 0) - (a.tipo ?? 0);
    if (t !== 0) return t;
    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

/** Conta a partir da última interação real (mensagem do lead ou da Ana). */
export function ultimaInteracao(lead: Atendimento): string {
  return lead.ultima_interacao_em ?? lead.created_at;
}

export function diasDeSilencio(lead: Atendimento): number {
  return Math.floor((Date.now() - new Date(ultimaInteracao(lead)).getTime()) / 86400000);
}
