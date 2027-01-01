// Page behaviour that belongs to the look only: section chips, folded forms and phone scrolling.
const $=id=>document.getElementById(id);
export function setupShell(){
 const mode=$('opsMode'),chips=document.createElement('div');chips.className='chips';chips.setAttribute('role','group');chips.setAttribute('aria-label','Sales section');
 const paint=()=>{chips.innerHTML='';for(const o of mode.options){if(o.hidden||o.disabled)continue;const b=document.createElement('button');b.type='button';b.textContent=o.textContent;const on=o.value===mode.value;b.className=on?'on':'';b.setAttribute('aria-pressed',on);b.onclick=()=>{mode.value=o.value;mode.dispatchEvent(new Event('change',{bubbles:true}));};chips.append(b);}
  const on=chips.querySelector('.on');if(on&&chips.clientWidth)chips.scrollLeft=on.offsetLeft-chips.offsetLeft-16;};
 mode.closest('.panelHead').after(chips);mode.addEventListener('change',paint);paint();new ResizeObserver(()=>{const on=chips.querySelector('.on');if(on)chips.scrollLeft=on.offsetLeft-chips.offsetLeft-16;}).observe(chips);
 // Sections with several forms show their names first; a tap opens one.
 const fold=()=>{const forms=[...$('opsContent').querySelectorAll('form.formgrid')].filter(f=>f.firstElementChild?.tagName==='H2');if(forms.length<2)return;for(const f of forms){if(f.classList.contains('fold'))continue;f.classList.add('fold');const h=f.firstElementChild;h.tabIndex=0;h.setAttribute('role','button');h.setAttribute('aria-expanded','false');const flip=()=>h.setAttribute('aria-expanded',String(f.classList.toggle('open')));h.onclick=flip;h.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip();}};}};
 new MutationObserver(fold).observe($('opsContent'),{childList:true,subtree:true});
 // On a phone the details are below the list, so go there after a choice.
 $('members').addEventListener('click',e=>{if(e.target.closest('[data-member]')&&innerWidth<=950)document.querySelector('.reportPanel').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});});
 // Messages float above the page; a finished one leaves by itself.
 let timer;new MutationObserver(()=>{clearTimeout(timer);if($('notice').textContent)timer=setTimeout(()=>{$('notice').textContent='';},9000);}).observe($('notice'),{childList:true});
}
