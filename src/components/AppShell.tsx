import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useSessao } from "@/lib/dados";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  Kanban,
  Table2,
  BarChart3,
  Upload,
  HeartHandshake,
  LogOut,
  Menu,
  X,
} from "lucide-react";

const LINKS = [
  { to: "/fila", rotulo: "Fila", icone: Kanban, somenteAdmin: false },
  { to: "/leads", rotulo: "Todos os leads", icone: Table2, somenteAdmin: false },
  { to: "/dashboard", rotulo: "Relatórios", icone: BarChart3, somenteAdmin: true },
  { to: "/resgate", rotulo: "Resgate", icone: HeartHandshake, somenteAdmin: false },
  { to: "/importar", rotulo: "Importar", icone: Upload, somenteAdmin: true },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { email, ehAdmin, nomeConsultor } = useSessao();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [menuAberto, setMenuAberto] = useState(false);

  async function sair() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", search: { redirect: undefined }, replace: true });
  }

  const links = LINKS.filter((l) => !l.somenteAdmin || ehAdmin);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-[1600px] items-center gap-4 px-4 py-3">
          <Link to="/fila" className="font-display text-lg tracking-tight">
            TAIMI <span className="text-secondary">Viagens</span>
          </Link>

          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="rounded-lg px-3 py-2 text-sm font-medium text-primary-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-primary-foreground"
                activeProps={{ className: "bg-sidebar-accent text-primary-foreground" }}
              >
                <span className="flex items-center gap-2">
                  <link.icone className="size-4" />
                  {link.rotulo}
                </span>
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-primary-foreground/80 sm:inline">
              Olá, {nomeConsultor}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={sair}
              className="text-primary-foreground hover:bg-sidebar-accent hover:text-primary-foreground"
              title={email ?? ""}
            >
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-primary-foreground hover:bg-sidebar-accent md:hidden"
              onClick={() => setMenuAberto((v) => !v)}
              aria-label="Abrir menu"
            >
              {menuAberto ? <X className="size-5" /> : <Menu className="size-5" />}
            </Button>
          </div>
        </div>

        {menuAberto ? (
          <nav className="grid gap-1 border-t border-sidebar-border px-4 py-3 md:hidden">
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuAberto(false)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-primary-foreground/80",
                )}
                activeProps={{ className: "bg-sidebar-accent text-primary-foreground" }}
              >
                <link.icone className="size-4" />
                {link.rotulo}
              </Link>
            ))}
          </nav>
        ) : null}
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6">{children}</main>
    </div>
  );
}
