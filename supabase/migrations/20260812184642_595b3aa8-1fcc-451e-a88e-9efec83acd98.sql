ALTER TABLE public.ana_atendimentos
  ADD COLUMN IF NOT EXISTS reaberto_em timestamp with time zone,
  ADD COLUMN IF NOT EXISTS reaberto_por text;