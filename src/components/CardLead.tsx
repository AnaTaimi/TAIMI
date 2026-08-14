import { Link } from "@tanstack/react-router";
import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  linkWhatsapp,
  nomeLead,
  temperatura,
  type Atendimento,
} from "@/lib/taimi";
import { SlaBadge } from "@/components/SlaBadge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { MessageCircle, MapPin, Users, MoonStar, GripVertical, BellOff } from "lucide-react";

type Props = {
  lead: Atendimento;
  selecionado?: boolean;
  novo?: boolean;
  onAssumir: (lead: Atendimento) => void;
  onFechar: (lead: Atendimento) => void;
  onPerder: (lead: Atendimento) => void;
};

export function CardLead({ lead, selecionado, novo, onAssumir, onFechar, onPerder }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
  });
  const temp = temperatura(lead.tipo);

  return (
    <article
      ref={setNodeRef}
      data-card-lead={lead.id}
      style={transform ? { transform: CSS.Translate.toString(transform) } : undefined}
      className={cn(
        "group rounded-xl border border-border bg-card p-3 shadow-suave transition-shadow",
        "hover:shadow-carta",
        selecionado && "ring-2 ring-ring",
        isDragging && "opacity-60",
        novo && "card-novo",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          className="mt-0.5 cursor-grab touch-none text-muted-foreground/50 hover:text-muted-foreground"
          aria-label="Arrastar card"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="size-4" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span title={temp.rotulo}>{temp.icone}</span>
            <Link
              to="/leads/$id"
              params={{ id: lead.id }}
              className="truncate font-semibold text-foreground hover:underline"
            >
              {nomeLead(lead)}
            </Link>
            {lead.necessidades_especificas ? (
              <span title={`Atenção especial: ${lead.necessidades_especificas}`}>💛</span>
            ) : null}
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3" />
              {lead.destino || "destino a definir"}
              {lead.periodo_viagem ? ` · ${lead.periodo_viagem}` : ""}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3" />
              {lead.quantidade_pessoas || "?"}
            </span>
          </p>

          {lead.pedido_do_lead ? (
            <p className="mt-2 truncate text-sm text-foreground/80">{lead.pedido_do_lead}</p>
          ) : null}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <SlaBadge lead={lead} />
            {lead.dentro_horario_comercial === false ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                <MoonStar className="size-3" /> fora do expediente
              </span>
            ) : null}
            {lead.consultor_responsavel ? (
              <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {lead.consultor_responsavel}
              </span>
            ) : null}
            {lead.nao_contatar ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground"
                title="Pessoa pediu para não ser mais procurada"
              >
                <BellOff className="size-3" /> não contatar
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {!lead.assumido_em ? (
              <Button size="sm" className="h-7 px-2 text-xs" onClick={() => onAssumir(lead)}>
                Assumir
              </Button>
            ) : null}
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs"
              asChild
            >
              <a href={linkWhatsapp(lead.telefone)} target="_blank" rel="noreferrer">
                <MessageCircle className="size-3" /> WhatsApp
              </a>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 px-2 text-xs"
              onClick={() => onFechar(lead)}
            >
              Fechado
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={() => onPerder(lead)}
            >
              Perdido
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
}
