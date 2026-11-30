// Standalone: only config.json and the configured public JSON endpoint are required. O retrato estático vem do build;
// aqui o painel relê o JSON público e redesenha com o mesmo render.js (estado dos agentes recalculado pelo relógio).
import {renderPanel,statusText,validPanel} from './render.js';
const byId=id=>document.getElementById(id);
async function refresh(){
 const status=byId('status'),button=byId('refresh');button.disabled=true;
 try{
  const cr=await fetch('./config.json',{cache:'no-store'});if(!cr.ok)throw Error();const cfg=await cr.json();const target=new URL(cfg.dados_url,location.href);if(target.protocol!=='https:'&&target.origin!==location.origin)throw Error();
  const r=await fetch(target,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();const p=await r.json();if(!validPanel(p))throw Error();
  byId('painel').innerHTML=renderPanel(p,Date.now());
  status.textContent=statusText(p,{live:true});
 }catch{status.textContent='Dados indisponíveis agora. O retrato abaixo é o da última publicação.';}finally{button.disabled=false;}
}
byId('refresh').addEventListener('click',refresh);refresh();
