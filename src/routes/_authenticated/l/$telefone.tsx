import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useMemo } from "react";
import { useAtendimentos } from "@/lib/dados";
import { normalizarTelefone, telefoneBonito } from "@/lib/taimi";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const Route = createFileRoute("/_authenticated/l/$telefone")({
  head: () => ({
    meta: [
      { title: "Abrindo o card do lead — CRM TAIMI" },
      {
        name: "description",
        content: "Atalho que leva direto ao card do lead a partir do alerta no WhatsApp.",
      },
      { property: "og:title", content: "Abrindo o card do lead — CRM TAIMI" },
      {
        property: "og:description",
        content: "Atalho que leva direto ao card do lead a partir do alerta no WhatsApp.",
      },
    ],
  }),
  component: AtalhoPorTelefone,
});

/** Compara telefones tolerando a ausência do nono dígito. */
function mesmoTelefone(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const curto = (t: string) => (t.length === 13 ? t.slice(0, 4) + t.slice(5) : t);
  return curto(a) === curto(b);
}

function AtalhoPorTelefone() {
  const { telefone } = Route.useParams();
  const alvo = normalizarTelefone(telefone);
  const { data, isLoading } = useAtendimentos();

  const lead = useMemo(() => {
    const encontrados = (data ?? [])
      .filter((l) => mesmoTelefone(normalizarTelefone(l.telefone), alvo))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return encontrados[0];
  }, [data, alvo]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (lead) {
    return <Navigate to="/leads/$id" params={{ id: lead.id }} replace />;
  }

  return (
    <div className="rounded-xl border border-border bg-card p-10 text-center shadow-suave">
      <h1 className="text-xl text-primary">Ainda não encontramos esse contato</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Nenhum atendimento registrado para {telefoneBonito(alvo)} até agora. Pode ser que a conversa
        esteja começando neste instante — atualize em alguns segundos.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Button asChild>
          <Link to="/fila">Ir para a fila</Link>
        </Button>
        <Button asChild variant="outline">
          <a href={`https://wa.me/${alvo}`} target="_blank" rel="noreferrer">
            Abrir WhatsApp
          </a>
        </Button>
      </div>
    </div>
  );
}
