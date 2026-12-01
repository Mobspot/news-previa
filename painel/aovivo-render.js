// Painel ao vivo (01/12/2026; Sidney aprovou o ao vivo de 5 s em 30/11 18h21 e pediu métricas em 30/11 23h14).
// Lê o ao-vivo.json (gerado sem IA na agencia-01 a cada 5 s, servido por pzs.mobspot.com.br) e monta 3 blocos:
// "Agora na redação" (estado dos agentes, últimos 10 eventos, contadores do dia), "Audiência" (Umami, só números
// agregados) e "Instagram". Cada folha que muda tem data-k: patch() troca só essas folhas, sem redesenhar a página.
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>ESC[c]);
const TZ='America/Sao_Paulo';
const valid=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const hora=s=>valid(s)?new Date(s).toLocaleString('pt-BR',{timeZone:TZ,hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—';
const diaHora=s=>valid(s)?new Date(s).toLocaleString('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}):'—';
const num=n=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR').format(n):'—';
const brl=n=>!Number.isFinite(n)?'—':n>0&&n<0.01?'menos de R$ 0,01':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(n);
const ESTADO={ligado:'Ligado',atrasado:'Atrasado',desligado:'Desligado',pausado:'Pausado',implantacao:'Em implantação'};
const DISP={desktop:'Computador',laptop:'Notebook',mobile:'Celular',tablet:'Tablet'};
let paises=null;try{paises=new Intl.DisplayNames(['pt-BR'],{type:'region'});}catch{}
const pais=c=>{try{return paises?.of(String(c).toUpperCase())??c;}catch{return c;}};
const k=(chave,html,tag='span',extra='')=>`<${tag} data-k="${esc(chave)}"${extra}>${html}</${tag}>`;

export function tempo(s){
  if(!Number.isFinite(s)||s<=0)return '0 s';
  const m=Math.floor(s/60),r=Math.round(s%60);
  return m?`${m} min${r?` ${r} s`:''}`:`${r} s`;
}
export function ha(iso,now){
  if(!valid(iso))return '';
  const s=Math.max(0,Math.round((now-Date.parse(iso))/1000));
  if(s<60)return `há ${s} s`;if(s<3600)return `há ${Math.floor(s/60)} min`;if(s<86400)return `há ${Math.floor(s/3600)} h`;
  return `há ${Math.floor(s/86400)} d`;
}
export const validAoVivo=d=>!!d&&d.v===1&&valid(d.gerado_em)&&Array.isArray(d.agentes)&&Array.isArray(d.eventos);

// fonte: 'vivo' (endpoint de 5 s), 'retrato' (JSON estático do build) ou 'reconectando'
export function selo(d,now,fonte){
  const idade=valid(d?.gerado_em)?(now-Date.parse(d.gerado_em))/1000:Infinity;
  if(fonte==='vivo'&&idade<30)return {classe:'vivo',texto:'AO VIVO'};
  if(fonte==='reconectando')return {classe:'espera',texto:'RECONECTANDO'};
  return {classe:'retrato',texto:'RETRATO'};
}

function agora(d,now,fonte){
  const h=d.hoje??{},s=selo(d,now,fonte);
  const cont=[['coletas','Coletas hoje'],['itens_novos','Itens novos hoje'],['textos','Textos escritos hoje'],['aprovadas','Aprovadas hoje'],['reprovadas','Reprovadas hoje'],['publicadas','Publicadas hoje'],['no_ar','No ar agora']];
  const ag=d.agentes.map(a=>`<li>${k(`ag-${a.id}-st`,`<i aria-hidden="true"></i>${esc(ESTADO[a.estado]??ESTADO.desligado)}`,'span',` class="st st-${ESTADO[a.estado]?esc(a.estado):'desligado'}"`)}<b>${esc(a.nome)}</b>${k(`ag-${a.id}-acao`,esc(a.acao??'Sem ação registrada'),'span',' class="av-acao"')}${k(`ag-${a.id}-em`,valid(a.em)?`${hora(a.em)} · ${ha(a.em,now)}`:'—','time',` class="av-em"`)}</li>`).join('');
  const ev=d.eventos.slice(0,10).map((e,i)=>`<li>${k(`ev-${i}-t`,esc(e.texto))}${k(`ev-${i}-em`,`${hora(e.em)} · ${ha(e.em,now)}`,'time')}</li>`).join('');
  return `<section class="block av" aria-labelledby="av-title"><div class="section-title"><h2 id="av-title">Agora na redação ${k('selo',esc(s.texto),'span',` class="av-selo av-${s.classe}" role="status"`)}</h2>${k('gerado',`Dados de ${hora(d.gerado_em)} · atualiza a cada ${esc(d.intervalo_s??5)} s`)}</div>
<div class="metrics av-hoje">${cont.map(([c,l])=>`<div class="metric">${k(`hoje-${c}`,num(h[c]),'strong')}<span>${l}</span></div>`).join('')}<div class="metric">${k('hoje-custo',brl(h.custo_ia_brl),'strong')}<span>Gasto de IA hoje</span></div></div>
<div class="two av-two"><div><h3 class="av-h3">Cada agente agora</h3><ul class="av-agentes">${ag}</ul></div><div><h3 class="av-h3">Últimos 10 eventos</h3><ol class="av-eventos">${ev||'<li>Nenhum evento registrado.</li>'}</ol></div></div></section>`;
}

function lista(chave,itens,rotulo,fmt=x=>x){
  if(!Array.isArray(itens)||!itens.length)return `<div class="av-lista"><h3 class="av-h3">${rotulo}</h3><p class="empty">${k(`${chave}-vazio`,'Sem visitas no período.')}</p></div>`;
  const max=Math.max(...itens.map(i=>i.n||0),1);
  return `<div class="av-lista"><h3 class="av-h3">${rotulo}</h3><ol>${itens.map((i,n)=>`<li>${k(`${chave}-${n}-x`,esc(fmt(i.x)))}${k(`${chave}-${n}-n`,num(i.n),'b')}${k(`${chave}-${n}-bar`,'','i',` class="av-barra" style="width:${Math.round(100*(i.n||0)/max)}%"`)}</li>`).join('')}</ol></div>`;
}

function audiencia(a){
  if(!a||!['ok','atrasado'].includes(a.estado))return `<section class="block av" aria-labelledby="aud-title"><div class="section-title"><h2 id="aud-title">Audiência</h2><span>Contador próprio, sem cookie</span></div><p class="empty">${k('aud-estado','A medição de visitas está começando. Os números aparecem aqui assim que o contador responder.')}</p></section>`;
  const h=a.hoje??{},s=a.d7??{},serie=Array.isArray(a.serie_7d)?a.serie_7d:[];
  const top=Math.max(...serie.map(x=>x.visitas||0),1);
  const cards=[['visitas','Visitas'],['pessoas','Pessoas únicas'],['paginas_vistas','Páginas vistas'],['tempo_medio_s','Tempo médio'],['rejeicao_pct','Saíram na 1ª página']];
  const v=(o,c)=>c==='tempo_medio_s'?tempo(o[c]):c==='rejeicao_pct'?`${num(o[c])}%`:num(o[c]);
  const ret=s.pessoas?(s.visitas/s.pessoas).toFixed(1).replace('.',','):'—';
  const cl=a.cliques??{},anuncios=Object.entries(cl.anuncios??{});
  return `<section class="block av" aria-labelledby="aud-title"><div class="section-title"><h2 id="aud-title">Audiência</h2>${k('aud-sub',`Contador próprio, sem cookie e sem guardar IP · ${num(a.ativos_agora)} no site agora${a.estado==='atrasado'?' · números de alguns minutos atrás':''}`)}</div>
<div class="av-aud"><table class="av-tab"><thead><tr><th scope="col"></th><th scope="col">Hoje</th><th scope="col">7 dias</th></tr></thead><tbody>${cards.map(([c,l])=>`<tr><th scope="row">${l}</th><td>${k(`h-${c}`,v(h,c))}</td><td>${k(`s-${c}`,v(s,c))}</td></tr>`).join('')}<tr><th scope="row">Visitas por pessoa (retorno)</th><td>—</td><td>${k('s-retorno',ret)}</td></tr></tbody></table>
<figure class="av-graf"><figcaption>Visitas por dia, últimos 7 dias</figcaption><ol>${serie.map((x,i)=>`<li>${k(`g-${i}-n`,num(x.visitas),'b')}${k(`g-${i}-bar`,'','i',` style="height:${Math.max(2,Math.round(100*(x.visitas||0)/top))}%" title="${esc(num(x.visitas))} visitas, ${esc(num(x.paginas))} páginas"`)}<small>${esc(String(x.dia).slice(8,10))}/${esc(String(x.dia).slice(5,7))}</small></li>`).join('')}</ol></figure></div>
<div class="av-listas">${lista('pag',a.paginas,'Páginas mais lidas (7 dias)')}${lista('cid',a.cidades,'Cidades')}${lista('est',a.estados,'Estados',x=>String(x).replace(/^[A-Z]{2}-/,''))}${lista('pais',a.paises,'Países',pais)}${lista('disp',a.dispositivos,'Dispositivos',x=>DISP[x]??x)}${lista('ref',a.referencias,'De onde vieram',x=>x==='(direto)'?'Direto ou app':x)}</div>
<p class="av-cliques">Cliques em 7 dias: ${anuncios.length?anuncios.map(([n,q],i)=>`anúncio ${esc(n)} ${k(`cl-a-${i}`,num(q),'b')}`).join(' · '):`anúncios ${k('cl-a-0',num(0),'b')}`} · "Siga no Instagram" ${k('cl-ig',num(cl.siga_instagram??0),'b')}</p></section>`;
}

function instagram(ig){
  if(!ig||!['ok','atrasado'].includes(ig.estado))return `<section class="block av" aria-labelledby="ig-title"><div class="section-title"><h2 id="ig-title">Instagram</h2><span>@planetazonasul</span></div><p class="empty">${k('ig-estado','Números do Instagram indisponíveis agora.')}</p></section>`;
  const ins=ig.insights??{},ok=ins.estado==='ok';
  const cards=[['seguidores','Seguidores',num(ig.seguidores)],['posts','Posts',num(ig.posts)],['curtidas','Curtidas (últimos posts)',num(ig.curtidas)],['comentarios','Comentários (últimos posts)',num(ig.comentarios)],
    ['alcance','Alcance em 7 dias',ok?num(ins.alcance_7d):'aguardando permissão'],['views','Visualizações em 7 dias',ok?num(ins.visualizacoes_7d):'aguardando permissão']];
  const posts=(ig.ultimos??[]).map((p,i)=>`<li>${k(`igp-${i}`,`<a href="${esc(p.link)}" rel="noopener" target="_blank">Post de ${esc(diaHora(p.em))}</a> · ${num(p.curtidas)} curtidas · ${num(p.comentarios)} comentários`)}</li>`).join('');
  return `<section class="block av" aria-labelledby="ig-title"><div class="section-title"><h2 id="ig-title">Instagram</h2>${k('ig-sub',`<a href="https://www.instagram.com/${esc(ig.usuario??'planetazonasul')}/" rel="noopener" target="_blank">@${esc(ig.usuario??'planetazonasul')}</a> · lido às ${hora(ig.atualizado_em)}`)}</div>
<div class="metrics av-ig">${cards.map(([c,l,v])=>`<div class="metric${v==='aguardando permissão'?' av-pend':''}">${k(`ig-${c}`,esc(v),'strong')}<span>${l}</span></div>`).join('')}</div>${posts?`<ol class="av-posts">${posts}</ol>`:''}</section>`;
}

export function renderAoVivo(d,now=Date.now(),fonte='retrato'){
  if(!validAoVivo(d))return '';
  return [agora(d,now,fonte),audiencia(d.audiencia),instagram(d.instagram)].join('\n');
}

// Troca só as folhas [data-k] que mudaram. Se o conjunto de chaves mudou (agente novo, lista maior), troca o bloco todo.
const ATTRS=['class','style','title','href','datetime'];
export function patch(root,html,tpl){
  tpl.innerHTML=html;
  const novo=tpl.content,chaves=el=>[...el.querySelectorAll('[data-k]')].map(e=>e.dataset.k).join('|');
  if(!root.querySelector('[data-k]')||chaves(root)!==chaves(novo)){root.replaceChildren(...novo.childNodes);tpl.innerHTML='';return -1;}
  const velho=new Map([...root.querySelectorAll('[data-k]')].map(e=>[e.dataset.k,e]));
  let n=0;
  for(const e of novo.querySelectorAll('[data-k]')){
    const o=velho.get(e.dataset.k);let mudou=false;
    if(o.innerHTML!==e.innerHTML){o.innerHTML=e.innerHTML;mudou=true;}
    for(const a of ATTRS){const v=e.getAttribute(a);if(o.getAttribute(a)!==v){v===null?o.removeAttribute(a):o.setAttribute(a,v);mudou=true;}}
    if(mudou)n++;
  }
  tpl.innerHTML='';
  return n;
}
