(()=>{
'use strict';
if(window.__gfV2)return;window.__gfV2=true;

const S=()=>typeof state!=='undefined'?state:null;
const q=(s,r=document)=>r.querySelector(s);
const qa=(s,r=document)=>Array.from(r.querySelectorAll(s));
const root=document.documentElement;
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleNow=()=>S()?.role||'';
const safe=fn=>(...a)=>{try{return fn(...a);}catch(e){console.warn('[GeoFare UI]',e);}};
const go=p=>{try{window.showPanel(p);}catch(e){console.warn(e);}};
const NAV_W=280;

const appEl=q('#app');
const syncApp=()=>root.classList.toggle('gf-app-on',!!appEl&&appEl.style.display!=='none');
if(appEl){new MutationObserver(syncApp).observe(appEl,{attributes:true,attributeFilter:['style']});syncApp();}

const mqDesk=window.matchMedia('(min-width:769px)');
let sbMode=localStorage.getItem('geofare.sidebarMode')==='pinned'?'pinned':'auto';
let sbSticky=false,openT=0,closeT=0;
const sb=q('#sidebar');

function sbApply(){
  if(!sb)return;
  sb.classList.remove('collapsed');
  const auto=mqDesk.matches&&sbMode==='auto';
  root.classList.toggle('gf-sb-auto',auto);
  if(!auto){root.classList.remove('gf-sb-open');sbSticky=false;}
  const pin=q('#gf-sb-pin');
  if(pin){pin.setAttribute('aria-pressed',String(sbMode==='pinned'));pin.title=sbMode==='pinned'?'Unpin: auto-hide the sidebar':'Pin the sidebar open';}
  const tab=q('#gf-sb-tab');if(tab)tab.setAttribute('aria-expanded',String(root.classList.contains('gf-sb-open')));
  mapResize();
}
function sbOpen(sticky){if(!root.classList.contains('gf-sb-auto'))return;clearTimeout(closeT);closeT=0;root.classList.add('gf-sb-open');sbSticky=!!sticky;q('#gf-sb-tab')?.setAttribute('aria-expanded','true');}
function sbClose(){clearTimeout(openT);openT=0;root.classList.remove('gf-sb-open');sbSticky=false;q('#gf-sb-tab')?.setAttribute('aria-expanded','false');}
function mapResize(){clearTimeout(mapResize.t);mapResize.t=setTimeout(()=>{try{if(typeof map!=='undefined'&&map&&map.invalidateSize)map.invalidateSize();}catch(e){}},90);}

safe(()=>{
  if(!sb)return;
  const head=q('.sidebar-header',sb);
  if(head&&!q('#gf-sb-pin')){
    const b=document.createElement('button');b.id='gf-sb-pin';b.type='button';b.className='gf-sb-pin';b.setAttribute('aria-label','Pin sidebar');
    b.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14.5 3.5l6 6-3 .8-3.2 3.2.4 4.2-1.6 1.6-3.4-3.4-5.3 5.3-1-1 5.3-5.3L5.3 11.6 6.9 10l4.2.4 3.2-3.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    b.addEventListener('click',()=>{sbMode=sbMode==='pinned'?'auto':'pinned';localStorage.setItem('geofare.sidebarMode',sbMode);sbApply();if(sbMode==='auto')sbClose();});
    head.appendChild(b);
  }
  if(!q('#gf-sb-tab')){
    const t=document.createElement('button');t.id='gf-sb-tab';t.type='button';t.className='gf-sb-tab';
    t.setAttribute('aria-label','Open navigation menu');t.setAttribute('aria-expanded','false');t.title='Menu';
    t.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    t.addEventListener('click',()=>sbOpen(true));
    t.addEventListener('mouseenter',()=>{if(!openT)openT=setTimeout(()=>{openT=0;sbOpen(false);},70);});
    t.addEventListener('mouseleave',()=>{clearTimeout(openT);openT=0;});
    document.body.appendChild(t);
  }
  document.addEventListener('mousemove',e=>{
    if(!root.classList.contains('gf-sb-auto')||!root.classList.contains('gf-app-on'))return;
    const open=root.classList.contains('gf-sb-open');
    if(!open){
      if(e.clientX<=10){if(!openT)openT=setTimeout(()=>{openT=0;sbOpen(false);},70);}
      else if(!(e.target&&e.target.closest&&e.target.closest('#gf-sb-tab'))){clearTimeout(openT);openT=0;}
    }else if(!sbSticky){
      if(e.clientX>NAV_W+26){if(!closeT)closeT=setTimeout(()=>{closeT=0;if(!sb.contains(document.activeElement)||document.activeElement===document.body)sbClose();},300);}
      else{clearTimeout(closeT);closeT=0;}
    }
  },{passive:true});
  document.addEventListener('mouseleave',()=>{if(root.classList.contains('gf-sb-open')&&!sbSticky){closeT=setTimeout(()=>{closeT=0;sbClose();},250);}});
  q('.main')?.addEventListener('click',()=>{if(sbSticky)sbClose();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('gf-sb-open')&&sbMode==='auto')sbClose();});
  sb.addEventListener('transitionend',e=>{if(e.propertyName==='width')mapResize();});
  if(mqDesk.addEventListener)mqDesk.addEventListener('change',sbApply);
  const mapEl=q('#map');if(mapEl&&window.ResizeObserver)new ResizeObserver(mapResize).observe(mapEl);
  sbApply();
})();

const navBase=window.navForRole;
if(typeof navBase==='function')window.navForRole=function(role){const n=navBase.apply(this,arguments)||[];return role==='rider'?n.filter(x=>x[0]!=='riders'):n;};

const NAV_GROUPS={
  commuter:[['',['commuter-dashboard']],['Fare',['map','matrix','logs']],['Safety & trust',['riders','ratings','safety','report','reports']],['Account',['profile','gf-privacy','about']]],
  rider:[['',['rider-dashboard']],['Fare tools',['map','matrix','logs']],['Safety & feedback',['safety','reports','ratings']],['Account',['profile','gf-privacy','about']]],
  admin:[['',['admin']],['Fare policy',['map','matrix','fare-admin']],['People',['registered-riders','riders','users']],['Safety & accountability',['reports','route-records','ratings','audit']],['Account',['profile','gf-privacy','about']]],
  responder:[['',['responder']],['Safety',['safety','reports','route-records']],['Account',['profile','gf-privacy','about']]]
};
const groupNav=safe(()=>{
  const nav=q('#role-nav');const spec=NAV_GROUPS[roleNow()];if(!nav||!spec)return;
  qa('.section-divider,.gf-nav-group',nav).forEach(x=>x.remove());
  const byId=id=>id==='gf-privacy'?q('#gf-privacy-link',nav):q('#nav-'+id,nav);
  const used=new Set();
  spec.forEach(([label,ids])=>{
    const els=ids.map(byId).filter(Boolean);if(!els.length)return;
    if(label){const h=document.createElement('div');h.className='gf-nav-group';h.setAttribute('role','presentation');h.textContent=label;nav.appendChild(h);}
    els.forEach(e=>{nav.appendChild(e);used.add(e);});
  });
  qa(':scope>.nav-link',nav).filter(e=>!used.has(e)).forEach(e=>nav.appendChild(e));
});
const oldRenderNav=window.renderNav;
if(typeof oldRenderNav==='function'){
  window.renderNav=function(){const r=oldRenderNav.apply(this,arguments);if(roleNow()==='rider')q('#nav-riders')?.remove();groupNav();return r;};
}

const owner=sel=>()=>q(sel)?.closest('section,.form-card')||null;
const TAB_CFG={
  admin:[
    {id:'overview',label:'Overview',items:['#gf-admin-kpis','.admin-grid']},
    {id:'accounts',label:'Accounts & activity',items:['.account-monitor-grid']}
  ],
  'rider-dashboard':[
    {id:'overview',label:'Overview',items:['.hero-grid','#rider-kpis','.dashboard-grid']},
    {id:'qr',label:'My QR code',items:['.qr-panel']}
  ],
  safety:[
    {id:'queue',label:'Alert queue',items:['#admin-safety-block'],when:r=>r==='admin'},
    {id:'sos',label:'Send SOS',items:['>.alert-card','#sos-form-card'],when:r=>r!=='responder'},
    {id:'mine',label:'My alerts',items:['.safety-recent-card'],when:r=>r!=='responder'}
  ],
  ratings:[
    {id:'list',label:'Ratings',items:['>.info-banner','#ratings-content']},
    {id:'give',label:'Give feedback',items:['#rating-form'],when:r=>r==='commuter'}
  ],
  report:[
    {id:'new',label:'New report',items:['.report-hero','.report-notice','.report-stepper','.report-layout','#report-preview','#report-actions']},
    {id:'saved',label:'Saved reports',items:['#saved-reports-section']}
  ],
  reports:[
    {id:'rider',label:'Rider reports',items:['>.toolbar-row','#reports-content','#integrated-safety-section-anchor']},
    {id:'sos',label:'SOS alerts',items:['#integrated-safety-section'],when:r=>r==='admin'},
    {id:'export',label:'Export records',items:['#admin-record-tools'],when:r=>r==='admin'}
  ],
  'fare-admin':[
    {id:'rules',label:'Fare rules',items:['>.info-banner','#fare-admin-form','#fare-admin-table']},
    {id:'resolutions',label:'Joint Resolution archive',items:[owner('#gf-admin-resolutions')]}
  ],
  matrix:[
    {id:'table',label:'Fare table',items:['#gf-latest-resolution','>.matrix-table','>.matrix-note']},
    {id:'resolutions',label:'Official resolutions',items:[owner('#gf-public-resolutions')]}
  ]
};
const HOSTS='.management-content,.dashboard-wrap,.matrix-content,.logs-content,.report-content,.about-content';

const buildTabs=safe(panelId=>{
  const cfg=TAB_CFG[panelId];const panel=q('#panel-'+panelId);if(!cfg||!panel)return;
  const host=q(HOSTS,panel)||panel;
  const head=q('.panel-header',panel);
  let bar=q('.gf-tabs',panel);
  if(!bar){
    bar=document.createElement('div');bar.className='gf-tabs';bar.setAttribute('role','tablist');
    cfg.forEach(t=>{
      const b=document.createElement('button');b.type='button';b.className='gf-tab';b.dataset.tab=t.id;b.setAttribute('role','tab');b.textContent=t.label;
      b.id=`gf-tab-${panelId}-${t.id}`;b.setAttribute('aria-controls',`gf-pane-${panelId}-${t.id}`);
      b.addEventListener('click',()=>selectTab(panelId,t.id));bar.appendChild(b);
      const pane=document.createElement('div');pane.className='gf-pane';pane.dataset.pane=t.id;pane.id=`gf-pane-${panelId}-${t.id}`;pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',`gf-tab-${panelId}-${t.id}`);host.appendChild(pane);
    });
    bar.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      const tabs=qa('.gf-tab',bar).filter(x=>!x.hidden);const i=tabs.indexOf(document.activeElement);if(i<0)return;
      e.preventDefault();
      const n=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;
      tabs[n].focus();selectTab(panelId,tabs[n].dataset.tab);
    });
    if(window.ResizeObserver)new ResizeObserver(()=>inkTabs(bar)).observe(bar);
    (head||host).appendChild(bar);
  }
  const assign=()=>{
    cfg.forEach(t=>{
      const pane=q(`.gf-pane[data-pane="${t.id}"]`,host);if(!pane)return;
      t.items.forEach(it=>{
        const els=typeof it==='function'?[it()].filter(Boolean):it[0]==='>'?qa(':scope>'+it.slice(1),host):qa(it,panel);
        els.forEach(el=>{
          if(el.closest('.gf-pane')||el.closest('.panel-header')||el===pane||el.contains(pane))return;
          const bar=el.nextElementSibling&&el.nextElementSibling.classList.contains('gf-more')?el.nextElementSibling:null;
          pane.appendChild(el);if(bar)pane.appendChild(bar);
        });
      });
    });
  };
  const resolve=it=>typeof it==='function'?[it()].filter(Boolean):it[0]==='>'?qa(':scope>'+it.slice(1),host):qa(it,panel);
  const reorder=()=>cfg.forEach(t=>{
    const pane=q(`.gf-pane[data-pane="${t.id}"]`,host);if(!pane)return;
    const want=[];t.items.forEach(it=>resolve(it).forEach(el=>{if(el.parentElement===pane)want.push(el);}));
    const have=qa(':scope>*',pane).filter(el=>want.includes(el));
    if(want.some((el,i)=>have[i]!==el))want.forEach(el=>{const bar=el.nextElementSibling&&el.nextElementSibling.classList.contains('gf-more')?el.nextElementSibling:null;pane.appendChild(el);if(bar)pane.appendChild(bar);});
  });
  assign();reorder();
  if(!host.dataset.gfObs){host.dataset.gfObs='1';let tm;new MutationObserver(()=>{clearTimeout(tm);tm=setTimeout(()=>{assign();reorder();},40);}).observe(host,{childList:true});}
  qa(':scope>*',host).forEach(el=>{if(!el.classList.contains('gf-pane')&&!el.children.length&&!el.textContent.trim())el.hidden=true;});
  if(panelId==='fare-admin')qa('.info-banner',panel)[1]?.setAttribute('hidden','');
  const r=roleNow();
  const vis=cfg.filter(t=>!t.when||t.when(r));
  qa('.gf-tab',bar).forEach(b=>{const t=cfg.find(x=>x.id===b.dataset.tab);b.hidden=!!(t.when&&!t.when(r));});
  bar.hidden=vis.length<2;
  let cur=sessionStorage.getItem('gf.tab.'+panelId);
  if(!vis.some(t=>t.id===cur))cur=vis[0]?.id;
  selectTab(panelId,cur,true);
});
function inkTabs(bar){
  const t=q('.gf-tab[aria-selected="true"]',bar);if(!t||t.hidden||!t.offsetWidth)return;
  bar.style.setProperty('--ink-x',t.offsetLeft+'px');bar.style.setProperty('--ink-w',t.offsetWidth+'px');
}
function selectTab(panelId,id,quiet){
  const panel=q('#panel-'+panelId);if(!panel||!id)return;
  qa('.gf-tab',panel).forEach(b=>{const on=b.dataset.tab===id;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
  const bar=q('.gf-tabs',panel);if(bar)inkTabs(bar);
  qa('.gf-pane',panel).forEach(p=>p.classList.toggle('on',p.dataset.pane===id));
  if(!quiet)sessionStorage.setItem('gf.tab.'+panelId,id);else if(!sessionStorage.getItem('gf.tab.'+panelId))sessionStorage.setItem('gf.tab.'+panelId,id);
  if(!quiet){const a=q('.panel.active');if(a)a.scrollTo?.({top:0});}
}
window.gfSelectTab=selectTab;

const rows=h=>qa('tbody tr',h);
const kids=h=>qa(':scope>*',h);
const PAGERS=[
  ['#reports-content',h=>qa('.report-record-card',h),6],
  ['#integrated-safety-content',kids,5],
  ['#admin-safety-content',h=>qa('.data-card,article,tbody tr',h),6],
  ['#my-safety-alerts',kids,5],
  ['#rider-results',kids,12],
  ['#registered-riders-content',h=>{const t=q('.table-scroll',h);return t&&t.offsetParent!==null?rows(t):qa('.rider-mobile-list>*',h);},15],
  ['#users-content',rows,15],
  ['#audit-content',rows,15],
  ['#route-records-content',rows,15],
  ['#ratings-content',h=>qa('.card-grid>*',h),6],
  ['#logs-list',kids,10],
  ['#saved-reports-list',kids,6],
  ['#admin-account-events',kids,8],
  ['#admin-live-users',kids,6]
];
function pager(sel,items,size){
  const host=q(sel);if(!host||host.dataset.gfPg)return;host.dataset.gfPg='1';
  const bar=document.createElement('div');bar.className='gf-more';bar.hidden=true;host.after(bar);
  let shown=size;
  const apply=()=>{
    const list=items(host);const total=list.length;
    list.forEach((el,i)=>el.classList.toggle('gf-pg-hide',i>=shown));
    if(total<=shown){bar.hidden=true;return;}
    const next=Math.min(size,total-shown);
    bar.hidden=false;
    bar.innerHTML=`<span>Showing ${shown} of ${total}</span><button type="button" class="btn btn-secondary btn-sm" data-act="more">Show ${next} more</button><button type="button" class="gf-linkbtn" data-act="all">Show all</button>`;
  };
  bar.addEventListener('click',e=>{const a=e.target.closest('[data-act]')?.dataset.act;if(!a)return;shown=a==='all'?1e9:shown+size;apply();});
  let t;new MutationObserver(()=>{clearTimeout(t);t=setTimeout(apply,30);}).observe(host,{childList:true,subtree:true});
  apply();
}
const initPagers=safe(()=>PAGERS.forEach(([s,i,n])=>pager(s,i,n)));

const ageDays=d=>(Date.now()-new Date(d||Date.now()).getTime())/864e5;
const fmtAge=d=>d<1?`${Math.max(1,Math.round(d*24))} h`:`${d.toFixed(d<10?1:0)} d`;
const pct=(a,b)=>b?Math.round(a/b*100):0;
const catLabel=c=>typeof reportTypeLabel==='function'?reportTypeLabel(c):String(c||'Other');
function adminKpis(){
  const s=S();if(!s||s.role!=='admin')return;
  const anchor=q('#admin-stats');if(!anchor)return;
  let box=q('#gf-admin-kpis');
  if(!box){box=document.createElement('section');box.id='gf-admin-kpis';box.className='gf-kpis';anchor.before(box);}
  root.classList.add('gf-kpi-on');
  const reports=s.reports||[],pendRep=reports.filter(r=>['New','Under Review'].includes(r.status));
  const sos=(s.safetyAlerts||[]).filter(a=>!['Resolved','Dismissed'].includes(a.status));
  const riders=s.riders||[],vOf=r=>r.verification_status||r.status;
  const pendV=riders.filter(r=>vOf(r)==='Pending'),verified=riders.filter(r=>vOf(r)==='Verified');
  const oldest=list=>list.length?Math.max(...list.map(x=>ageDays(x.created_at||x.updated_at))):0;
  const rt=s.ratings||[];
  const rAvg=rt.length?rt.reduce((a,x)=>a+(Number(x.professionalism||0)+Number(x.safety||0)+Number(x.punctuality||0)+Number(x.service_quality||0))/4,0)/rt.length:null;
  const resolved=reports.filter(r=>r.status==='Resolved').length;
  const calcs=(s.calculations||[]);
  const inDays=(x,a,b)=>{const d=ageDays(x.calculated_at||x.created_at);return d>=a&&d<b;};
  const c7=calcs.filter(x=>inDays(x,0,7)).length,c14=calcs.filter(x=>inDays(x,7,14)).length;
  const r7=reports.filter(x=>inDays(x,0,7)).length,r14=reports.filter(x=>inDays(x,7,14)).length;
  const cats={};reports.filter(x=>ageDays(x.created_at)<=30).forEach(x=>{const k=x.category||'other';cats[k]=(cats[k]||0)+1;});
  const top=Object.entries(cats).sort((a,b)=>b[1]-a[1])[0];
  const total30=Object.values(cats).reduce((a,b)=>a+b,0);
  const trend=(a,b)=>a===b?'no change':`${a>b?'▲':'▼'} ${Math.abs(a-b)} vs prior week`;
  const hero=(tone,label,val,sub,go,cta)=>`<article class="gf-kpi gf-kpi-hero tone-${tone}"><span class="gf-kpi-label">${label}</span><strong class="gf-kpi-value">${val}</strong><span class="gf-kpi-sub">${sub}</span><button type="button" class="gf-kpi-cta" data-go="${go}">${cta} →</button></article>`;
  const mini=(label,val,sub)=>`<article class="gf-kpi gf-kpi-mini"><span class="gf-kpi-label">${label}</span><strong class="gf-kpi-value">${val}</strong><span class="gf-kpi-sub">${sub}</span></article>`;
  const sosTone=sos.length?'danger':'ok',repTone=pendRep.length?(oldest(pendRep)>3?'danger':'warn'):'ok',verTone=pendV.length?'warn':'ok';
  const prev=box.dataset.sig;
  box.innerHTML=`
   <div class="gf-kpi-head"><h2>Needs attention</h2><span>Ranked by urgency · updates with live data</span></div>
   <div class="gf-kpi-tier1">
    ${hero(sosTone,'Active SOS alerts',sos.length,sos.length?`Oldest open ${fmtAge(oldest(sos))} · respond first`:'No open alerts','safety','Open alert queue')}
    ${hero(repTone,'Reports awaiting action',pendRep.length,pendRep.length?`Oldest waiting ${fmtAge(oldest(pendRep))}`:'Queue is clear','reports','Review reports')}
    ${hero(verTone,'Riders awaiting verification',pendV.length,pendV.length?`Oldest waiting ${fmtAge(oldest(pendV))}`:'No pending applications','registered-riders','Verify riders')}
   </div>
   <div class="gf-kpi-head gf-kpi-head-2"><h2>Service health</h2><span>Indicators for policy and enforcement decisions</span></div>
   <div class="gf-kpi-tier2">
    ${mini('Report resolution rate',reports.length?pct(resolved,reports.length)+'%':'—',`${resolved} of ${reports.length} resolved`)}
    ${mini('Verified rider coverage',riders.length?pct(verified.length,riders.length)+'%':'—',`${verified.length} of ${riders.length} registered`)}
    ${mini('Average rider rating',rAvg?rAvg.toFixed(1)+' / 5':'—',`${rt.length} rating${rt.length===1?'':'s'}`)}
    ${mini('Fare checks (7 days)',c7,trend(c7,c14))}
   </div>
   <div class="gf-insight" role="note"><strong>Insight</strong><span>${top?`Most reported issue in the last 30 days: <b>${E(catLabel(top[0]))}</b> (${top[1]} of ${total30}, ${pct(top[1],total30)}%).`:'No reports in the last 30 days.'} Reports this week: <b>${r7}</b> (${trend(r7,r14)}).</span></div>
   <p class="gf-kpi-ctx">${(s.users||[]).length} users · ${(s.users||[]).filter(u=>u.role==='commuter').length} commuters · ${(s.users||[]).filter(u=>u.role==='rider').length} rider accounts · ${riders.length} registered riders · ${reports.length} total reports · ${(typeof activeFareRows==='function'?activeFareRows().length:0)} active fare rows</p>`;
  const sig=[sos.length,pendRep.length,pendV.length,reports.length,riders.length,Math.round((rAvg||0)*10)].join('|');
  box.dataset.sig=sig;
  if(sig!==prev&&window.gfCountUp)window.gfCountUp(box);
}
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-go]');if(b&&b.closest('#gf-admin-kpis'))go(b.dataset.go);});
const oldRenderAdmin=window.renderAdmin;
if(typeof oldRenderAdmin==='function'){window.renderAdmin=function(){const r=oldRenderAdmin.apply(this,arguments);safe(adminKpis)();return r;};}

const oldRiderDash=window.renderRiderDashboard;
if(typeof oldRiderDash==='function'){
  window.renderRiderDashboard=function(){
    const r=oldRiderDash.apply(this,arguments);
    safe(()=>{
      const k=qa('#rider-kpis .kpi');
      k.forEach((el,i)=>{el.classList.remove('tone-ok','tone-warn','tone-danger');el.classList.toggle('gf-kpi-lead',i===0);});
      const v=(q('#rider-verification')?.textContent||'').trim();
      if(k[0])k[0].classList.add(v==='Verified'?'tone-ok':v==='Rejected'||v==='Suspended'?'tone-danger':'tone-warn');
      if(k[2]&&Number(k[2].querySelector('.kpi-value')?.textContent)>0)k[2].classList.add('tone-warn');
      if(k[3]&&Number(k[3].querySelector('.kpi-value')?.textContent)>0)k[3].classList.add('tone-danger');
    })();
    return r;
  };
}

const isImg=p=>/\.(png|jpe?g|webp)$/i.test(String(p||''));
window.renderFareResolutions=function(){
  const rows=(S()?.fareResolutions)||[];
  const card=r=>{
    const url=r.public_url||r.file_url||'';
    const date=r.created_at?new Date(r.created_at).toLocaleDateString('en-PH',{year:'numeric',month:'short',day:'numeric'}):'';
    return `<article class="gf-resolution-item">${url&&isImg(r.document_path)?`<a class="gf-res-thumb" href="${E(url)}" target="_blank" rel="noopener"><img src="${E(url)}" alt="Joint Resolution document preview" loading="lazy"></a>`:`<span class="gf-res-icon" aria-hidden="true">📄</span>`}
      <div><strong>${E(r.resolution_title||'Joint Resolution')}</strong><small>${E(date)}${r.version_code?' · '+E(r.version_code):''}</small>
      <p>${E(r.description||'No description provided.')}</p>${url?`<a class="gf-res-link" href="${E(url)}" target="_blank" rel="noopener">Open supporting document ↗</a>`:''}</div></article>`;
  };
  const list=rows.length?'<div class="gf-resolution-list">'+rows.map(card).join('')+'</div>':'<p class="small-note">No Joint Resolution has been published with a fare update yet.</p>';
  ['gf-public-resolutions','gf-admin-resolutions'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=list;});
  const mc=q('#panel-matrix .matrix-content');
  if(mc){
    let b=q('#gf-latest-resolution');
    if(!b){b=document.createElement('div');b.id='gf-latest-resolution';b.className='gf-latest-res';const t=q('.matrix-table',mc);if(t&&t.parentNode)t.parentNode.insertBefore(b,t);else mc.insertBefore(b,mc.firstChild);}
    const r=rows[0];const url=r&&(r.public_url||r.file_url);
    b.innerHTML=r?`<span class="gf-latest-tag">Latest basis</span><div><strong>${E(r.resolution_title||'Joint Resolution')}</strong><span>${E(r.description||'').slice(0,160)}${(r.description||'').length>160?'…':''}</span></div>${url?`<a class="btn btn-secondary btn-sm" href="${E(url)}" target="_blank" rel="noopener">View document</a>`:''}<button type="button" class="gf-linkbtn" data-open-res>All resolutions</button>`:'<span class="gf-latest-tag muted-tag">Basis</span><div><strong>Joint Resolution No. 1, s. 2026</strong><span>Supporting documents for future fare updates will appear here.</span></div>';
  }
};
document.addEventListener('click',e=>{if(e.target.closest?.('[data-open-res]')){buildTabs('matrix');selectTab('matrix','resolutions');}});

