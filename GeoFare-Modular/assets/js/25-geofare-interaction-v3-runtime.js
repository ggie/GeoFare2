(()=>{
'use strict';
if(window.__gfV3)return;window.__gfV3=true;
const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const root=document.documentElement;
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');

window.gfCountUp=function(scope){
  if(reduce.matches)return;
  qa('.gf-kpi-value',scope).forEach(el=>{
    const m=/^(\d+(?:\.\d+)?)(%| \/ 5)?$/.exec(el.textContent.trim());if(!m)return;
    const end=parseFloat(m[1]),suffix=m[2]||'',dec=m[1].includes('.')?1:0;if(!end)return;
    const t0=performance.now(),dur=620;
    const step=t=>{const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);
      if(k<1){el.textContent=(end*e).toFixed(dec)+suffix;requestAnimationFrame(step);}else el.textContent=m[1]+suffix;};
    el.textContent=(0).toFixed(dec)+suffix;requestAnimationFrame(step);
  });
};

const nav=q('#sidebar .nav-links');
if(nav){
  const fade=()=>{
    const top=nav.scrollTop>4,bottom=nav.scrollTop+nav.clientHeight<nav.scrollHeight-4;
    const v=[top&&'top',bottom&&'bottom'].filter(Boolean).join(' ');
    if(nav.dataset.fade!==v)nav.dataset.fade=v;
  };
  nav.addEventListener('scroll',fade,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(fade).observe(nav);
  new MutationObserver(()=>requestAnimationFrame(fade)).observe(nav,{childList:true});
  let wasOpen=false;
  new MutationObserver(()=>{
    const open=root.classList.contains('gf-sb-open')||!root.classList.contains('gf-sb-auto');
    if(open&&!wasOpen)q('.nav-link.active',nav)?.scrollIntoView({block:'nearest'});
    wasOpen=open;fade();
  }).observe(root,{attributes:true,attributeFilter:['class']});
  fade();
}

const tt=q('#theme-toggle');
if(tt){
  tt.setAttribute('role','switch');
  const sync=()=>{tt.setAttribute('aria-checked',String(root.getAttribute('data-theme')==='dark'));tt.setAttribute('aria-label','Dark mode');};
  sync();
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['data-theme']});
  tt.addEventListener('click',()=>{
    root.classList.add('gf-theme-anim');clearTimeout(tt._t);
    tt._t=setTimeout(()=>root.classList.remove('gf-theme-anim'),480);
  },true);
}

document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  const open=qa('.profile-modal.active,.user-edit-modal.active,.scan-modal.active,.gf-receipt-modal.active,.gf-privacy-modal.active').pop();
  if(!open)return;
  const close=q('[id$="close"],[id*="close-"],.modal-close,[data-close],#gf-privacy-close',open);
  if(close)close.click();else open.classList.remove('active');
});
})();
