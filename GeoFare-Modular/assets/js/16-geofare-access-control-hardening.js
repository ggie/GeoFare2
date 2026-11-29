(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const safe=v=>String(v==null?'':v).trim();
  const pendingAllowed=new Set(['rider-dashboard','map','matrix','safety','logs','profile','about']);
  function riderIsPending(){
    if(!window.state||state.role!=='rider')return false;
    let rider=null;
    try{rider=typeof getCurrentRider==='function'?getCurrentRider():null;}catch(_){rider=null;}
    const raw=safe(rider?.verification_status||rider?.status||state.profile?.verification_status||state.profile?.status||'pending').toLowerCase();
    return !['verified','active-approved'].includes(raw);
  }
  function showPendingNotice(){
    let modal=byId('geofare-pending-access-modal');
    if(!modal){
      modal=document.createElement('div');modal.id='geofare-pending-access-modal';
      modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','geofare-pending-title');
      modal.style.cssText='position:fixed;inset:0;z-index:10050;background:rgba(5,18,32,.62);display:flex;align-items:center;justify-content:center;padding:20px;';
      modal.innerHTML='<section style="width:min(520px,100%);background:var(--surface,#fff);color:var(--text,#0f1f2e);border:1px solid var(--border,#d6e4f0);border-radius:18px;padding:26px;box-shadow:0 20px 60px rgba(0,0,0,.25)"><div style="font-size:36px;margin-bottom:10px" aria-hidden="true">🔒</div><h2 id="geofare-pending-title" style="font-size:21px;margin:0 0 10px">Your rider account is currently pending</h2><p style="line-height:1.7;color:var(--text2,#4a6080)">This module is unavailable until the MFRTA administrator verifies your rider account. Please wait for the admin (MFRTA) to review and approve your account. The module will become accessible after verification.</p><div style="margin-top:16px;padding:12px;border-radius:10px;background:var(--gold-dim,#fff7ed);font-weight:700">Account status: Pending MFRTA verification</div><div style="display:flex;justify-content:flex-end;margin-top:18px"><button type="button" class="btn btn-primary" id="geofare-pending-close">Got it</button></div></section>';
      document.body.appendChild(modal);
      modal.addEventListener('click',e=>{if(e.target===modal)modal.style.display='none';});
      modal.querySelector('#geofare-pending-close').addEventListener('click',()=>modal.style.display='none');
      document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.style.display!=='none')modal.style.display='none';});
    }
    modal.style.display='flex';
    byId('geofare-pending-close')?.focus();
  }
  const priorShowPanel=window.showPanel;
  if(typeof priorShowPanel==='function'){
    window.showPanel=function(panel){
      if(riderIsPending()&&!pendingAllowed.has(panel)){
        showPendingNotice();
        if(window.innerWidth<=768&&typeof window.closeSidebar==='function')window.closeSidebar();
        return;
      }
      return priorShowPanel.apply(this,arguments);
    };
  }
  function rejectNonCommuterReport(){
    const resolvedRole=(typeof window.resolveGeoFareRoleForAction==='function' ? window.resolveGeoFareRoleForAction() : '') || state.profile?.role || state.role || state.user?.app_metadata?.role || state.user?.user_metadata?.role || '';
    if(resolvedRole && String(resolvedRole).trim().toLowerCase()==='commuter') state.role='commuter';
    if(!state.user){if(typeof window.toast==='function')toast('Please sign in with a commuter account before submitting a report.','error');return true;}
    if(state.role!=='commuter'){
      if(typeof window.toast==='function')toast('Only commuter accounts can submit incident reports. Sign in with a commuter account to submit a report.','error');
      return true;
    }
    return false;
  }
  const priorGenerateReport=window.generateReport;
  if(typeof priorGenerateReport==='function'){
    window.generateReport=function(){if(rejectNonCommuterReport())return;return priorGenerateReport.apply(this,arguments);};
  }
  const priorSubmitReport=window.submitReport;
  if(typeof priorSubmitReport==='function'){
    window.submitReport=async function(report){if(rejectNonCommuterReport())return;return priorSubmitReport.apply(this,arguments);};
  }
  const priorRenderNav=window.renderNav;
  if(typeof priorRenderNav==='function'){
    window.renderNav=function(){
      const result=priorRenderNav.apply(this,arguments);
      if(riderIsPending()){
        const nav=byId('role-nav');
        nav?.querySelectorAll('.nav-link').forEach(button=>{
          const id=(button.id||'').replace(/^nav-/,'');
          const locked=!pendingAllowed.has(id);
          button.classList.toggle('pending-module-locked',locked);
          button.setAttribute('aria-disabled',locked?'true':'false');
          if(locked&&!button.querySelector('.pending-lock')){const lock=document.createElement('span');lock.className='pending-lock';lock.setAttribute('aria-hidden','true');lock.textContent='🔒';button.appendChild(lock);}
          if(!locked)button.querySelector('.pending-lock')?.remove();
        });
      }
      return result;
    };
  }
  const style=document.createElement('style');
  style.textContent='.pending-module-locked{opacity:.9}.pending-module-locked .pending-lock{margin-left:auto;font-size:12px}.pending-module-locked:focus-visible{outline:2px solid var(--accent);outline-offset:2px}';
  document.head.appendChild(style);
})();
