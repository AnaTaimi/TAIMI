import { useEffect, useState } from "react";
import { calcularSla, encerrado, type Atendimento } from "@/lib/taimi";
import { cn } from "@/lib/utils";
import { Clock } from "lucide-react";

export function SlaBadge({ lead, compacto }: { lead: Atendimento; compacto?: boolean }) {
  const [agora, setAgora] = useState(() => Date.now());
  const parado = Boolean(lead.assumido_em) || encerrado(lead);

  useEffect(() => {
    if (parado) return;
    const t = setInterval(() => setAgora(Date.now()), 30000);
    return () => clearInterval(t);
  }, [parado]);

  const sla = calcularSla(lead, agora);

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums",
        sla.estourado
          ? "border-quente/50 bg-quente-soft text-quente-foreground"
          : sla.parado
            ? "border-border bg-muted text-muted-foreground"
            : sla.prazo == null
              ? "border-frio/40 bg-frio-soft text-frio-foreground"
              : "border-morno/50 bg-morno-soft text-morno-foreground",
        compacto && "px-1.5",
      )}
      title={sla.prazo ? `SLA de ${sla.prazo} min` : "Sem SLA — nutrição"}
    >
      <Clock className="size-3" />
      {sla.texto}
    </span>
  );
}
