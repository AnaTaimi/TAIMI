import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Atendimento } from "./taimi";
import { leadsAtuais } from "./taimi";

export const CHAVE_ATENDIMENTOS = ["ana_atendimentos"];

async function buscarAtendimentos(): Promise<Atendimento[]> {
  const { data, error } = await supabase
    .from("ana_atendimentos")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  return (data ?? []) as unknown as Atendimento[];
}

export function useAtendimentos() {
  return useQuery({ queryKey: CHAVE_ATENDIMENTOS, queryFn: buscarAtendimentos });
}

export function useLeads() {
  const consulta = useAtendimentos();
  const leads = useMemo(() => leadsAtuais(consulta.data ?? []), [consulta.data]);
  return { ...consulta, leads };
}

export function useRealtimeAtendimentos() {
  const queryClient = useQueryClient();
  const [novos, setNovos] = useState<string[]>([]);

  useEffect(() => {
    const canal = supabase
      .channel("fila-atendimentos")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ana_atendimentos" },
        (payload) => {
          queryClient.invalidateQueries({ queryKey: CHAVE_ATENDIMENTOS });
          if (payload.eventType === "INSERT") {
            const id = (payload.new as { id?: string })?.id;
            if (id) {
              setNovos((atual) => [...atual, id]);
              setTimeout(() => setNovos((atual) => atual.filter((x) => x !== id)), 4000);
            }
          }
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(canal);
    };
  }, [queryClient]);

  return novos;
}

export function useAtualizarLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      valores,
    }: {
      id: string;
      valores: Partial<Atendimento>;
    }) => {
      const { error } = await supabase
        .from("ana_atendimentos")
        .update(valores as never)
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_data, variaveis) => {
      void queryClient.invalidateQueries({ queryKey: CHAVE_ATENDIMENTOS });
      if (variaveis.valores.status_operacao !== undefined || variaveis.valores.consultor_responsavel)
        toast.success("Lead atualizado");
    },
    onError: (erro: Error) => toast.error(`Não foi possível salvar: ${erro.message}`),
  });
}

export function useAtualizarVarios() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ ids, valores }: { ids: string[]; valores: Partial<Atendimento> }) => {
      const { error } = await supabase
        .from("ana_atendimentos")
        .update(valores as never)
        .in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHAVE_ATENDIMENTOS });
      toast.success("Leads atualizados");
    },
    onError: (erro: Error) => toast.error(`Não foi possível salvar: ${erro.message}`),
  });
}

export function useSessao() {
  const [email, setEmail] = useState<string | null>(null);
  const [ehAdmin, setEhAdmin] = useState(false);

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!ativo) return;
      setEmail(data.user?.email ?? null);
      if (data.user) {
        const { data: papel } = await supabase.rpc("has_role", {
          _user_id: data.user.id,
          _role: "admin",
        });
        if (ativo) setEhAdmin(Boolean(papel));
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  return { email, ehAdmin, nomeConsultor: (email ? email.split("@")[0] : "") || "Consultora" };
}

export type MensagemAna = {
  id: string;
  ticket_id: string;
  telefone: string;
  direcao: string;
  conteudo: string;
  enviado_em: string;
};

export function useMensagens(telefone: string | undefined) {
  const queryClient = useQueryClient();

  const consulta = useQuery({
    queryKey: ["ana_mensagens", telefone ?? ""],
    enabled: Boolean(telefone),
    queryFn: async (): Promise<MensagemAna[]> => {
      const { data, error } = await supabase
        .from("ana_mensagens")
        .select("id, ticket_id, telefone, direcao, conteudo, enviado_em")
        .eq("telefone", telefone as string)
        .order("enviado_em", { ascending: true })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as MensagemAna[];
    },
  });

  useEffect(() => {
    if (!telefone) return;
    const canal = supabase
      .channel(`mensagens-${telefone}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ana_mensagens", filter: `telefone=eq.${telefone}` },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["ana_mensagens", telefone] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(canal);
    };
  }, [telefone, queryClient]);

  return consulta;
}
