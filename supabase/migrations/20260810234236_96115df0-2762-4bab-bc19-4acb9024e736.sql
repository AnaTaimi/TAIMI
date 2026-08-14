create table if not exists public.ana_atendimentos (
  id                        uuid primary key default gen_random_uuid(),
  ticket_id                 text not null,
  created_at                timestamptz not null default now(),
  hora_local                text,
  canal                     text default 'WhatsApp',
  agente                    text default 'Ana',
  versao_agente             text,
  instance                  text,
  nome                      text,
  telefone                  text not null,
  push_name                 text,
  tipo                      smallint check (tipo between 1 and 3),
  tipo_nome                 text,
  destino                   text,
  origem                    text,
  periodo_viagem            text,
  flexibilidade_data        text,
  quantidade_pessoas        text,
  criancas                  text,
  necessidades_especificas  text,
  servico                   text,
  quer_sugestoes            text,
  como_conheceu             text,
  pediu_preco               boolean default false,
  pedido_do_lead            text,
  onde_parou                text,
  motivo_alerta             text,
  resumo_conversa           text,
  ultima_mensagem_lead      text,
  ultima_resposta_ana       text,
  mensagens_agrupadas       int default 1,
  resultado                 text,
  status_operacao           text default 'aguardando',
  sla_minutos               int,
  alertou_consultor         boolean default false,
  dentro_horario_comercial  boolean default true,
  origem_registro           text default 'ana',
  consultor_responsavel     text,
  assumido_em               timestamptz,
  primeiro_contato_em       timestamptz,
  fechou                    boolean default false,
  fechado_em                timestamptz,
  valor_fechado             numeric,
  motivo_perda              text,
  observacoes_consultor     text
);

create index if not exists ana_atendimentos_telefone_idx on public.ana_atendimentos (telefone);
create index if not exists ana_atendimentos_created_at_idx on public.ana_atendimentos (created_at desc);
create index if not exists ana_atendimentos_tipo_idx on public.ana_atendimentos (tipo);
create index if not exists ana_atendimentos_status_idx on public.ana_atendimentos (status_operacao);

grant select, insert, update, delete on public.ana_atendimentos to authenticated;
grant all on public.ana_atendimentos to service_role;

alter table public.ana_atendimentos enable row level security;

create policy "Equipe autenticada le atendimentos"
  on public.ana_atendimentos for select to authenticated using (true);
create policy "Equipe autenticada cria atendimentos"
  on public.ana_atendimentos for insert to authenticated with check (true);
create policy "Equipe autenticada atualiza atendimentos"
  on public.ana_atendimentos for update to authenticated using (true) with check (true);

do $$ begin
  create type public.app_role as enum ('admin','consultor');
exception when duplicate_object then null; end $$;

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

create policy "Usuario ve o proprio papel"
  on public.user_roles for select to authenticated using (auth.uid() = user_id);
create policy "Admin ve todos os papeis"
  on public.user_roles for select to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admin gerencia papeis"
  on public.user_roles for all to authenticated
  using (public.has_role(auth.uid(),'admin'))
  with check (public.has_role(auth.uid(),'admin'));

create policy "Admin apaga atendimentos"
  on public.ana_atendimentos for delete to authenticated
  using (public.has_role(auth.uid(),'admin'));

create or replace view public.ana_leads_atuais
with (security_invoker = true) as
select distinct on (telefone) *
from public.ana_atendimentos
order by telefone, created_at desc;

create or replace view public.ana_leads_para_resgate
with (security_invoker = true) as
select * from public.ana_leads_atuais
where fechou = false
  and created_at < now() - interval '7 days'
order by tipo desc, created_at asc;

grant select on public.ana_leads_atuais to authenticated;
grant select on public.ana_leads_para_resgate to authenticated;

alter publication supabase_realtime add table public.ana_atendimentos;

