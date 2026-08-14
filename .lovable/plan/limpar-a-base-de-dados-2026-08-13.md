# Limpar a base de dados

Apagar todos os registros de atendimentos e mensagens para começar um novo teste do zero.

## O que será feito

1. Remover todas as mensagens do histórico (`ana_mensagens`).
2. Remover todos os atendimentos/leads (`ana_atendimentos`).
3. Confirmar que as duas tabelas ficaram com 0 registros.

## O que NÃO será tocado

- Consultores cadastrados (incluindo o número 5586999718941).
- Usuários e papéis de acesso.
- Estrutura das tabelas, políticas de segurança e o webhook da Ana.

Depois da limpeza, o painel volta vazio e os próximos atendimentos da Ana no WhatsApp entram como leads novos.
