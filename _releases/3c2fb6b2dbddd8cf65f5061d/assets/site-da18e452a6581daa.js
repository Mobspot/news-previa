const status = text => { document.querySelector('#feedback').textContent = text; };
const saved = key => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key,value) => { try { localStorage.setItem(key,value); } catch {} };
let scale=Math.max(0,Math.min(3,Number(saved('pzs-font'))||0));
const applyFont=()=>{document.documentElement.style.fontSize=`${16+scale*2}px`;};applyFont();
if(saved('pzs-contrast')==='true')document.body.classList.add('contrast');
const contrast=document.querySelector('[data-contrast]');
contrast?.setAttribute('aria-pressed',String(document.body.classList.contains('contrast')));
document.querySelector('.menu-toggle')?.addEventListener('click',e=>{const b=e.currentTarget,open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'Fechar menu':'Abrir menu');document.querySelector('#navigation').classList.toggle('open',open);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){document.querySelector('#navigation')?.classList.remove('open');document.querySelector('.menu-toggle')?.setAttribute('aria-expanded','false');document.querySelectorAll('.share[open]').forEach(x=>x.open=false);}});
document.querySelectorAll('[data-font]').forEach(b=>b.addEventListener('click',()=>{scale=Math.max(0,Math.min(3,scale+Number(b.dataset.font)));applyFont();save('pzs-font',scale);}));
contrast?.addEventListener('click',()=>{const active=document.body.classList.toggle('contrast');contrast.setAttribute('aria-pressed',String(active));save('pzs-contrast',active);});
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);status('Link copiado.');b.classList.add('copied');b.title='Link copiado';setTimeout(()=>{b.classList.remove('copied');b.title='Copiar link';},2500);}catch{status('Cópia indisponível. Use WhatsApp ou copie o endereço da página.');}}));
document.querySelectorAll('[data-share]').forEach(b=>b.addEventListener('click',async()=>{try{if(navigator.share)await navigator.share({title:b.dataset.title,url:b.dataset.share});else status('Escolha WhatsApp ou copiar link neste menu.');}catch(e){if(e.name!=='AbortError')status('Compartilhamento indisponível. Use as alternativas neste menu.');}}));
const form=document.querySelector('#search-form');
if(form){
  let index;
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  form.addEventListener('submit',async e=>{e.preventDefault();const feedback=document.querySelector('#search-status'),results=document.querySelector('#search-results');results.replaceChildren();const q=document.querySelector('#query').value.trim();if(!q){feedback.textContent='Digite um assunto ou bairro.';return;}
    try{if(!index){const r=await fetch('/busca/index.json');if(!r.ok)throw Error();index=await r.json();}const words=normalize(q).split(/\s+/),found=index.filter(x=>words.every(w=>normalize(x.titulo+' '+x.descricao+' '+x.bairro).includes(w))).slice(0,100);feedback.textContent=`${found.length} resultados${found.length===100?' (primeiros 100)':''}.`;
      for(const x of found){const a=document.createElement('a'),h=document.createElement('h2'),p=document.createElement('p');a.href=x.url;h.textContent=x.titulo;p.textContent=x.bairro+' · '+x.descricao;a.append(h,p);results.append(a);}
    }catch{feedback.textContent='A busca não pôde ser carregada. Explore as categorias no menu.';}
  });
}



// 06/12: joinha, joinha pra baixo e denúncia (endpoint pzs.mobspot.com.br/fb). O voto lembrado fica só neste navegador (localStorage); sem cookie.
document.querySelectorAll('.feedback').forEach(box=>{
  const m=box.dataset.fbM,base=box.dataset.fbUrl,msg=box.querySelector('.fb-status'),form=box.querySelector('.fb-form'),area=form.querySelector('textarea'),cont=form.querySelector('.fb-cont'),den=box.querySelector('[data-fb-den]');
  const KV='pzs-fb:'+m,KD='pzs-fb-den:'+m;
  const btns=[...box.querySelectorAll('[data-fb-voto]')];
  const paint=v=>btns.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.fbVoto)===v)));
  const post=async(rota,corpo)=>{const r=await fetch(base+rota,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(corpo),credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===429)throw Error('muitas');if(!r.ok)throw Error('falha');return r.json();};
  let atual=Number(saved(KV))||0;paint(atual);
  if(saved(KD)){den.disabled=true;den.querySelector('span').textContent='Denúncia enviada';}
  btns.forEach(b=>b.addEventListener('click',async()=>{
    const novo=Number(b.dataset.fbVoto)===atual?0:Number(b.dataset.fbVoto),antes=atual;
    atual=novo;paint(atual);btns.forEach(x=>x.disabled=true);
    try{await post('/voto',{m,v:novo});save(KV,String(novo));msg.textContent=novo===1?'Obrigado pelo joinha!':novo===-1?'Obrigado por avisar. Se algo está errado, use Denunciar.':'Voto desfeito.';}
    catch(e){atual=antes;paint(atual);msg.textContent=e.message==='muitas'?'Muitas tentativas hoje. Tente de novo amanhã.':'Não foi possível registrar agora. Tente de novo mais tarde.';}
    finally{btns.forEach(x=>x.disabled=false);}
  }));
  const abrir=on=>{form.hidden=!on;den.setAttribute('aria-expanded',String(on));if(on)area.focus();};
  den.addEventListener('click',()=>abrir(form.hidden));
  box.querySelector('[data-fb-cancelar]').addEventListener('click',()=>{abrir(false);den.focus();});
  area.addEventListener('input',()=>{cont.textContent=area.value.length+'/500';});
  form.addEventListener('submit',async e=>{
    e.preventDefault();const t=area.value.trim();
    if(t.length<5){msg.textContent='Escreva ao menos algumas palavras.';area.focus();return;}
    const enviar=form.querySelector('.fb-enviar');enviar.disabled=true;
    try{await post('/denuncia',{m,t});save(KD,String(Date.now()));area.value='';cont.textContent='0/500';abrir(false);den.disabled=true;den.querySelector('span').textContent='Denúncia enviada';msg.textContent='Denúncia recebida. Obrigado: a redação vai conferir. Ela não é publicada.';}
    catch(e){msg.textContent=e.message==='muitas'?'Muitas tentativas hoje. Tente de novo amanhã.':'Não foi possível enviar agora. Tente de novo mais tarde.';}
    finally{enviar.disabled=false;}
  });
});
