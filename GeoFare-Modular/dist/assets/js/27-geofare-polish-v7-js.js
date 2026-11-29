(function(){
'use strict';
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const reduce=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;

const wrap=document.getElementById('toast-wrap');
if(wrap){wrap.setAttribute('role','status');wrap.setAttribute('aria-live','polite');}
window.toast=function(msg,type){
  const w=document.getElementById('toast-wrap');if(!w)return;
  const text=String(msg==null?'':msg);
  while(w.children.length>=3)w.firstElementChild.remove();
  const t=document.createElement('div');
  t.className='toast '+(type||'info');t.textContent=text;
  const life=Math.min(9000,Math.max(3200,text.length*55));
  let left=life,start=0,id=0;
  t.style.setProperty('--life',life+'ms');
  const leave=()=>{clearTimeout(id);if(t.classList.contains('is-leaving'))return;
    t.classList.add('is-leaving');setTimeout(()=>t.remove(),reduce()?0:230);};
  const run=()=>{start=Date.now();id=setTimeout(leave,left);};
  t.addEventListener('pointerenter',()=>{clearTimeout(id);left-=Date.now()-start;t.classList.add('is-paused');});
  t.addEventListener('pointerleave',()=>{t.classList.remove('is-paused');run();});
  t.addEventListener('click',leave);
  w.appendChild(t);run();
};

let navRaf=0;
const syncNav=()=>{navRaf=0;$$('#sidebar .nav-link').forEach(b=>{
  if(b.classList.contains('active'))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});};
const queueNav=()=>{if(!navRaf)navRaf=requestAnimationFrame(syncNav);};
document.addEventListener('keydown',e=>{
  const link=e.target.closest&&e.target.closest('#sidebar .nav-link');
  if(!link||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  const items=$$('#sidebar .nav-link').filter(x=>x.offsetParent!==null),i=items.indexOf(link);
  if(i<0)return;e.preventDefault();
  const n=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;
  items[n].focus();
});

document.addEventListener('scroll',e=>{
  const t=e.target;if(!(t instanceof Element))return;
  const p=t.closest('.panel');if(!p)return;
  const h=p.querySelector(':scope>.panel-header');if(h)h.classList.toggle('is-scrolled',t.scrollTop>4);
},{capture:true,passive:true});

const MODALS='.profile-modal,.user-edit-modal,.scan-modal,.gf-receipt-modal,.gf-camera-modal,.gf-privacy-modal';
const VALUES='.kpi-value,.stat-value,.hero-stat .big,.fare-row-value,.mff-val';
let opener=null;
new MutationObserver(list=>{
  for(const m of list){
    const el=m.target;
    if(m.type==='attributes'){
      if(el.matches&&el.matches('.nav-link'))queueNav();
      if(el.matches&&el.matches(MODALS)){
        const was=(m.oldValue||'').split(/\s+/).includes('active'),is=el.classList.contains('active');
        if(is&&!was){
          opener=document.activeElement;
          el.setAttribute('role',el.getAttribute('role')||'dialog');el.setAttribute('aria-modal','true');
          const card=el.firstElementChild;
          if(card)setTimeout(()=>{card.tabIndex=-1;card.focus({preventScroll:true});},60);
        }else if(!is&&was){
          if(opener&&opener.focus&&document.contains(opener))opener.focus({preventScroll:true});
          opener=null;
        }
      }
    }else if(m.type==='childList'){
      if(el.nodeType===1&&el.matches&&el.matches(VALUES)&&m.removedNodes.length){
        const before=(m.removedNodes[0].textContent||'').trim(),after=el.textContent.trim();
        if(before&&before!==after&&el.offsetParent){
          el.classList.remove('gf7-bump');void el.offsetWidth;el.classList.add('gf7-bump');
        }
      }
      if(m.addedNodes.length&&el.closest&&el.closest('#sidebar'))queueNav();
    }
  }
}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class'],attributeOldValue:true});
document.addEventListener('animationend',e=>{if(e.animationName==='gf7-bump')e.target.classList.remove('gf7-bump');});
syncNav();
})();
