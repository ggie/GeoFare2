(()=>{'use strict';if(window.__gfV4)return;window.__gfV4=true;
const P=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I={
 alert:P('<path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 10v4.5M12 17.5h.01"/>'),
 report:P('<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>'),
 rider:P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 11l2 2 4-4"/>'),
 done:P('<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.6 2.6L16 9.5"/>'),
 shield:P('<path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6L12 3Z"/><path d="m9 12 2.2 2.2L15.5 10"/>'),
 star:P('<path d="m12 3.5 2.6 5.3 5.9.9-4.2 4.1 1 5.8L12 16.8l-5.3 2.8 1-5.8L3.5 9.7l5.9-.9L12 3.5Z"/>'),
 calc:P('<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>'),
 bell:P('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>'),
 mail:P('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>'),
 crit:P('<path d="M8.3 3h7.4L21 8.3v7.4L15.7 21H8.3L3 15.7V8.3L8.3 3Z"/><path d="M12 8v5M12 16h.01"/>'),
 pulse:P('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
 grid:P('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
 table:P('<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 10h18M9 10v10"/>'),
 clock:P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
 user:P('<circle cx="12" cy="8" r="4"/><path d="M4 20c1-4 4-6 8-6s7 2 8 6"/>'),
 lock:P('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
 info:P('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
 users:P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.5 3.5 5.2"/>'),
 list:P('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>')};
const navPick=t=>{t=t.toLowerCase();return /dashboard/.test(t)?I.grid:/calculator/.test(t)?I.calc:/matrix|policy|fare manage/.test(t)?I.table:/history|log/.test(t)?I.clock:/verified|verify/.test(t)?I.shield:/rating|review/.test(t)?I.star:/safety|sos|alert/.test(t)?I.alert:/my report/.test(t)?I.list:/report/.test(t)?I.report:/user/.test(t)?I.users:/rider/.test(t)?I.rider:/profile|account/.test(t)?I.user:/privacy/.test(t)?I.lock:/about/.test(t)?I.info:/audit/.test(t)?I.list:I.pulse};
const pick=t=>{t=t.toLowerCase();
 return /sos|active alert/.test(t)?I.alert:/total alert/.test(t)?I.bell:/unread/.test(t)?I.mail:/critical/.test(t)?I.crit:
 /awaiting action|report/.test(t)?I.report:/awaiting verification/.test(t)?I.rider:/resolution|resolved/.test(t)?I.done:
 /coverage|verified/.test(t)?I.shield:/rating/.test(t)?I.star:/fare/.test(t)?I.calc:I.pulse};
const run=()=>{document.querySelectorAll('.gf-kpi:not([data-ico]),.safety-kpi:not([data-ico])').forEach(c=>{
  const l=c.querySelector('.gf-kpi-label,.label');c.dataset.ico='1';
  const s=document.createElement('span');s.className='gf-ico';s.setAttribute('aria-hidden','true');s.innerHTML=pick(l?l.textContent:'');
  c.insertBefore(s,c.firstChild);});document.querySelectorAll('#sidebar .nav-link:not([data-ico])').forEach(c=>{const ic=c.querySelector('.nav-icon'),lb=c.querySelector('.nav-label');c.dataset.ico='1';if(ic&&lb){ic.innerHTML=navPick(lb.textContent);ic.setAttribute('aria-hidden','true');}});document.querySelectorAll('.kpi:not([data-ico])').forEach(c=>{const l=c.querySelector('.kpi-label'),i=c.querySelector('.kpi-icon');c.dataset.ico='1';if(i&&l){i.innerHTML=pick(l.textContent);i.setAttribute('aria-hidden','true');}});};
let raf=0;new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(run);}).observe(document.body,{childList:true,subtree:true});
run();
})();
