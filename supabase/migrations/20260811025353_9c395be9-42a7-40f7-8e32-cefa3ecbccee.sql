DROP POLICY IF EXISTS "Equipe autenticada le atendimentos" ON public.ana_atendimentos;
DROP POLICY IF EXISTS "Equipe autenticada cria atendimentos" ON public.ana_atendimentos;
DROP POLICY IF EXISTS "Equipe autenticada atualiza atendimentos" ON public.ana_atendimentos;

CREATE POLICY "Equipe TAIMI le atendimentos"
ON public.ana_atendimentos FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role));

CREATE POLICY "Equipe TAIMI cria atendimentos"
ON public.ana_atendimentos FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role));

CREATE POLICY "Equipe TAIMI atualiza atendimentos"
ON public.ana_atendimentos FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role));

DROP POLICY IF EXISTS "Equipe autenticada le mensagens" ON public.ana_mensagens;
DROP POLICY IF EXISTS "Equipe autenticada cria mensagens" ON public.ana_mensagens;

CREATE POLICY "Equipe TAIMI le mensagens"
ON public.ana_mensagens FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role));

CREATE POLICY "Equipe TAIMI cria mensagens"
ON public.ana_mensagens FOR INSERT TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'consultor'::public.app_role));