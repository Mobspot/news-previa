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
document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);status('Link copiado.');b.textContent='Link copiado';}catch{status('Cópia indisponível. Use WhatsApp ou copie o endereço da página.');b.textContent='Copie o endereço da página';}}));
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

// Move the same control, retaining open state, focus and event handlers.
const placeCardShare=img=>{
 const card=img.closest('.card'),control=card?.querySelector('.card-share');
 if(!control)return;
 const target=card.querySelector(img.getBoundingClientRect().width<200?'.meta':'.card-media');
 if(target&&control.parentElement!==target){
  const focused=control.contains(document.activeElement)?document.activeElement:null;
  target.append(control);focused?.focus({preventScroll:true});
 }
};
const cardImages=[...document.querySelectorAll('.card-media img')];
cardImages.forEach(placeCardShare);
if(typeof ResizeObserver!=='undefined'){
 const shareObserver=new ResizeObserver(entries=>entries.forEach(({target})=>placeCardShare(target)));
 cardImages.forEach(img=>shareObserver.observe(img));
}else window.addEventListener('resize',()=>cardImages.forEach(placeCardShare));