insert into public.ana_atendimentos
(ticket_id, created_at, telefone, nome, push_name, tipo, tipo_nome, destino, origem, periodo_viagem, flexibilidade_data, quantidade_pessoas, criancas, necessidades_especificas, servico, quer_sugestoes, como_conheceu, pediu_preco, pedido_do_lead, onde_parou, resumo_conversa, ultima_mensagem_lead, ultima_resposta_ana, status_operacao, sla_minutos, alertou_consultor, dentro_horario_comercial, consultor_responsavel, assumido_em, fechou, fechado_em, valor_fechado, motivo_perda)
values
('TK-1001', now() - interval '25 minutes', '5511988776655', 'Juliana Prado', 'Ju Prado', 3, 'Viajante', 'Orlando', 'São Paulo', 'Setembro/2026', 'pouca', '4', '2 crianças', 'Filho autista, precisa de fila prioritária e hotel silencioso', 'Pacote completo', 'não', 'Indicação', true, 'Quer orçamento de pacote Disney para 4 pessoas em setembro', 'Aguardando consultora enviar valores', 'Família de 4, dois adultos e duas crianças, uma delas neurodivergente. Já tem datas definidas e quer fechar rápido.', 'Consigo os valores ainda hoje?', 'Já estou passando para nossa consultora, ela te chama em instantes.', 'aguardando', 15, true, true, null, null, false, null, null, null),
('TK-1002', now() - interval '8 minutes', '5521997654321', 'Marcelo Tavares', 'Marcelo', 3, 'Viajante', 'Buenos Aires', 'Rio de Janeiro', 'Próximo mês', 'nenhuma', '2', 'não', null, 'Aéreo + hotel', 'não', 'Instagram', true, 'Precisa de aéreo e hotel para aniversário de casamento', 'Ana coletou datas e orçamento', 'Casal comemorando 10 anos de casamento, datas fechadas.', 'Pode ser hotel em Palermo?', 'Anotado! Vou passar para a consultora agora.', 'aguardando', 15, true, true, null, null, false, null, null, null),
('TK-1003', now() - interval '3 hours', '5531988112233', 'Fernanda Lopes', 'Fê', 2, 'Interessado', 'Gramado', 'Belo Horizonte', 'Julho/2026', 'muita', '5', '1 criança', null, 'Pacote completo', 'sim', 'Indicação', false, 'Quer sugestões de roteiro de inverno com criança pequena', 'Ana enviou sugestões de destino', 'Família grande pesquisando destino de inverno, ainda sem data fechada.', 'Gramado é bom com criança de 3 anos?', 'É ótimo! Te mando algumas opções de hotel com estrutura familiar.', 'em_atendimento', 120, true, true, 'Camila', now() - interval '2 hours', false, null, null, null),
('TK-1004', now() - interval '1 day', '5541996543210', 'Roberto Kim', 'Roberto', 2, 'Interessado', 'Lisboa', 'Curitiba', 'Outubro/2026', 'pouca', '2', 'não', 'Mobilidade reduzida (cadeira de rodas)', 'Aéreo + hotel', 'não', 'Google', true, 'Quer roteiro acessível em Portugal', 'Aguardando proposta', 'Casal, um deles cadeirante, busca roteiro acessível em Portugal.', 'Vocês trabalham com hotéis acessíveis?', 'Sim, é uma das nossas especialidades. Já passo para a consultora.', 'proposta', 120, true, true, 'Camila', now() - interval '20 hours', false, null, null, null),
('TK-1005', now() - interval '2 days', '5511977001122', 'Patrícia Nunes', 'Paty', 1, 'Curioso', 'Maldivas', 'São Paulo', 'Sem data', 'total', '2', 'não', null, 'Pacote completo', 'sim', 'Instagram', false, 'Só queria saber preço médio', 'Ana enviou faixa de valores', 'Lead curioso, sem data definida, entrou em nutrição.', 'Uma ideia de quanto custa?', 'Depende muito da época, te mando uma faixa de valores.', 'aguardando', null, false, false, null, null, false, null, null, null),
('TK-1006', now() - interval '5 days', '5551988445566', 'Débora Martins', 'Débora', 3, 'Viajante', 'Porto Seguro', 'Porto Alegre', 'Este mês', 'nenhuma', '6', '3 crianças', null, 'Pacote completo', 'não', 'Indicação', true, 'Viagem em família nas férias escolares', 'Fechado', 'Família grande, fechou pacote completo para Porto Seguro.', 'Fechado, pode emitir!', 'Que alegria! Já estou preparando tudo com carinho.', 'fechado', 15, true, true, 'Aline', now() - interval '5 days' + interval '9 minutes', true, now() - interval '4 days', 18400, null),
('TK-1007', now() - interval '9 days', '5511955443322', 'Thiago Bastos', 'Thiago B', 2, 'Interessado', 'Fernando de Noronha', 'São Paulo', 'Dezembro/2026', 'muita', '2', 'não', null, 'Aéreo + hotel', 'sim', 'Indicação', false, 'Queria opções de lua de mel', 'Ana enviou opções, lead sumiu', 'Lead pesquisando lua de mel, parou de responder.', 'Vou pensar e te falo.', 'Sem pressa! Fico à disposição quando quiser retomar.', 'aguardando', 120, true, true, null, null, false, null, null, null),
('TK-1008', now() - interval '12 days', '5562991234567', 'Larissa Amorim', 'Lari', 1, 'Curioso', 'Chile', 'Goiânia', 'Sem data', 'total', '3', '1 criança', 'Criança com TDAH, precisa de roteiro tranquilo', 'Pacote completo', 'sim', 'Indicação', false, 'Perguntou sobre neve com criança', 'Nutrição', 'Mãe pesquisando primeira viagem para a neve com filho TDAH.', 'Ainda estou só pesquisando.', 'Claro! Quando quiser planejar, é só me chamar.', 'aguardando', null, false, true, null, null, false, null, null, null),
('TK-1009', now() - interval '15 days', '5511933221100', 'Gustavo Rocha', 'Gus', 3, 'Viajante', 'Cancún', 'São Paulo', 'Passado', 'nenhuma', '2', 'não', null, 'Pacote completo', 'não', 'Facebook', true, 'Queria pacote de última hora', 'Perdido', 'Lead pediu preço de última hora e fechou com concorrente.', 'Achei mais barato em outro lugar.', 'Entendo! Fico à disposição para a próxima viagem.', 'perdido', 15, true, false, 'Aline', now() - interval '15 days' + interval '48 minutes', false, null, null, 'Preço - fechou com concorrente'),
('TK-1010', now() - interval '20 days', '5511922113344', 'Sandra Vieira', 'Sandra', 2, 'Interessado', 'Bariloche', 'Campinas', 'Agosto/2026', 'pouca', '4', '2 crianças', null, 'Pacote completo', 'não', 'Indicação', true, 'Quer pacote de neve em família', 'Fechado', 'Família fechou pacote de neve para Bariloche.', 'Vamos fechar!', 'Maravilha! Vai ser uma memória linda.', 'fechado', 120, true, true, 'Camila', now() - interval '20 days' + interval '35 minutes', true, now() - interval '18 days', 26750, null),
('TK-1011', now() - interval '40 minutes', '5511911223344', 'Camila Duarte', 'Camila D', 3, 'Viajante', 'Salvador', 'São Paulo', 'Daqui 10 dias', 'nenhuma', '3', '1 criança', 'Alergia alimentar severa', 'Aéreo + hotel', 'não', 'Indicação', true, 'Precisa de hotel com cozinha por causa de alergia', 'Aguardando consultora', 'Mãe com criança alérgica, precisa de acomodação com cozinha.', 'Tem hotel com cozinha?', 'Tem sim! Já passo para nossa consultora te ajudar.', 'aguardando', 15, true, true, null, null, false, null, null, null),
('TK-1012', now() - interval '6 hours', '5511900112233', 'Eduardo Prado', 'Edu', 1, 'Curioso', 'Japão', 'São Paulo', 'Sem data', 'total', '2', 'não', null, 'Aéreo', 'sim', 'Google', false, 'Curiosidade sobre época das cerejeiras', 'Nutrição', 'Lead curioso perguntando sobre melhor época para o Japão.', 'Qual a melhor época?', 'Entre março e abril, época das cerejeiras!', 'em_atendimento', null, false, true, 'Aline', now() - interval '5 hours', false, null, null, null);