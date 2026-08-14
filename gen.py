import json
d=json.load(open('.ana-wf.json'))['workflow']
N={n['name']:n for n in d['nodes']}
URL="https://project--b81133c0-a866-4bbc-98e3-c0145a763500-dev.lovable.app/api/public/webhook-ana"
TOK="taimi_ana_9f4c2b7ae15d4c8fbb2e6a1d73c05e42"
w=N['Webhook Dashboard Lovable']
w['parameters']['url']=URL
for h in w['parameters']['headerParameters']['parameters']:
    if h['name']=='x-ana-token': h['value']=TOK
w['parameters']['jsonBody']="={{ JSON.stringify({ evento: 'atendimento_ana', payload: $('Verifica Qualificacao').item.json.registro_para_salvar }) }}"
N['Supabase: Salvar Atendimento']['disabled']=True

CRED={'Modelo Claude':("anthropicApi","E4FJdYwempd0jeOw","Anthropic account"),
 'Memoria Redis':("redis","PwkPzeDEKMWME4sl","Redis account"),
 'Redis: Guarda Mensagem':("redis","PwkPzeDEKMWME4sl","Redis account"),
 'Redis: Le Buffer':("redis","PwkPzeDEKMWME4sl","Redis account"),
 'Redis: Limpa Buffer':("redis","PwkPzeDEKMWME4sl","Redis account"),
 'Envia Resposta ao Lead':("evolutionApi","eK95XChgjnb1MzPY","Evolution account"),
 'Alerta WhatsApp Consultora':("evolutionApi","eK95XChgjnb1MzPY","Evolution account")}

def cfg(n):
    c={'name':n['name'],'parameters':n['parameters'],'position':n['position']}
    if n.get('disabled'): c['disabled']=True
    if n.get('onError'): c['onError']=n['onError']
    if n['name'] in CRED:
        t,i,nm=CRED[n['name']]; c['credentials']={t:{'id':i,'name':nm}}
    if n['name']=='Ana':
        c['subnodes']={'model':'MODEL','memory':'MEM','tools':'TOOLS'}
    return c

def js(v,ind=2):
    s=json.dumps(v,ensure_ascii=False,indent=2)
    return s.replace('\n','\n'+' '*ind)

def decl(var,n,fn='node'):
    c=cfg(n)
    body=js(c)
    if n['name']=='Ana':
        body=body.replace('"MODEL"','modeloClaude').replace('"MEM"','memoriaRedis').replace('"TOOLS"','[toolQualificar, toolRegistrar]').replace('"subnodes"','subnodes')
    return "const %s = %s({\n  type: %s,\n  version: %s,\n  config: %s\n});\n"%(var,fn,json.dumps(n['type']),n['typeVersion'],body)

vars={'Webhook Evolution':('webhookEvolution','trigger'),
'Captura e Filtra':('capturaFiltra','node'),
'Redis: Guarda Mensagem':('redisGuarda','node'),
'Aguarda 8s':('aguarda8s','node'),
'Redis: Le Buffer':('redisLe','node'),
'Lead Parou de Digitar?':('leadParou','ifElse'),
'Redis: Limpa Buffer':('redisLimpa','node'),
'Monta Mensagem':('montaMensagem','node'),
'Modelo Claude':('modeloClaude','languageModel'),
'Memoria Redis':('memoriaRedis','memory'),
'Tool: Qualificar Lead':('toolQualificar','tool'),
'Tool: Registrar Atendimento':('toolRegistrar','tool'),
'Ana':('ana','node'),
'Envia Resposta ao Lead':('enviaResposta','node'),
'Verifica Qualificacao':('verificaQualificacao','node'),
'Alertar Consultora?':('alertarConsultora','ifElse'),
'Alerta WhatsApp Consultora':('alertaWhatsapp','node'),
'Registrar no Dashboard?':('registrarDashboard','ifElse'),
'Supabase: Salvar Atendimento':('supabaseSalvar','node'),
'Webhook Dashboard Lovable':('webhookLovable','node')}

out=["import { workflow, node, trigger, sticky, ifElse, languageModel, memory, tool } from '@n8n/workflow-sdk';\n"]
for name,(v,fn) in vars.items():
    out.append(decl(v,N[name],fn))
sticky_c=N['Sticky Note ab868a29']['parameters']
out.append("""
export default workflow('NX4l1cHfQ91umOg0', %s)
  .add(webhookEvolution)
  .to(capturaFiltra)
  .to(redisGuarda)
  .to(aguarda8s)
  .to(redisLe)
  .to(leadParou.onTrue(redisLimpa.to(montaMensagem.to(ana.to(enviaResposta.to(verificaQualificacao))))))
  .add(verificaQualificacao)
  .to(alertarConsultora.onTrue(alertaWhatsapp))
  .add(verificaQualificacao)
  .to(registrarDashboard.onTrue(webhookLovable.to(supabaseSalvar)))
  .add(sticky(%s, [], { color: %s }));
"""%(json.dumps(d['name'],ensure_ascii=False),json.dumps(sticky_c['content'],ensure_ascii=False),sticky_c.get('color',3)))
open('.ana-wf.sdk.js','w').write('\n'.join(out))
print(len('\n'.join(out)))
