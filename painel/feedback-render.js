// Avaliações e denúncias dos leitores (06/12/2026; pedido do Sidney 13h57/13h58).
// "Avaliações" é público e agregado (joinha e joinha pra baixo por matéria). "Denúncias" fica no FIM do painel; o texto de quem
// denuncia é dado livre de leitor (LGPD), então só aparece com a chave da equipe (#chave=... na URL do painel); sem ela, o painel
// mostra só o total e avisa que o conteúdo é restrito. Tudo escapado: nada do que o leitor escreve vira HTML.
const ESC={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>ESC[c]);
const TZ='America/Sao_Paulo';
const valid=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const dataHora=s=>valid(s)?new Date(s).toLocaleString('pt-BR',{timeZone:TZ,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
const num=n=>Number.isFinite(n)?new Intl.NumberFormat('pt-BR').format(n):'—';
const rota=m=>typeof m==='string'&&/^\/[a-z0-9/_.-]*\/$/.test(m)?m:'/';

export const validResumo=d=>!!d&&d.v===1&&Array.isArray(d.materias)&&Number.isFinite(d.denuncias_total);
export const validDenuncias=d=>!!d&&d.v===1&&Array.isArray(d.denuncias);

// titulos: {rota: título} vindo de /busca/index.json (sem título conhecido, mostra o caminho da matéria)
export function renderAvaliacoes(d,titulos={}){
  if(!validResumo(d))return '';
  const t=d.total??{up:0,down:0};
  const linhas=d.materias.map(x=>{const r=rota(x.m),nome=titulos[r];
    return `<li><a href="${esc(r)}" target="_blank" rel="noopener">${nome?esc(nome):esc(r)}</a><span class="fb-n fb-n-up" title="Joinha">👍 <b>${num(x.up)}</b></span><span class="fb-n fb-n-down" title="Joinha para baixo">👎 <b>${num(x.down)}</b></span></li>`;}).join('');
  return `<section class="block av" aria-labelledby="fb-title"><div class="section-title"><h2 id="fb-title">Avaliações dos leitores</h2><span>👍 ${num(t.up)} · 👎 ${num(t.down)} no total</span></div>${linhas?`<ol class="fb-lista">${linhas}</ol>`:'<p class="empty">Ainda sem avaliações.</p>'}</section>`;
}

// den: lista (com chave) ou null (sem chave/403); total: denuncias_total do resumo
export function renderDenuncias(den,total,titulos={}){
  const cab=`<section class="block av" aria-labelledby="den-title"><div class="section-title"><h2 id="den-title">Denúncias</h2><span>${num(total)} recebida${total===1?'':'s'} · só para auditoria, não publicadas</span></div>`;
  if(!validDenuncias(den))return `${cab}<p class="empty">O texto das denúncias é restrito à equipe (pode conter dado pessoal de quem escreve). Abra o painel com a chave da equipe para lê-las aqui.</p></section>`;
  if(!den.denuncias.length)return `${cab}<p class="empty">Nenhuma denúncia até agora.</p></section>`;
  return `${cab}<table class="av-tab fb-den"><thead><tr><th scope="col">Data</th><th scope="col">Matéria</th><th scope="col">Comentário</th></tr></thead><tbody>${den.denuncias.map(x=>{const r=rota(x.m),nome=titulos[r];
    return `<tr><td>${esc(dataHora(x.em))}</td><td><a href="${esc(r)}" target="_blank" rel="noopener">${nome?esc(nome):esc(r)}</a></td><td class="fb-txt">${esc(x.t)}</td></tr>`;}).join('')}</tbody></table></section>`;
}
