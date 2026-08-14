import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (busca: Record<string, unknown>) => ({
    redirect: typeof busca["redirect"] === "string" ? (busca["redirect"] as string) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — CRM TAIMI Viagens" },
      {
        name: "description",
        content: "Acesso das consultoras ao painel de leads da TAIMI Viagens.",
      },
      { property: "og:title", content: "Entrar — CRM TAIMI Viagens" },
      {
        property: "og:description",
        content: "Acesso das consultoras ao painel de leads da TAIMI Viagens.",
      },
    ],
  }),
  component: PaginaLogin,
});

/** Aceita apenas caminhos internos, evitando redirecionamento para sites externos. */
function destinoSeguro(bruto: string | undefined): string {
  if (!bruto) return "/fila";
  try {
    const url = new URL(bruto, "http://local");
    const caminho = `${url.pathname}${url.search}`;
    return caminho.startsWith("/") && !caminho.startsWith("//") ? caminho : "/fila";
  } catch {
    return "/fila";
  }
}

function PaginaLogin() {
  const navigate = useNavigate();
  const { redirect } = Route.useSearch();
  const destino = destinoSeguro(redirect);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) void navigate({ to: destino, replace: true });
    })();
  }, [navigate, destino]);

  async function entrar(evento: React.FormEvent) {
    evento.preventDefault();
    setCarregando(true);
    setErro(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });
    setCarregando(false);
    if (error) {
      setErro("E-mail ou senha incorretos. Confira e tente de novo.");
      return;
    }
    void navigate({ to: destino, replace: true });
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <p className="font-display text-3xl tracking-tight text-primary">TAIMI Viagens</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Ninguém coleciona passagens. As pessoas colecionam histórias.
          </p>
        </div>

        <form
          onSubmit={entrar}
          className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-suave"
        >
          <div>
            <h1 className="text-lg font-semibold text-foreground">Entrar no painel</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Área das consultoras. Os leads da Ana esperam por você.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Usuário</Label>
            <Input
              id="email"
              type="text"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teste@taimi2026"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="senha">Senha</Label>
            <Input
              id="senha"
              type="password"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>

          {erro ? <p className="text-sm text-destructive">{erro}</p> : null}

          <Button type="submit" className="w-full" disabled={carregando}>
            {carregando ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            Entrar
          </Button>
        </form>
      </div>
    </main>
  );
}