const calcSteps=[['1','Pickup'],['2','Drop-off'],['3','Fare']];
const buildCalc=safe(()=>{
  const body=q('#panel-map .map-ctrl-body');
  if(!body||body.dataset.gfCalc)return;body.dataset.gfCalc='1';
  const t=q('#panel-map .map-ctrl-title');if(t)t.textContent='Plan your fare';
  const st=q('#panel-map .map-ctrl-sub');if(st)st.textContent='Three quick steps · distance follows real roads';
  q('#gf-route-guide')?.remove();q('#gf-route-help')?.remove();

  const stepper=document.createElement('ol');stepper.id='gf-stepper';stepper.className='gf-stepper';
  stepper.innerHTML=calcSteps.map(([n,l])=>`<li data-s="${n}"><button type="button"><b>${n}</b><span>${l}</span></button></li>`).join('');
  stepper.addEventListener('click',e=>{
    const li=e.target.closest('li');if(!li)return;
    if(li.dataset.s==='1')window.setMode('pickup');
    else if(li.dataset.s==='2')window.setMode('dropoff');
    else if(S()?.pickupMarker&&S()?.dropoffMarker)window.calculateFare(true);
  });

  const seg=document.createElement('div');seg.id='gf-mode-seg';seg.className='gf-seg';seg.setAttribute('role','group');seg.setAttribute('aria-label','How do you want to measure the trip?');
  seg.innerHTML='<button type="button" data-m="route" aria-pressed="true">📍 On the map</button><button type="button" data-m="live" aria-pressed="false">📡 Live GPS</button>';
  seg.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.m==='live')window.setMode('live');
    else{const s=S();window.setMode(s?.pickupMarker&&!s?.dropoffMarker?'dropoff':'pickup');}
  });

  const modes=q('.map-mode-btns',body);
  (modes||body.firstChild).before?.(stepper,seg);
  modes?.classList.add('gf-hidden');

  const actions=q('#fare-actions');
  const reset=actions&&qa('button',actions).find(b=>/clearAll/.test(b.getAttribute('onclick')||''));
  const locate=q('#locate-btn');
  const tools=document.createElement('div');tools.id='gf-tools-row';tools.className='gf-tools';
  if(locate){locate.textContent='◎ Use my location';tools.appendChild(locate);}
  if(reset){reset.textContent='↺ Reset';tools.appendChild(reset);}

  const live=document.createElement('details');live.id='gf-live-tools';live.className='gf-live-tools';
  live.innerHTML='<summary>📡 Live GPS trip tracking <small>optional</small></summary><div class="gf-live-body"></div>';
  const lb=q('.gf-live-body',live);
  ['#live-monitor-card','#live-trip-btn','#stop-live-trip-btn','#live-trip-status'].forEach(s=>{const el=q(s);if(el)lb.appendChild(el);});

  const save=q('#save-btn'),res=q('#fare-result');
  if(save&&res){save.classList.add('gf-save');res.appendChild(save);}

  const order=[stepper,seg,modes,q('#pickup-row'),q('#dropoff-row'),q('#map-instruction'),actions,tools,res,live,q('.map-safety-strip'),q('#sos-map-btn')].filter(Boolean);
  order.forEach(el=>body.appendChild(el));
  const calc=q('#calculate-btn');if(calc){calc.textContent='Calculate fare';calc.classList.add('gf-primary-cta');}
  refreshCalc();
});
function refreshCalc(){
  const s=S();if(!s)return;
  const stepper=q('#gf-stepper');if(!stepper)return;
  const p=!!s.pickupMarker,d=!!s.dropoffMarker,live=s.currentMode==='live';
  const res=q('#fare-result');const shown=!!res&&res.style.display&&res.style.display!=='none';
  const active=live?0:!p?1:!d?2:3;
  qa('li',stepper).forEach(li=>{
    const n=+li.dataset.s;
    li.classList.toggle('done',live?false:(n===1?p:n===2?d:shown));
    li.classList.toggle('active',n===active);
  });
  stepper.classList.toggle('is-live',live);
  qa('#gf-mode-seg button').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.m==='live')===live)));
  q('#map-sidebar')?.classList.toggle('gf-live',live);
  const det=q('#gf-live-tools');if(det&&live&&!det.open)det.open=true;
  const calc=q('#calculate-btn');if(calc)calc.disabled=!live&&!(p&&d);
  const fs=q('#gf-fare-status');if(fs)fs.hidden=/^ready to calculate\.?$/i.test(fs.textContent.trim());
  if(shown&&!refreshCalc.was){setTimeout(()=>res.scrollIntoView({block:'nearest',behavior:'smooth'}),120);}
  refreshCalc.was=shown;
}
['setMode','clearAll','clearPin'].forEach(n=>{const f=window[n];if(typeof f==='function'){window[n]=function(){const r=f.apply(this,arguments);try{refreshCalc();}catch(e){}return r;};}});
safe(()=>{
  const sbEl=q('#map-sidebar');if(!sbEl)return;let raf=0;
  new MutationObserver(()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>safe(refreshCalc)());}).observe(sbEl,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['style']});
})();

