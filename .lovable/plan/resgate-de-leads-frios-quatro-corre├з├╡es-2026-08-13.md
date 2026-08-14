# Resgate de leads frios — quatro correções

Hoje o Resgate conta o tempo parado pela data de entrada do lead, não tem filtro por destino, não permite silenciar alguém sem marcar como perdido e não exporta a seleção. O plano corrige os quatro pontos.

## 1. Contar pela última interação

- Cada card passa a guardar a **data da última mensagem** (do lead ou da Ana).
- O webhook da Ana atualiza essa data a cada mensagem recebida; assumir o card ou registrar um contato manual também atualiza.
- O contador do Resgate ("X dias em silêncio") passa a usar essa data.
- Efeito prático: quem volta a escrever sai da lista sozinho, sem ninguém precisar mexer.
- Para cards antigos que ainda não têm essa data, o sistema usa a data da última mensagem já salva no histórico; se não houver nenhuma, usa a data de entrada como hoje.

## 2. Filtro por destino

- Novo seletor de destino ao lado do filtro de tempo parado, montado a partir dos destinos que realmente aparecem nos leads da lista.
- Opção "Todos os destinos" como padrão; leads sem destino ficam agrupados em "Destino a definir".

## 3. Marcação "não contatar"

- Novo campo no card indicando que a pessoa pediu para não ser mais procurada, com o registro de quem marcou e quando.
- Botão "Não contatar" na ficha do lead e na ação em lote do Resgate, com confirmação e possibilidade de desfazer.
- Leads marcados desaparecem do Resgate e ganham um selo visível na ficha, na fila e na lista de leads — sem precisar marcá-los como perdidos.

## 4. Exportar a seleção

- Botão "Exportar seleção (CSV)" na barra que aparece quando há cards marcados.
- Colunas: nome, telefone, destino, etapa de origem (a coluna em que o card está), data da última interação e dias em silêncio.
- Mesmo padrão de arquivo já usado em "Todos os leads" (separador `;`, acentuação correta no Excel).

## Detalhes técnicos

- Migração em `ana_atendimentos`: `ultima_interacao_em timestamptz`, `nao_contatar boolean default false`, `nao_contatar_em timestamptz`, `nao_contatar_por text`. Backfill de `ultima_interacao_em` a partir do maior `enviado_em` em `ana_mensagens` por telefone, com fallback para `created_at`.
- `src/routes/api/public/webhook-ana.ts`: gravar `ultima_interacao_em = now()` no upsert de cada mensagem.
- `src/lib/taimi.ts`: adicionar `ultima_interacao_em`, `nao_contatar` e campos de autoria ao tipo `Atendimento`; `diasDeSilencio` passa a usar `ultima_interacao_em ?? created_at`.
- `src/routes/_authenticated/resgate.tsx`: filtro de destino derivado dos candidatos, exclusão de `nao_contatar`, ação em lote "Não contatar" e exportação CSV da seleção.
- `src/routes/_authenticated/leads/$id.tsx`: botão de marcar/desmarcar "não contatar" com autoria via `useSessao().nomeConsultor`.
- Selo "Não contatar" em `src/components/CardLead.tsx` e na tabela de `leads/index.tsx`.
