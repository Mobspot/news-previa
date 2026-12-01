// Painel da operação (30/11/2026, pedido do Sidney): agentes, organograma, ecossistema e os blocos que já existiam
// (funil, últimas ações, quebras e consertos, o que o bairro lê, custo por item). O mesmo código monta o retrato estático
// no build (a página nunca fica em "Carregando") e redesenha no navegador quando o JSON público é lido de novo.
// Vocabulário: sempre "agente". Só nome, papel, estado, contagens, custos e horários; nada de mensagem interna.
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>ESC[c]);
const TZ='America/Sao_Paulo';
const valid=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const dt=s=>valid(s)?new Date(s).toLocaleString('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Sem registro';
const short=s=>valid(s)?new Date(s).toLocaleString('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'sem registro';
const int=n=>new Intl.NumberFormat('pt-BR').format(n);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const brl=n=>!Number.isFinite(n)?'—':n>0&&n<0.01?'menos de R$ 0,01':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const usd=n=>!Number.isFinite(n)?'—':'US$ '+new Intl.NumberFormat('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:4}).format(n);
const plural=(n,um,varios)=>`${int(n)} ${n===1?um:varios}`;
const SIGNAL={erro:'erro',lixo:'item inválido',silencio:'silêncio',nao_rodou:'não rodou'};
const ESTADO={ligado:'Ligado',atrasado:'Atrasado',desligado:'Desligado',pausado:'Pausado',implantacao:'Em implantação'};
const ativo=a=>a.estado!=='implantacao';
const shortSource=s=>String(s??'').replace(/\s*\(.*\)\s*$/,'');

// "ligado" no JSON vira "atrasado" se a última execução passou do intervalo esperado até agora (o JSON pode ter minutos)
export function stateNow(a,now){
  if(a.estado==='ligado'&&valid(a.ultima_execucao)&&now-Date.parse(a.ultima_execucao)>((a.limite_min??20)+5)*60000)return 'atrasado';
  return ESTADO[a.estado]?a.estado:'desligado';
}
const pill=(a,now,curto=false)=>{const s=stateNow(a,now);return `<span class="st st-${s}"><i aria-hidden="true"></i>${ESTADO[s]}${a.motivo&&s!=='ligado'&&!curto?` <small>· ${esc(a.motivo)}</small>`:''}</span>`;};
const seal=a=>a.tipo==='ia'?'<span class="seal seal-ia" title="Usa inteligência artificial (com teto de gasto)">IA</span>':'<span class="seal" title="Automação sem IA: custo de IA zero">sem IA</span>';

export function statusText(p,{live=false}={}){
  const parts=[];
  if(p.demonstracao)parts.push('Demonstração: números sintéticos.');
  else if(p.previa_publica)parts.push('Dados reais da operação, gerados pela própria linha de produção.');
  else if(p.local)parts.push('Prévia local: não comprova conteúdo no ar.');
  parts.push(`${live?'Atualizado em':'Retrato de'} ${dt(p.gerado_em)}.`);
  if(p.monitor_atrasado&&!p.demonstracao)parts.push('Vigia sem batimento recente; verifique a operação.');
  return parts.join(' ');
}

function metrics(p,team,now){
  const crew=team.filter(a=>a.grupo!=='supervisao'&&ativo(a)),on=crew.filter(a=>stateNow(a,now)==='ligado').length;
  const rows=[];
  if(crew.length)rows.push([`${on}<small> de ${crew.length}</small>`,'Agentes ligados agora']);
  rows.push([esc(p.robos.length),'Fontes monitoradas'],[esc(p.capturados_hoje??'—'),'Coletados hoje'],[esc(p.capturados_7dias??'—'),'Coletados em 7 dias'],
   [esc((p.local&&!p.previa_publica?p.itens_na_previa:p.itens_no_ar??p.itens_na_previa)??'—'),p.local&&!p.previa_publica?'Itens na prévia':'Itens no ar'],[`${esc(p.programados??0)} / ${esc(p.expirando??0)}`,'Programados / expirando']);
  return `<div class="metrics">${rows.map(([v,l])=>`<div class="metric"><strong>${v}</strong><span>${l}</span></div>`).join('')}</div>`;
}

function node(a,now,{compact=false}={}){
  if(a.grupo==='supervisao')return `<div class="node node-sup"><b>${esc(a.nome)}</b><span>${esc(a.papel)}</span><span class="node-note">Fora da redação</span></div>`;
  if(compact)return `<div class="chip${a.teste?' chip-test':''}"><b>${esc(a.nome)}</b><span>${esc(shortSource(a.fonte)||a.papel)}${a.teste?' · em teste':''}</span>${pill(a,now,!ativo(a))}</div>`;
  return `<div class="node${a.grupo==='chefia'?' node-chief':''}"><b>${esc(a.nome)} ${seal(a)}</b><span>${esc(a.papel)}</span>${pill(a,now)}</div>`;
}

function org(team,now){
  const sam=team.find(a=>a.grupo==='supervisao'),chief=team.find(a=>a.grupo==='chefia');
  if(!chief)return '';
  const staff=team.filter(a=>a.grupo==='redacao'),crew=team.filter(a=>a.grupo==='apuracao');
  const real=crew.filter(a=>!a.teste),test=crew.filter(a=>a.teste);
  const crewNode=crew.length?`<li class="org-crew"><div class="node node-team"><b>Equipe de apuração</b><span>${plural(real.length,'agente, uma fonte cada','agentes, uma fonte cada')}${test.length?` + ${test.length} em teste`:''}</span></div><ul class="crew">${crew.map(a=>`<li>${node(a,now,{compact:true})}</li>`).join('')}</ul></li>`:'';
  const level2=`<ul class="org-l2">${crewNode}${staff.map(a=>`<li>${node(a,now)}</li>`).join('')}</ul>`;
  const chiefLi=`<li>${node(chief,now)}${level2}</li>`;
  const next=team.filter(a=>!ativo(a));
  const nextRow=next.length?`<div class="org-next"><p class="org-next-title"><b>Chegando na redação</b><span>${plural(next.length,'agente em implantação','agentes em implantação')} · respondem ao ${esc(chief.nome)}</span></p><ul class="crew">${next.map(a=>`<li>${node(a,now,{compact:true})}</li>`).join('')}</ul></div>`:'';
  return `<section class="block" aria-labelledby="org-title"><div class="section-title"><h2 id="org-title">Quem é quem</h2><span>${plural(team.filter(a=>a.grupo!=='supervisao'&&ativo(a)).length,'agente','agentes')} na redação · ${team.filter(a=>a.tipo==='ia'&&a.grupo!=='supervisao'&&ativo(a)).length} com IA${next.length?` · ${next.length} chegando`:''}</span></div>
<ul class="org">${sam?`<li>${node(sam,now)}<ul class="org-l1">${chiefLi}</ul></li>`:chiefLi}</ul>${nextRow}
<p class="legend"><span class="seal seal-ia">IA</span> usa inteligência artificial, com teto de gasto · <span class="seal">sem IA</span> automação, custo de IA zero · <span class="st st-ligado"><i></i>Ligado</span> agendado e rodou no intervalo esperado · <span class="st st-atrasado"><i></i>Atrasado</span> agendado, mas passou do intervalo · <span class="st st-pausado"><i></i>Pausado</span> / <span class="st st-desligado"><i></i>Desligado</span></p></section>`;
}

function ecosystem(p,team){
  const by=id=>team.find(a=>a.id===id),f=(id,i)=>by(id)?.feitos?.[i]?.n;
  const crew=team.filter(a=>a.grupo==='apuracao'&&!a.teste);
  const names=ids=>ids.map(by).filter(Boolean).map(a=>esc(a.nome)).join(', ');
  const num=(n,label)=>count(n)?`<strong>${int(n)}</strong><small>${label}</small>`:'';
  const steps=[
   ['Fonte','Sites oficiais',`Prefeitura, Governo do Estado, CEUs, Senai, CIEE, Metrô, concessionárias de trilhos e outras fontes públicas da Zona Sul.`,num(p.robos.length,'fontes monitoradas')],
   ['Apuração',crew.length?`${crew.length} agentes`:'Equipe de apuração',`${crew.length?crew.map(a=>esc(a.nome)).join(', ')+'. ':''}Visitam a fonte de 40 em 40 minutos (mobilidade, a cada 12) e só guardam item da Zona Sul, com data e validade.`,num(p.capturados_7dias,'itens novos em 7 dias')],
   ['Redação',names(['lois'])||'Redação','Escreve a matéria só com o que a fonte oficial diz.',num(f('lois',0),'textos escritos')],
   ['Revisão',names(['lex'])||'Revisão','Confere cada dado contra a fonte. Aprova, devolve uma vez ou reprova.',num(f('lex',0),'aprovadas')+(count(f('lex',2))?`<small> · ${int(f('lex',2))} reprovadas</small>`:'')],
   ['Imagem',names(['jimmy'])||'Imagem','Foto oficial ou foto do local com licença e crédito; ilustração só em último caso.',num(f('jimmy',0),'imagens aplicadas')],
   ['Publicação',names(['perry'])||'Publicação','Monta o site item a item, tira do ar o que venceu e publica.',num(p.previa_publica||!p.local?(p.itens_no_ar??p.itens_na_previa):p.itens_na_previa,'no ar agora')],
   ['Vigia',names(['krypto'])||'Vigia','Confere fontes e linha de produção a cada 10 min e o sistema a cada 2 min. Quebrou, abre conserto.',num(f('krypto',1),'quebras detectadas')+(count(f('krypto',2))?`<small> · ${int(f('krypto',2))} resolvidas</small>`:'')],
  ];
  const chief=by('clark');
  return `<section class="block" aria-labelledby="eco-title"><div class="section-title"><h2 id="eco-title">Ecossistema Planeta Zona Sul</h2><span>Como o conjunto funciona, da fonte ao bairro</span></div>
<p class="eco-intro">Cada etapa tem um agente responsável e deixa registro.${chief?` <b>${esc(chief.nome)}</b>, o chefe da redação, recebe a pauta e decide o que entra primeiro;`:''} a IA só trabalha na redação, na revisão, na imagem e na conversa da chefia, sempre dentro do teto de gasto${p.ia&&Number.isFinite(p.ia.teto_dia_usd)?` (${usd(p.ia.teto_dia_usd)} por dia)`:''}.</p>
<ol class="eco">${steps.map(([etapa,quem,texto,n],i)=>`<li><span class="eco-n">${i+1}</span><h3>${etapa}</h3><p class="eco-who">${quem}</p><p>${texto}</p>${n?`<p class="eco-num">${n}</p>`:''}</li>`).join('')}</ol></section>`;
}

function card(a,now,robo){
  const feitos=(a.feitos??[]).map(x=>`<div><dt>${esc(x.rotulo)}</dt><dd>${int(x.n)}</dd></div>`).join('');
  if(!ativo(a))return `<article class="agent agent-next"><header><h3>${esc(a.nome)}</h3>${seal(a)}</header><p class="role">${esc(a.papel)}</p>${pill(a,now)}${a.descricao?`<p class="desc">${esc(a.descricao)}</p>`:''}<p class="when">Ainda não roda: entra no ar com a etapa de ${a.grupo==='social'?'redes sociais':'entrada por e-mail'}.</p></article>`;
  const custo=a.tipo==='ia'?`<p class="cost-line"><b>${brl(a.custo?.brl)}</b> · ${usd(a.custo?.usd)} · ${plural(a.custo?.chamadas??0,'chamada de IA','chamadas de IA')}</p>`:'<p class="cost-line">Custo de IA: <b>zero</b> (automação sem IA)</p>';
  const when=a.grupo==='apuracao'?`Última coleta: ${short(a.ultima_execucao)}`:a.id==='clark'?`Última conversa: ${short(a.ultimo_trabalho)}`:a.grupo==='social'?(a.ultimo_post?`Último post: <a href="${esc(a.ultimo_post.url)}" rel="noopener">${esc(a.ultimo_post.titulo)}</a> · ${short(a.ultimo_post.em)}`:`Última leitura dos directs: ${short(a.ultima_execucao)} · nenhum post ainda`):`Último trabalho: ${short(a.ultimo_trabalho??a.ultima_execucao)}`;
  const watch=a.sinal?`<p class="signal">Sinal do vigia: ${esc(SIGNAL[a.sinal]??a.sinal)}</p>`:robo&&robo.estado==='quebrado'?'<p class="signal">Precisa de atenção</p>':'';
  return `<article class="agent${a.grupo==='apuracao'?' agent-crew':''}${a.teste?' agent-test':''}"><header><h3>${esc(a.nome)}</h3>${seal(a)}</header><p class="role">${esc(a.papel)}${a.teste?' · em teste':''}</p>${a.fonte?`<p class="covers">Cobre: ${esc(a.fonte)}</p>`:''}${pill(a,now)}${a.descricao?`<p class="desc">${esc(a.descricao)}</p>`:''}<p class="when">${when}</p>${watch}${feitos?`<dl class="done">${feitos}</dl>`:''}${custo}</article>`;
}

function cards(p,team,now){
  const staff=team.filter(a=>a.grupo==='chefia'||a.grupo==='redacao'||(ativo(a)&&(a.grupo==='social'||a.grupo==='entrada'))),crew=team.filter(a=>a.grupo==='apuracao'),next=team.filter(a=>!ativo(a));
  const robo=id=>p.robos.find(r=>r.id===id);
  // fonte monitorada que ainda não ganhou agente no cadastro continua aparecendo (com o nome da fonte)
  const orphans=p.robos.filter(r=>!crew.some(a=>a.fonte_id===r.id)).map(r=>({id:r.id,nome:r.nome,papel:'Apuração',grupo:'apuracao',tipo:'automacao',estado:r.estado==='ok'?'ligado':r.estado==='aguardando'?'pausado':'atrasado',ultima_execucao:r.ultima_coleta,sinal:r.sinal,limite_min:24*60}));
  const all=[...crew,...orphans];
  return `${staff.length?`<section class="block" aria-labelledby="staff-title"><div class="section-title"><h2 id="staff-title">A redação, agente por agente</h2><span>Estado agora, o que já fez e quanto custou</span></div><div class="agents">${staff.map(a=>card(a,now)).join('')}</div></section>`:''}
${next.length?`<section class="block" id="implantacao" aria-labelledby="next-title"><div class="section-title"><h2 id="next-title">Chegando na redação</h2><span>Papel definido · entram no ar na próxima etapa</span></div><div class="agents">${next.map(a=>card(a,now)).join('')}</div></section>`:''}
<section class="block" id="apuracao" aria-labelledby="crew-title"><div class="section-title"><h2 id="crew-title">Equipe de apuração</h2><span>Um agente por fonte oficial · estado do vigia e última coleta</span></div>${all.length?`<div class="agents agents-crew">${all.map(a=>card(a,now,robo(a.fonte_id??a.id))).join('')}</div>`:'<p class="empty">Nenhuma fonte monitorada ainda.</p>'}</section>`;
}

// Mapa por função (30/11, sugestão aceita no recado do Sidney): quem fazia cada parte da operação e que agente faz agora.
function roles(p,team,now){
  const fs=Array.isArray(p.funcoes)?p.funcoes:[];if(!fs.length)return '';
  const by=id=>team.find(a=>a.id===id),crew=team.filter(a=>a.grupo==='apuracao'&&!a.teste);
  const who=a=>`<li><b>${esc(a.nome)}</b><span>${esc(a.papel)}</span>${pill(a,now,true)}</li>`;
  return `<section class="block" id="funcoes" aria-labelledby="roles-title"><div class="section-title"><h2 id="roles-title">Mapa por função</h2><span>Quem fazia cada parte e quem faz agora</span></div><div class="roles">${fs.map(f=>{const list=f.agentes.map(by).filter(Boolean);return `<article class="role-card"><h3>${esc(f.nome)}</h3>${f.antes?`<p class="role-before"><small>Antes</small>${esc(f.antes)}</p>`:''}<p class="role-now"><small>Agora</small></p><ul>${list.map(who).join('')}${(f.tarefas??[]).map(x=>{const a=by(x.agente);return a?`<li><b>${esc(a.nome)}</b><span>${esc(x.nome)}</span>${pill({...a,estado:x.estado,motivo:null},now,true)}</li>`:'';}).join('')}${f.apuracao&&crew.length?`<li><b>Equipe de apuração</b><span>${plural(crew.length,'agente','agentes')}, uma fonte cada</span></li>`:''}</ul></article>`;}).join('')}</div></section>`;
}
// Reprovadas pelo Lex (30/11, recado do Sidney 15h24): prova de que existe conferência. Só data, fonte, título curto e
// o motivo em frase simples (lib/panel.mjs#motivoSimples); nunca o texto interno da revisão.
const CAT={agenda:'Agenda',cursos:'Cursos',vagas:'Vagas',servicos:'Serviços',noticias:'Notícias',mobilidade:'Mobilidade'};
function rejections(p){
  const r=p.reprovadas;if(!r||!Array.isArray(r.itens))return '';
  const rows=r.itens.map(x=>`<li><time datetime="${esc(x.em)}">${short(x.em)}</time><div><strong>${esc(x.titulo??x.fonte)}</strong><small>${x.post?'Post nas redes · ':''}${esc(x.fonte)}${CAT[x.categoria]?` · ${CAT[x.categoria]}`:''}</small><p>${esc(x.motivo)}</p></div></li>`).join('');
  return `<section class="block" id="reprovadas" aria-labelledby="rej-title"><div class="section-title"><h2 id="rej-title">Reprovadas pelo Lex</h2><span>Na dúvida, não publica · ${plural(r.total,r.itens.some(x=>x.post)?'item barrado':'matéria barrada',r.itens.some(x=>x.post)?'itens barrados':'matérias barradas')}${r.total>r.itens.length?` · ${r.itens.length} mais recentes`:''}</span></div>${rows?`<ol class="rejections">${rows}</ol>`:'<p class="empty">Nenhuma matéria reprovada até agora.</p>'}</section>`;
}
function controls(p){
  const cs=Array.isArray(p.controles)?p.controles:[];if(!cs.length)return '';
  return `<section class="block" id="controles" aria-labelledby="ctl-title"><div class="section-title"><h2 id="ctl-title">Controle da entrada de pautas</h2><span>Espaço reservado · a chave fica no Telegram do Clark ou em área com login, nunca nesta página</span></div><div class="controls">${cs.map(c=>`<article class="control"><h3>${esc(c.nome)}</h3><span class="st st-${ESTADO[c.estado]?c.estado:'implantacao'}"><i aria-hidden="true"></i>${ESTADO[c.estado]??ESTADO.implantacao}</span>${c.descricao?`<p>${esc(c.descricao)}</p>`:''}</article>`).join('')}</div></section>`;
}

function pipeline(p){
  const stages=Array.isArray(p.esteira)?p.esteira:[{etapa:'Fonte',quantidade:p.robos.length},{etapa:'Coleta',quantidade:p.capturados_hoje},{etapa:'Redação'},{etapa:'Revisão'},{etapa:'No ar',quantidade:p.itens_no_ar}];
  return `<section class="block" aria-labelledby="pipeline-title"><div class="section-title"><h2 id="pipeline-title">Da fonte ao bairro</h2><span>O funil agora</span></div><ol id="pipeline" class="pipeline">${stages.map(s=>`<li><h3>${esc(s.etapa)}</h3><strong>${count(s.quantidade)?int(s.quantidade):'Sem registro'}</strong><span>${esc(s.unidade??'')}</span>${s.exemplo===true?'<span class="example-badge">exemplo</span>':''}</li>`).join('')}</ol><p class="pipeline-note">Contagens de cada etapa; sem registro não significa zero.</p></section>`;
}

function costs(p,team){
  const ia=team.filter(a=>a.tipo==='ia'&&a.grupo!=='supervisao'),free=team.filter(a=>a.tipo!=='ia'&&a.grupo!=='supervisao');
  const per=p.custo?`<div class="per-item"><small>Custo por item publicado</small><strong>${brl(p.custo.por_item_brl)}</strong><p>${int(p.custo.itens_publicados)} itens publicados · período ${esc(p.custo.periodo)}</p></div>`:'';
  const table=ia.length?`<table class="costs"><thead><tr><th scope="col">Agente</th><th scope="col">Chamadas de IA</th><th scope="col">US$</th><th scope="col">R$</th></tr></thead><tbody>${ia.map(a=>`<tr><th scope="row">${esc(a.nome)}<small>${esc(a.papel)}</small></th><td>${int(a.custo?.chamadas??0)}</td><td>${usd(a.custo?.usd)}</td><td>${brl(a.custo?.brl)}</td></tr>`).join('')}${free.length?`<tr class="free"><th scope="row">${free.length} agentes sem IA<small>${esc(free.map(a=>a.nome).join(', '))}</small></th><td>0</td><td>${usd(0)}</td><td>${brl(0)}</td></tr>`:''}</tbody>${p.custo_total?`<tfoot><tr><th scope="row">Total desde o início</th><td>${int(p.custo_total.chamadas)}</td><td>${usd(p.custo_total.usd)}</td><td>${brl(p.custo_total.brl)}</td></tr></tfoot>`:''}</table>`:'';
  const cap=p.ia&&Number.isFinite(p.ia.teto_dia_usd)?`<p class="cap">Teto de IA: ${usd(p.ia.teto_dia_usd)} por dia e ${usd(p.ia.teto_mes_usd)} por mês. Hoje: ${usd(p.ia.hoje_usd)}. No mês: ${usd(p.ia.mes_usd)}.${p.ia.ligada?'':' IA desligada agora.'}</p>`:'';
  if(!table&&!per)return `<section class="block" id="cost" aria-labelledby="cost-title"><div class="section-title"><h2 id="cost-title">Quanto custa</h2></div><p class="empty">Sem registro de custo ainda.</p></section>`;
  return `<section class="block" id="cost" aria-labelledby="cost-title"><div class="section-title"><h2 id="cost-title">Quanto custa</h2><span>Gasto real com IA, por agente${p.cambio_brl_por_usd?` · câmbio R$ ${esc(String(p.cambio_brl_por_usd).replace('.',','))}`:''}</span></div><div class="cost-grid"><div>${table}${cap}</div>${per}</div></section>`;
}

const VERB={coletou:['Coletou',a=>`coletou ${plural(a.quantidade??0,'item novo','itens novos')}`],redigiu:['Redigiu',()=>'escreveu uma matéria'],revisou:['Revisou',()=>'revisou'],aprovou:['Aprovou',()=>'aprovou uma matéria'],devolveu:['Devolveu',()=>'devolveu uma matéria para reescrita'],reprovou:['Reprovou',()=>'reprovou uma matéria'],ilustrou:['Ilustrou',()=>'pôs a imagem de uma matéria'],publicou:['Publicou',a=>`publicou ${plural(a.quantidade??0,'matéria','matérias')}`],expirou:['Expirou',a=>`tirou do ar ${plural(a.quantidade??0,'item vencido','itens vencidos')}`],quebrou:['Quebrou',()=>'achou uma quebra'],consertou:['Consertou',()=>'confirmou a volta ao normal']};
function timeline(p){
  const rows=(Array.isArray(p.acoes)?p.acoes:[]).slice(0,20).filter(a=>VERB[a.acao]).map(a=>{
   const [verb,say]=VERB[a.acao],qty=count(a.quantidade)?` · ${plural(a.quantidade,'item','itens')}`:'';
   const text=a.agente?`<strong>${esc(a.agente)}</strong> ${say(a)}<span class="src"> · ${esc(a.fonte)}</span>`:`<strong>${verb} · ${esc(a.fonte)}${qty}</strong>`;
   return `<li>${text}<time datetime="${esc(a.em)}">${dt(a.em)}</time>${a.exemplo===true?'<span class="example-badge">exemplo</span>':''}</li>`;});
  return `<section class="block" aria-labelledby="timeline-title"><div class="section-title"><h2 id="timeline-title">Últimas ações</h2><span>Até 20 registros, mais recentes primeiro</span></div><ol id="timeline" class="timeline">${rows.join('')||'<li>Nenhuma ação registrada.</li>'}</ol></section>`;
}

function incidents(p){
  const rows=p.incidentes.map(inc=>`<article class="incident">${[['Onde / sinal',`${esc(inc.fonte)} · ${esc(SIGNAL[inc.sinal]??inc.sinal)}`],['Quebrou',dt(inc.quebrou_em)],['Voltou',inc.voltou_em?dt(inc.voltou_em):'Em aberto'],['Recuperação',inc.voltou_em?`${esc(inc.duracao_min)} min · ${inc.consertado_por==='sozinho'?'voltou sozinho':'consertado por '+esc(inc.consertado_por)}`:'Aguardando conserto']].map(([l,v])=>`<div><small>${l}</small><strong>${v}</strong></div>`).join('')}</article>`);
  return `<section class="block" id="incidents" aria-labelledby="inc-title"><div class="section-title"><h2 id="inc-title">Quebras e consertos</h2><span>O histórico também faz parte da notícia</span></div>${rows.join('')||'<p class="empty">Nenhuma quebra registrada.</p>'}</section>`;
}

function ranking(p){
  const list=(Array.isArray(p.ranking)?p.ranking:[]).filter(x=>/^\/(agenda|cursos|vagas|servicos|noticias|mobilidade)\/[a-z0-9-]+\/$/.test(x.url));
  return `<section class="block" id="ranking" aria-labelledby="rank-title"><div class="section-title"><h2 id="rank-title">O que o bairro está lendo</h2><span>Matérias mais abertas</span></div>${list.length?`<ol class="rank">${list.map(x=>`<li><a href="https://news.mobspot.com.br${esc(x.url)}">${esc(x.titulo)} · ${int(x.cliques)} cliques</a></li>`).join('')}</ol>`:'<p class="empty">Ainda sem medição de leitura: o portal não tem contador de visitas. Quando tiver, as matérias mais abertas aparecem aqui.</p>'}</section>`;
}

// Regra do Sidney (30/11 23h22): todo link para fora do portal abre em outra aba, com rel noopener (sponsored/nofollow ficam).
// Usado no build (todas as páginas .html) e aqui no painel, que também redesenha no navegador.
export function externos(html,host='news.mobspot.com.br'){
  return String(html).replace(/<a\b([^>]*)>/gi,(tag,attrs)=>{
    const h=/\shref="(https?:\/\/[^"]*)"/i.exec(attrs);if(!h)return tag;
    let u;try{u=new URL(h[1].replace(/&amp;/g,'&'));}catch{return tag;}
    if(u.hostname===host)return tag;
    let a=/\starget=/i.test(attrs)?attrs.replace(/\starget=("[^"]*"|'[^']*'|[^\s>]+)/i,' target="_blank"'):attrs+' target="_blank"';
    const r=/\srel="([^"]*)"/i.exec(a);
    if(r){const rel=r[1].split(/\s+/).filter(Boolean);if(!rel.includes('noopener'))rel.push('noopener');a=a.replace(r[0],` rel="${rel.join(' ')}"`);}else a+=' rel="noopener"';
    return `<a${a}>`;
  });
}

export function renderPanel(p,now=Date.parse(p.gerado_em)){
  const team=Array.isArray(p.agentes)?p.agentes:[];
  return externos([metrics(p,team,now),org(team,now),roles(p,team,now),ecosystem(p,team),controls(p),cards(p,team,now),pipeline(p),costs(p,team),`<div class="two">${timeline(p)}<div>${incidents(p)}${ranking(p)}</div></div>`,rejections(p)].join('\n'));
}
export const validPanel=p=>p&&p.v===1&&Array.isArray(p.robos)&&Array.isArray(p.incidentes);
