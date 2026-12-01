// Laço do painel ao vivo: busca o ao-vivo.json a cada 5 s, pausa com a aba oculta, recua (10/20/40/60 s) em erro e,
// sem o endpoint, mostra o retrato estático publicado com o site (./aovivo.json). Um só timer e um só <template>
// reaproveitados: nada cresce a cada volta (sem vazamento).
import {renderAoVivo,patch,validAoVivo} from './aovivo-render.js';
const PASSO=5000,TETO=60000;

export function iniciarAoVivo(root,url){
  if(!root)return null;
  const tpl=document.createElement('template');
  let timer=0,falhas=0,ultimo=null,fonte='retrato',ctrl=null,parado=false;
  const pintar=()=>{if(ultimo)patch(root,renderAoVivo(ultimo,Date.now(),fonte),tpl);};
  const agendar=ms=>{clearTimeout(timer);if(!parado&&!document.hidden)timer=setTimeout(volta,ms);};
  async function buscar(alvo,ms){
    ctrl?.abort();ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),ms);
    try{const r=await fetch(alvo,{cache:'no-store',signal:ctrl.signal,credentials:'omit'});if(!r.ok)throw Error(r.status);const d=await r.json();if(!validAoVivo(d))throw Error('json');return d;}
    finally{clearTimeout(t);}
  }
  async function volta(){
    try{
      if(!url)throw Error('sem url');
      ultimo=await buscar(url,4000);fonte='vivo';falhas=0;pintar();agendar(PASSO);
    }catch{
      falhas++;
      if(!ultimo||fonte!=='vivo'){try{ultimo=await buscar('./aovivo.json',8000);}catch{}}
      fonte=falhas>=2&&ultimo?.gerado_em&&Date.now()-Date.parse(ultimo.gerado_em)>60000?'retrato':'reconectando';
      pintar();agendar(Math.min(TETO,PASSO*2**falhas));
    }
  }
  const visivel=()=>{if(document.hidden){clearTimeout(timer);ctrl?.abort();}else volta();};
  document.addEventListener('visibilitychange',visivel);
  volta();
  return {parar(){parado=true;clearTimeout(timer);ctrl?.abort();document.removeEventListener('visibilitychange',visivel);},estado:()=>({falhas,fonte,gerado_em:ultimo?.gerado_em})};
}