const PRIVACY_VERSION='2026-11-18-v1';
const openPrivacy=()=>{const m=q('#gf-privacy-modal');if(!m)return;m.classList.toggle('gf-readonly',!S()?.user?.id);m.classList.add('active');};
const profilePrivacy=safe(()=>{
  const host=q('#profile-content');const s=S();if(!host||!s?.user||q('#gf-profile-privacy'))return;
  let accepted=false;try{accepted=localStorage.getItem('geofare.privacy.'+s.user.id)===PRIVACY_VERSION;}catch(e){}
  const mail='mailto:mfrta@manolofortich.gov.ph?subject='+encodeURIComponent('GeoFare data privacy request')+'&body='+encodeURIComponent('Request type (access / correction / deletion):\nAccount email: '+(s.user.email||'')+'\nDetails:\n');
  const c=document.createElement('section');c.id='gf-profile-privacy';c.className='form-card gf-privacy-card';
  c.innerHTML=`<h3>Data privacy</h3>
   <div class="score-row"><span>Privacy notice</span><strong>${accepted?'Acknowledged':'Not yet acknowledged'}</strong></div>
   <ul class="gf-privacy-points"><li>Your contact details are visible only to authorised MFRTA personnel.</li><li>Public rider views show verification information only, never private contact or licence details.</li><li>Reports can be filed anonymously. Your name is then hidden from report viewers.</li></ul>
   <div class="toolbar-row"><button type="button" class="btn btn-secondary btn-sm" id="gf-open-privacy">Read privacy notice</button><a class="btn btn-secondary btn-sm" href="${mail}">Request access, correction or deletion</a></div>`;
  host.appendChild(c);q('#gf-open-privacy',c).addEventListener('click',openPrivacy);if(typeof window.gfCheckPrivacy==='function')window.gfCheckPrivacy().then(()=>{const status=c.querySelector('.score-row strong');if(status&&localStorage.getItem('geofare.privacy.'+s.user.id)===PRIVACY_VERSION)status.textContent='Acknowledged';}).catch(()=>{});
});
const oldRenderProfile=window.renderProfile;
if(typeof oldRenderProfile==='function'){window.renderProfile=function(){const r=oldRenderProfile.apply(this,arguments);profilePrivacy();return r;};}
safe(()=>{const l=q('#signup-privacy-link');if(l)l.addEventListener('click',openPrivacy);})();

const oldShow=window.showPanel;
if(typeof oldShow==='function'){
  window.showPanel=function(){
    const args=Array.from(arguments);
    if(roleNow()==='rider'&&args[0]==='riders')args[0]='rider-dashboard';
    const r=oldShow.apply(this,args);
    safe(()=>{
      const id=S()?.currentPanel;
      buildTabs(id);initPagers();
      if(id==='admin')adminKpis();
      if(id==='map')buildCalc();
      if(id==='matrix'||id==='fare-admin')window.renderFareResolutions();
      const uid=S()?.user?.id;if(uid&&window.__gfPrivUser!==uid){window.__gfPrivUser=uid;window.gfCheckPrivacy?.();}
      root.dataset.panel=id||'';
    })();
    return r;
  };
}
safe(()=>{
  buildCalc();initPagers();
  ['admin','rider-dashboard','safety','ratings','report','reports','fare-admin','matrix'].forEach(buildTabs);
})();
safe(()=>{if(S()?.user&&S()?.role&&appEl&&appEl.style.display!=='none')window.showPanel(S().currentPanel);})();
window.addEventListener('resize',()=>{sbApply();},{passive:true});
})();
