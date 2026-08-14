CREATE TABLE public.ana_mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  atendimento_id uuid REFERENCES public.ana_atendimentos(id) ON DELETE CASCADE,
  ticket_id text NOT NULL,
  telefone text NOT NULL,
  direcao text NOT NULL DEFAULT 'lead',
  conteudo text NOT NULL,
  enviado_em timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ana_mensagens TO authenticated;
GRANT ALL ON public.ana_mensagens TO service_role;

ALTER TABLE public.ana_mensagens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe autenticada le mensagens" ON public.ana_mensagens FOR SELECT TO authenticated USING (true);
CREATE POLICY "Equipe autenticada cria mensagens" ON public.ana_mensagens FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Admin apaga mensagens" ON public.ana_mensagens FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));

CREATE INDEX idx_ana_mensagens_ticket ON public.ana_mensagens (ticket_id, enviado_em);
CREATE INDEX idx_ana_mensagens_atendimento ON public.ana_mensagens (atendimento_id, enviado_em);
CREATE UNIQUE INDEX idx_ana_mensagens_dedupe ON public.ana_mensagens (ticket_id, direcao, md5(conteudo), enviado_em);