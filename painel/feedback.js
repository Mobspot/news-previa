// Atualiza "Avaliações" e "Denúncias" do painel (a cada 15 s, com pausa quando a aba está oculta).
// A chave da equipe vem de #chave=... na URL; vai para o sessionStorage e some da barra de endereço.
import {renderAvaliacoes,renderDenuncias,validResumo,validDenuncias} from './feedback-render.js';
const PASSO=15000;
export function iniciarFeedback(rootAv,rootDen,base){
  if(!rootAv||!rootDen||!base)return null;
  let chave='';
  try{
    const m=location.hash.match(/chave=([A-Za-z0-9_-]{16,128})/);
    if(m){sessionStorage.setItem('pzs-pk',m[1]);history.replaceState(null,'',location.pathname+location.search);}
    chave=sessionStorage.getItem('pzs-pk')||'';
  }catch{}
  let titulos=null,timer=0,parado=false;
  const carregarTitulos=async()=>{if(titulos)return titulos;titulos={};try{const r=await fetch('/busca/index.json');if(r.ok)for(const x of await r.json())titulos[x.url]=x.titulo;}catch{}return titulos;};
  async function volta(){
    clearTimeout(timer);
    try{
      const t=await carregarTitulos();
      const r=await fetch(base+'/painel',{cache:'no-store',credentials:'omit'});if(!r.ok)throw Error();const d=await r.json();if(!validResumo(d))throw Error();
      rootAv.innerHTML=renderAvaliacoes(d,t);
      let den=null;
      if(chave){try{const q=await fetch(base+'/denuncias',{cache:'no-store',credentials:'omit',headers:{'X-Painel-Chave':chave}});if(q.ok){const j=await q.json();if(validDenuncias(j))den=j;}else if(q.status===403){try{sessionStorage.removeItem('pzs-pk');}catch{}chave='';}}catch{}}
      rootDen.innerHTML=renderDenuncias(den,d.denuncias_total,t);
    }catch{
      if(!rootAv.innerHTML)rootAv.innerHTML='<section class="block av"><div class="section-title"><h2>Avaliações dos leitores</h2></div><p class="empty">Avaliações indisponíveis agora.</p></section>';
    }
    if(!parado&&!document.hidden)timer=setTimeout(volta,PASSO);
  }
  const vis=()=>{if(document.hidden)clearTimeout(timer);else volta();};
  document.addEventListener('visibilitychange',vis);
  volta();
  return {parar(){parado=true;clearTimeout(timer);document.removeEventListener('visibilitychange',vis);}};
}
