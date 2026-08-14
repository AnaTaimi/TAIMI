import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "CRM TAIMI Viagens — painel de vendas" },
      {
        name: "description",
        content:
          "Painel interno da TAIMI Viagens para atender os leads da Ana com prioridade e cuidado.",
      },
      { property: "og:title", content: "CRM TAIMI Viagens — painel de vendas" },
      {
        property: "og:description",
        content: "Painel interno da TAIMI Viagens para atender os leads da Ana com prioridade e cuidado.",
      },
    ],
  }),
  component: Entrada,
});

function Entrada() {
  const navigate = useNavigate();

  useEffect(() => {
    void navigate({ to: "/fila", replace: true });
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <p className="font-display text-xl text-primary">TAIMI Viagens — abrindo o painel…</p>
    </main>
  );
}
