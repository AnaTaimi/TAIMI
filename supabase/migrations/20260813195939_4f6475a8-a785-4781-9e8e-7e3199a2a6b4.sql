ALTER TABLE public.ana_atendimentos
  ADD COLUMN IF NOT EXISTS ultima_interacao_em timestamptz,
  ADD COLUMN IF NOT EXISTS nao_contatar boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS nao_contatar_em timestamptz,
  ADD COLUMN IF NOT EXISTS nao_contatar_por text;

UPDATE public.ana_atendimentos a
SET ultima_interacao_em = COALESCE(
  (SELECT max(m.enviado_em) FROM public.ana_mensagens m WHERE m.telefone = a.telefone),
  a.created_at
)
WHERE a.ultima_interacao_em IS NULL;

CREATE INDEX IF NOT EXISTS ana_atendimentos_ultima_interacao_idx
  ON public.ana_atendimentos (ultima_interacao_em DESC);