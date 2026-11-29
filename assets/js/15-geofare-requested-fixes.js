(function(){
  const $id=id=>document.getElementById(id);
  const safeText=v=>String(v??'').trim();
  const escHtml=v=>typeof esc==='function'?esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const originalNavForRole=window.navForRole;
  const allowedPending=new Set(['rider-dashboard','map','matrix','safety','logs','profile','about']);
  function pendingRider(){
    if(!window.state||state.role!=='rider')return false;
    const rider=typeof getCurrentRider==='function'?getCurrentRider():null;
    const status=safeText(rider?.verification_status||rider?.status||state.profile?.verification_status||state.profile?.status||'Pending').toLowerCase();
    return !['verified','active-approved'].includes(status);
  }

  function setupAssociationSelector(){
    const select=$id('signup-group-select'),manual=$id('signup-group');
    if(!select||!manual)return;
    const values=new Set();
    const add=v=>{v=safeText(v);if(v&&v!=='—'&&v.toLowerCase()!=='unknown')values.add(v);};
    try{
      (state?.riders||[]).forEach(r=>add(r.ally_group||r.association||r.ally||r.group));
      (state?.registeredRiders||[]).forEach(r=>add(r.ally_group||r.association||r.ally||r.group));
      (typeof MFRTA_RIDER_SOURCE!=='undefined'&&Array.isArray(MFRTA_RIDER_SOURCE)?MFRTA_RIDER_SOURCE:[]).forEach(r=>add(r.association||r.ally_group||r.group));
      (typeof MFRTA_RIDER_RECORDS!=='undefined'&&Array.isArray(MFRTA_RIDER_RECORDS)?MFRTA_RIDER_RECORDS:[]).forEach(r=>add(r.association||r.ally_group||r.group));
    }catch(e){console.debug('Association list will refresh after sign-in.',e);}
    const existing=Array.from(select.options).filter(o=>o.value&&o.value!=='__manual__').map(o=>o.value);
    existing.forEach(add);
    const chosen=select.value;
    select.innerHTML='<option value="">Choose an existing association</option>';
    Array.from(values).sort((a,b)=>a.localeCompare(b)).forEach(v=>{
      const o=document.createElement('option');o.value=v;o.textContent=v;select.appendChild(o);
    });
    const manualOption=document.createElement('option');manualOption.value='__manual__';manualOption.textContent='Other / Enter manually';select.appendChild(manualOption);
    if(chosen&&Array.from(select.options).some(o=>o.value===chosen))select.value=chosen;
    const sync=()=>{
      const isManual=select.value==='__manual__'||!select.value;
      manual.style.display=isManual?'block':'none';
      manual.required=select.value==='__manual__';
      if(select.value&&select.value!=='__manual__')manual.value='';
    };
    select.onchange=sync;
    sync();
  }

  if(typeof window.navForRole==='function'){
    window.navForRole=function(role){
      const nav=originalNavForRole?originalNavForRole(role):[];
      if(role==='rider'&&pendingRider()){
        const complete=originalNavForRole?originalNavForRole('rider'):[];
        return complete.map(item=>item.slice());
      }
      return nav;
    };
  }
  const originalRenderNav=window.renderNav;
  if(typeof originalRenderNav==='function'){
    window.renderNav=function(){
      originalRenderNav();
      if(!pendingRider())return;
      const nav=$id('role-nav');
      if(!nav)return;
      const complete=(originalNavForRole?originalNavForRole('rider'):[]);
      complete.forEach(([id,icon,label])=>{
        if($id('nav-'+id))return;
        const b=document.createElement('button');
        b.type='button';b.id='nav-'+id;b.className='nav-link'+(state.currentPanel===id?' active':'');
        b.title=label;b.setAttribute('aria-label',label);
        b.innerHTML='<span class="nav-icon" aria-hidden="true">'+escHtml(icon)+'</span><span class="nav-label">'+escHtml(label)+'</span><span class="pending-lock" aria-hidden="true">🔒</span>';
        b.addEventListener('click',()=>window.showPanel(id));
        nav.appendChild(b);
      });
      nav.querySelectorAll('.nav-link').forEach(b=>{
        const id=b.id.replace(/^nav-/,'');
        const lock=!allowedPending.has(id);
        const old=b.querySelector('.pending-lock');
        if(lock&&!old){const span=document.createElement('span');span.className='pending-lock';span.setAttribute('aria-hidden','true');span.textContent='🔒';b.appendChild(span);}
        if(!lock&&old)old.remove();
        if(lock)b.setAttribute('aria-label',(b.title||b.textContent)+' (locked until MFRTA approval)');
      });
    };
  }

  const originalShowPanel=window.showPanel;
  if(typeof originalShowPanel==='function'){
    window.showPanel=function(panel){
      if(pendingRider()&&!allowedPending.has(panel)){
        const target=$id('panel-'+panel);
        if(target){
          document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));
          target.classList.add('active');
          target.innerHTML='<div class="panel-header"><div class="panel-title">Module temporarily locked</div><div class="panel-sub">This module will become available after verification.</div></div><section class="form-card" style="margin:24px;max-width:760px"><div style="font-size:40px;margin-bottom:12px" aria-hidden="true">🔒</div><h3 style="font-size:22px;margin-bottom:10px">Your rider account is currently pending</h3><p style="font-size:16px;line-height:1.8;color:var(--text2)">You cannot access this module yet. Please wait for the MFRTA administrator to review and approve your rider account. You will be able to use this feature after your account is verified.</p><div style="margin-top:18px;padding:14px;border-radius:10px;background:var(--gold-dim);color:var(--text);font-size:15px;font-weight:700">Status: Pending MFRTA approval</div><button type="button" class="btn btn-secondary" style="margin-top:18px;min-height:46px" id="pending-return-dashboard">Return to Rider Dashboard</button></section>';
          state.currentPanel=panel;
          $id('pending-return-dashboard')?.addEventListener('click',()=>window.showPanel('rider-dashboard'));
          window.renderNav?.();
          if(window.innerWidth<=768)window.closeSidebar?.();
          if(typeof toast==='function')toast('This module is locked until MFRTA approves your rider account.','info');
          return;
        }
      }
      return originalShowPanel.apply(this,arguments);
    };
  }

  function getReportSubmitter(report,parsed){
    const parsedName=parsed?.data?.complainant_name||parsed?.data?.reporter_name||parsed?.data?.submitted_by;
    if(parsedName&&safeText(parsedName).toLowerCase()!=='anonymous')return safeText(parsedName);
    if(report?.complainant_name||report?.reporter_name||report?.submitted_by)return safeText(report.complainant_name||report.reporter_name||report.submitted_by);
    const uid=String(report?.complainant_id||report?.user_id||'');
    if(uid&&String(state?.user?.id||'')===uid)return safeText(state.profile?.full_name||state.user.user_metadata?.full_name||state.user.email)||'Signed-in user';
    const collections=[state?.users,state?.profiles,state?.accounts,state?.userProfiles];
    for(const list of collections){
      if(!Array.isArray(list))continue;
      const user=list.find(u=>String(u.id||u.user_id||u.auth_user_id||'')===uid);
      if(user)return safeText(user.full_name||user.name||user.display_name||user.email)||'Registered user';
    }
    return uid?'Registered user':'Name not available';
  }
  const originalRenderReports=window.renderReports;
  if(typeof originalRenderReports==='function'){
    window.renderReports=function(){
      originalRenderReports.apply(this,arguments);
      const own=state?.role==='admin'?(state.reports||[]):(state.reports||[]).filter(r=>String(r.complainant_id||r.user_id)===String(state?.user?.id));
      const filter=$id('report-filter')?.value||'all';
      const rows=own.filter(r=>filter==='all'||r.status===filter);
      const cards=document.querySelectorAll('#reports-content .report-record-card');
      rows.forEach((r,i)=>{
        const card=cards[i];if(!card)return;
        const parsed=typeof parseReportDetails==='function'?parseReportDetails(r.description):{data:{}};
        const reporter=getReportSubmitter(r,parsed);
        let field=card.querySelector('.report-submitter-field');
        if(!field){field=document.createElement('div');field.className='report-submitter-field';field.innerHTML='<small>Submitted by</small><strong></strong>';const grid=card.querySelector('.report-meta-grid');if(grid)grid.appendChild(field);}
        const strong=field.querySelector('strong');if(strong)strong.textContent=reporter;
      });
      restrictPrintControls();
    };
  }

  function restrictPrintControls(){
    const admin=state?.role==='admin';
    document.querySelectorAll('button,a,input[type="button"],input[type="submit"]').forEach(el=>{
      const label=safeText(el.innerText||el.value||el.getAttribute('aria-label')||el.title);
      if(!/print|download report|export records|print records|print report/i.test(label))return;
      if(admin){el.style.removeProperty('display');el.removeAttribute('aria-hidden');return;}
      el.style.display='none';el.setAttribute('aria-hidden','true');
    });
  }
  const originalPrint=window.print;
  window.print=function(){
    if(state?.role!=='admin'){if(typeof toast==='function')toast('Only the MFRTA administrator can print reports and records.','error');return;}
    return originalPrint.apply(this,arguments);
  };
  const printReportOriginal=window.printReport;
  if(typeof printReportOriginal==='function'){
    window.printReport=function(){
      const role=typeof resolveGeoFareRoleForAction==='function'?resolveGeoFareRoleForAction():(state?.role||'');
      if(role==='commuter'&&window._currentReport)return printReportOriginal.apply(this,arguments);
      if(role!=='admin'){if(typeof toast==='function')toast('You can print a slip for your own generated incident report. Official reports and records are restricted to the MFRTA administrator.','error');return;}
      return printReportOriginal.apply(this,arguments);
    };
  }
  const originalDownload=window.downloadReportFile;
  if(typeof originalDownload==='function'){
    window.downloadReportFile=function(report){
      const role=(typeof window.resolveGeoFareRoleForAction==='function'?window.resolveGeoFareRoleForAction():'')||state?.profile?.role||state?.role||'';
      const ownComplaintSlip=role==='commuter'&&!!state?.user&&!!report&&!!report.reference_no;
      if(role!=='admin'&&!ownComplaintSlip){if(typeof toast==='function')toast('Official reports and records are restricted to the MFRTA administrator. You may download your own generated incident report slip.','error');return;}
      return originalDownload.apply(this,arguments);
    };
  }
  const originalShare=window.submitReportToMfrtaGmail;
  if(typeof originalShare==='function'){
    window.submitReportToMfrtaGmail=function(report){
      const role=(typeof window.resolveGeoFareRoleForAction==='function'?window.resolveGeoFareRoleForAction():'')||state?.profile?.role||state?.role||'';
      const ownComplaintSlip=role==='commuter'&&!!state?.user&&!!report&&!!report.reference_no;
      if(role!=='admin'&&!ownComplaintSlip){if(typeof toast==='function')toast('Only the MFRTA administrator can export official reports. Commuters can submit their own generated incident complaint slips.','error');return;}
      return originalShare.apply(this,arguments);
    };
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('button,a');
    if(!el)return;
    const label=safeText(el.innerText||el.title||el.getAttribute('aria-label'));
    const ownSlipPrint=!!(state?.user&&window._currentReport&&el.id==='print-report-btn'&&resolveGeoFareRoleForAction()==='commuter');
    if(state?.role!=='admin'&&!ownSlipPrint&&/print|download report|export records|print records|print report/i.test(label)){
      e.preventDefault();e.stopImmediatePropagation();
      if(typeof toast==='function')toast('Official reports and records are restricted to the MFRTA administrator. You may print your own generated incident report slip.','error');
    }
  },true);

  const style=document.createElement('style');
  style.textContent='.pending-lock{margin-left:auto;font-size:12px;opacity:.85}.nav-link{min-height:46px}.report-submitter-field{padding:8px 0;min-width:160px}.report-submitter-field small{display:block;color:var(--text3);font-size:11px;margin-bottom:4px}.report-submitter-field strong{font-size:13px;overflow-wrap:anywhere}#signup-group-select{min-height:46px}#signup-group{min-height:46px}';
  document.head.appendChild(style);

  document.addEventListener('DOMContentLoaded',setupAssociationSelector);
  setupAssociationSelector();
  $id('signup-role')?.addEventListener('change',()=>{setupAssociationSelector();});
  const originalSetupAuthUI=window.setupAuthUI;
  const authSwitch=$id('auth-switch');
  authSwitch?.addEventListener('click',()=>setTimeout(setupAssociationSelector,0));
  if(typeof window.loadData==='function'){
    const priorLoad=window.loadData;
    window.loadData=async function(){const out=await priorLoad.apply(this,arguments);setupAssociationSelector();return out;};
  }
  const initialRender=window.renderReports;
  if(typeof initialRender==='function')initialRender();
  restrictPrintControls();
})();
