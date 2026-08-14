# Painel CRM TAIMI Viagens

CRM de vendas em português do Brasil para a TAIMI Viagens, onde as consultoras trabalham os leads que a agente "Ana" qualifica no WhatsApp. A tela inicial é a fila de trabalho (kanban), não os gráficos.

## Identidade visual

Tokens de design derivados do prompt e do Manual da Marca (arquétipo Cuidador: acolhimento, cuidado, leveza):

- Azul-marinho `#16314F` — primária, títulos e cabeçalhos
- Verde-sálvia `#8FBFB0` — secundária
- Coral `#E8967A` — urgência, SLA estourado
- Fundo off-white `#F7F6F1`
- Sans-serif humanista, cantos arredondados, sombras suaves
- Textos de estado vazio e microcopy no tom da marca (memórias, cuidado, acolhimento) — nunca linguagem fria de funil

Temperaturas fixas: 🔥 Tipo 3 Viajante (coral, SLA 15 min) · 🌤 Tipo 2 Interessado (sálvia, SLA 2h) · ❄️ Tipo 1 Curioso (azul claro, sem SLA).

## Backend (Lovable Cloud)

- Ativar Lovable Cloud (banco, autenticação, storage, funções de servidor).
- Tabela `ana_atendimentos` com o schema completo do prompt + índices, RLS ligada e permissões corretas.
- Views `ana_leads_atuais` (último registro por telefone) e `ana_leads_para_resgate` (sem fechamento, +7 dias).
- Tabela separada `user_roles` com papéis `admin` e `consultor` (nunca no perfil) e função de verificação de papel.
- Login por e-mail/senha; usuário de teste `teste@taimi2026` / `taimi2026` criado como seed. Nenhuma rota renderiza dados sem sessão.
- Endpoint público `webhook-ana`: recebe `POST { evento, payload }`, valida o header `x-ana-token` contra um secret, insere em `ana_atendimentos`, responde 200.
- Dados de demonstração semeados na migração para que a fila e o dashboard já apareçam preenchidos.

## Telas

1. **Fila de Atendimento** (inicial) — kanban Aguardando consultor → Em atendimento → Proposta enviada → Fechado → Perdido. Card com temperatura, nome, destino/período, pessoas, pedido do lead truncado, cronômetro de SLA ao vivo (verde/coral com "atrasado X min"), selo 💛 para necessidades específicas, badge de fora do horário comercial. Ordem: tipo 3 primeiro, depois mais antigo. Ações num clique: Assumir, Abrir WhatsApp, Fechado (pede valor), Perdido (pede motivo). Arrastar entre colunas atualiza o status. Atalhos de teclado. Filtros: temperatura, consultor, período, só com necessidade específica, só SLA estourado. Atualização em tempo real.
2. **Todos os Leads** — tabela densa com busca, ordenação por coluna, seleção múltipla com ações em massa, paginação e exportar CSV.
3. **Detalhe do Lead** — blocos Quem é / A viagem / Atenção especial / O que pediu e onde a Ana parou / Resumo da conversa / última mensagem e resposta lado a lado / Histórico do mesmo telefone com evolução da temperatura / Observações com salvamento automático.
4. **Dashboard** — filtro de período global; 8 cartões (atendidos pela Ana, encaminhados, alertas, já atendidos, aguardando em coral, total de leads, taxa de qualificação, taxa de fechamento) e 8 gráficos (linha por temperatura, rosca por tipo, funil, top 10 destinos, como conheceu, histograma de tempo de resposta com linhas em 15 min e 2h, mapa de calor dia×hora, barras empilhadas dentro/fora do horário).
5. **Importar Leads** — .xlsx e .csv em 4 passos: upload, mapeamento de colunas com sugestão automática, prévia com validação (telefone inválido, duplicado na base, duplicado no arquivo) e confirmação com relatório e CSV de rejeitados. Importados recebem `origem_registro='importacao'`, `agente=null`, `tipo=1` (temperatura do lote configurável). Telefone normalizado para `55DDDNÚMERO`. Restrita a admin.
6. **Resgate de Leads Frios** — lista de `ana_leads_para_resgate` com dias de silêncio, temperatura, destino e botão de WhatsApp, ordenada pelos mais quentes e antigos.

## Comportamentos gerais

Skeletons no carregamento, estados vazios com texto útil, layout responsivo (uso no celular), confirmação discreta em toda ação que grava, formatos brasileiros de data/hora/número.

## Detalhes técnicos

- TanStack Start + TanStack Router (uma rota por tela), TanStack Query para leitura, Realtime para a fila.
- Kanban com biblioteca de drag-and-drop; gráficos com Recharts; leitura de planilha com SheetJS no cliente.
- Tokens semânticos no `src/styles.css` (nada de cores fixas nos componentes).
- Metadados de head próprios por rota.

## Ordem de entrega

1. Cloud + schema/views/RLS/papéis + seed + login e proteção de rotas
2. Fila de Atendimento com SLA, ações, drag-and-drop, filtros e realtime
3. Todos os Leads + Detalhe do Lead
4. Dashboard
5. Importação + Resgate de Leads Frios + webhook `webhook-ana`
