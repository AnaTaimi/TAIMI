CREATE TABLE public.consultores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  telefone text NOT NULL UNIQUE,
  email text,
  ativo boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultores TO authenticated;
GRANT ALL ON public.consultores TO service_role;

ALTER TABLE public.consultores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe TAIMI le consultores" ON public.consultores
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'consultor'::app_role));

CREATE POLICY "Admin gerencia consultores" ON public.consultores
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.consultores (nome, telefone, ativo)
VALUES ('Consultora 86 99971-8941', '5586999718941', true);