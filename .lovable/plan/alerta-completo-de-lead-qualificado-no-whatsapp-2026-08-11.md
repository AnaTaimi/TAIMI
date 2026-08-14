# Alerta completo de lead qualificado no WhatsApp

## Situação atual (verificada)

O alerta já existe no fluxo da Ana: os nós `Alertar Consultora?` e `Alerta WhatsApp Consultora` (Evolution API) disparam quando a Ana qualifica o lead, quando o texto indica encaminhamento ou quando o lead pede preço/atendimento humano.

A mensagem enviada hoje traz: temperatura (🔥/🌤/❄️ com Tipo 1/2/3), ticket, data/hora, dentro/fora do horário, nome, WhatsApp, última mensagem do lead e resposta da Ana.

Faltam: **destino**, **período da viagem** e **link direto para o card no painel**.

## O que será feito

1. **Rota de atalho no painel**: `/l/<telefone>` localiza o lead mais recente daquele número e redireciona para o card (`/leads/<id>`). Isso permite colocar um link estável no alerta mesmo antes de existir o id. Se o número ainda não tiver lead, mostra aviso com link para a Fila.
2. **Mensagem de alerta completa**: passa a incluir Destino, Período da viagem, Quantidade de pessoas, selo 💛 quando houver necessidades específicas, o prazo de resposta (15 min para Tipo 3, 2h para Tipo 2) e o link `https://brand-guide-builder-00.lovable.app/l/<telefone>`.
3. Entrego o código do nó `Verifica Qualificacao` pronto para colar no n8n (Save + Publish), cobrindo os dois caminhos: quando a tool `qualificar_lead` gera a mensagem e quando a rede de segurança gera o fallback.

## Teste passo a passo (para você fazer depois da entrega)

1. Abra o painel publicado e faça login; deixe também aberto o WhatsApp da consultora que recebe os alertas.
2. De um **número novo** (que a Ana ainda não atendeu), mande no WhatsApp da TAIMI: `Oi, boa tarde!`
3. Aguarde a resposta da Ana. Nesse ponto **não deve** chegar alerta (lead ainda é curioso).
4. Mande a segunda mensagem: `Quero viajar pra Maceió em dezembro, somos 4 pessoas, sendo uma criança autista.`
5. Mande a terceira, que dispara a qualificação: `Quanto custa esse pacote?`
6. **No WhatsApp da consultora**, confira se o alerta chegou (até ~1 min) com: temperatura, nome, destino (Maceió), período (dezembro), pessoas, aviso 💛, prazo de resposta e o link do card.
7. **Clique no link** do alerta: deve abrir direto o card daquele lead.
8. **Na Fila**, confirme o card na coluna *Aguardando consultor* com o cronômetro de SLA correndo.
9. Abra o card e confira o **histórico** com as 3 mensagens.
10. Clique em **Assumir** e depois em **Abrir WhatsApp** — deve abrir a conversa com o lead.
11. Me avise ao final que eu limpo os registros de teste do banco.

Critério de sucesso: alerta recebido logo após o passo 5, com todos os campos, e o link abrindo o card correto.

## Detalhes técnicos

- Nova rota `src/routes/_authenticated/l/$telefone.tsx`: normaliza o número para `55DDDNÚMERO`, busca em `ana_atendimentos` o registro mais recente daquele telefone e faz `redirect` para `/leads/$id`; estado vazio com link para `/fila` quando não houver.
- Ajuste apenas no texto do alerta (`mensagemConsultor`) do nó `Verifica Qualificacao` e na instrução da tool `qualificar_lead` — nenhuma mudança no schema do banco nem no webhook.
- O número de destino do alerta continua o mesmo que está hoje no nó.
