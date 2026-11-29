(()=>{
const pendingAllowed=new Set(['rider-dashboard','map','matrix','safety','logs','profile','about']);
const isPending=()=>state?.role==='rider'&&String(getCurrentRider()?.verification_status||getCurrentRider()?.status||state.profile?.verification_status||'Pending').toLowerCase()!=='verified';
const pendingNotice='<section class="form-card" style="margin:24px"><div style="font-size:34px;margin-bottom:10px">🔒</div><h3 style="font:800 20px Syne,sans-serif;margin-bottom:8px">Account verification required</h3><p class="small-note" style="font-size:13px;line-height:1.7">Your rider account is currently pending verification. The MFRTA administrator must verify your account before you can access this module. You can still use the fare calculator, fare matrix, SOS alerts, fare history, and your profile while verification is pending.</p><span class="status-badge status-pending" style="margin-top:14px">Pending MFRTA verification</span></section>';
const originalNavForRole=navForRole;
window.navForRole=function(role){const nav=originalNavForRole(role);if(role==='rider'&&isPending())return nav.filter(x=>pendingAllowed.has(x[0]));return nav;};
const originalShowPanel=showPanel;
window.showPanel=function(panel){if(isPending()&&!pendingAllowed.has(panel)){const target=$('panel-'+panel);if(target){document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));target.classList.add('active');target.innerHTML='<div class="panel-header"><div class="panel-title">Verification required</div><div class="panel-sub">This feature is available after MFRTA verification.</div></div>'+pendingNotice;state.currentPanel=panel;renderNav();if(innerWidth<=768)closeSidebar();}else originalShowPanel.call(this,'rider-dashboard');toast('This module is locked until the MFRTA administrator verifies your rider account.','info');return;}return originalShowPanel.call(this,panel);};
const safeName=r=>mergedRiderName(r)||r?.full_name||r?.name||'Rider';
const censored=v=>v?'••••••••':'Not publicly available';
const originalPublicCard=riderPublicCard;
window.riderPublicCard=function(r){const html=originalPublicCard(r);if(state?.role==='admin')return html;return html.replace(/(<span>Business permit<\/span><strong>)[\s\S]*?(<\/strong>)/i,'$1'+censored(r.business_permit_reference||r.business_permit_no)+'$2');};
const originalPublicData=publicRiderData;
window.publicRiderData=function(r){if(state?.role==='admin')return originalPublicData(r);return originalPublicData(r).map(([k,v])=>/permit|license|address|contact|or\/cr|email/i.test(k)?[k,censored(v)]:[k,v]);};
const originalRenderRiders=renderRiders;
window.renderRiders=function(){originalRenderRiders();if(state?.role==='admin')return;document.querySelectorAll('#rider-results .data-card').forEach(card=>{card.querySelectorAll('.score-row').forEach(row=>{if(/business permit/i.test(row.textContent)){const strong=row.querySelector('strong');if(strong)strong.textContent='••••••••';}});});};
const originalOpenPublic=openPublicRiderProfile;
window.openPublicRiderProfile=function(id){originalOpenPublic(id);if(state?.role==='admin')return;const details=$('public-rider-details');if(details)details.querySelectorAll('.public-rider-field').forEach(field=>{if(/permit|license|address|contact|or\/cr/i.test(field.textContent)){const strong=field.querySelector('strong');if(strong)strong.textContent='••••••••';}});};
const originalReportDirectory=renderReportRiderDirectory;
if(typeof originalReportDirectory==='function')window.renderReportRiderDirectory=function(){originalReportDirectory();if(state?.role==='admin')return;document.querySelectorAll('.report-rider-info').forEach(box=>box.querySelectorAll('div').forEach(div=>{if(/^permit/i.test(div.querySelector('small')?.textContent||'')){const strong=div.querySelector('strong');if(strong)strong.textContent='••••••••';}}));};
const originalPrintReport=printReport;
window.printReport=function(){if(state?.role!=='admin'){toast('Only the MFRTA administrator can print official reports.','error');return;}return originalPrintReport();};
const originalDownloadReportFile=downloadReportFile;
if(typeof originalDownloadReportFile==='function')window.downloadReportFile=function(...args){if(state?.role!=='admin'){toast('Only the MFRTA administrator can download official reports.','error');return;}return originalDownloadReportFile.apply(this,args);};
const oldInput=$('sos-photo');
if(oldInput){oldInput.setAttribute('accept','image/*');oldInput.removeAttribute('multiple');}
const form=$('rating-form');
if(form)form.onsubmit=async e=>{
  e.preventDefault();
  if(state.role!=='commuter')return toast('Only commuter accounts can submit rider feedback.','error');
  const riderId=$('rating-rider')?.value;
  const vals={professionalism:Number($('rate-prof')?.value),safety:Number($('rate-safe')?.value),punctuality:Number($('rate-punct')?.value),service_quality:Number($('rate-service')?.value),comment:($('rate-comment')?.value||'').trim()};
  const scores=[vals.professionalism,vals.safety,vals.punctuality,vals.service_quality];
  if(!riderId||scores.some(v=>!Number.isInteger(v)||v<1||v>5))return toast('Please provide valid 1–5 ratings for every criterion.','error');
  const rider=findRider(riderId);
  if(!rider||!isRiderVisible(rider)||(rider.verification_status||rider.status)!=='Verified')return toast('Only verified riders can be rated.','error');
  const now=Date.now(),cooldown=12*60*60*1000,commuterId=state.user.id;
  const cachedPrevious=(state.ratings||[]).filter(x=>String(x.rider_id)===String(rider.id)&&String(x.commuter_id)===String(commuterId)).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))[0];
  if(cachedPrevious&&now-new Date(cachedPrevious.created_at||0).getTime()<cooldown){const remaining=cooldown-(now-new Date(cachedPrevious.created_at||0).getTime());return toast('You can rate this rider again in '+Math.ceil(remaining/3600000)+' hour(s). The cooldown is 12 hours.','info');}
  setBusy(true,'Submitting rating…');
  try{
    const payload={...vals,rider_id:rider.id,commuter_id:commuterId,created_at:new Date().toISOString()};
    const localPayload={...payload,rider_name:safeName(rider)};
    if(usingSupabase()){
      const {data:existing,error:lookupError}=await supabaseClient.from('ratings').select('*').eq('commuter_id',commuterId).eq('rider_id',rider.id).maybeSingle();
      if(lookupError)throw lookupError;
      let data,error;
      if(existing){
        const existingTime=new Date(existing.created_at||0).getTime();
        if(Number.isFinite(existingTime)&&now-existingTime<cooldown){const remaining=cooldown-(now-existingTime);return toast('You can rate this rider again in '+Math.ceil(remaining/3600000)+' hour(s). The cooldown is 12 hours.','info');}
        ({data,error}=await supabaseClient.from('ratings').update(payload).eq('id',existing.id).select('*').single());
      }else{
        ({data,error}=await supabaseClient.from('ratings').insert(payload).select('*').single());
      }
      if(error)throw error;
      await loadData();
      await addAudit(existing?'Rider rating updated':'Rider rating submitted',data.id,{rider_id:rider.id,rider_name:safeName(rider)});
    }else{
      const a=read(STORAGE.ratings,[]),idx=a.findIndex(x=>String(x.rider_id)===String(rider.id)&&String(x.commuter_id)===String(commuterId));
      if(idx>=0){const oldTime=new Date(a[idx].created_at||0).getTime();if(Number.isFinite(oldTime)&&now-oldTime<cooldown){const remaining=cooldown-(now-oldTime);return toast('You can rate this rider again in '+Math.ceil(remaining/3600000)+' hour(s). The cooldown is 12 hours.','info');}a[idx]={...a[idx],...localPayload};}
      else a.unshift({...localPayload,id:globalThis.crypto?.randomUUID?.()||`rating-${Date.now()}`});
      write(STORAGE.ratings,a);state.ratings=a;
    }
    form.reset();refreshRiderViews();renderRatings();renderAdmin();toast('Rating submitted successfully. You may rate this rider again after 12 hours.','success');
  }catch(error){console.error('Rating submission failed:',error);toast(error.message||'The rating could not be completed.','error');}
  finally{setBusy(false);}
};
const originalRenderRatings=renderRatings;
window.renderRatings=function(){originalRenderRatings();document.querySelectorAll('#ratings-content .rating-record-card .card-title').forEach((el,i)=>{const rows=state.role==='rider'?state.ratings.filter(r=>String(r.rider_id)===String(getCurrentRider()?.id)||String(r.rider_id)===String(state.profile?.rider_id)||String(r.rider_id)===String(state.user?.id)):state.ratings;const row=rows[i];if(row){const rider=state.riders.find(x=>String(x.id)===String(row.rider_id));el.textContent=row.rider_name|| (rider?safeName(rider):'Rider');}});if(state.role==='commuter'){const sel=$('rating-rider');if(sel){Array.from(sel.options).forEach(opt=>{if(!opt.value)return;const rider=findRider(opt.value);const prev=(state.ratings||[]).filter(x=>String(x.rider_id)===String(opt.value)&&String(x.commuter_id)===String(state.user.id)).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))[0];if(prev&&Date.now()-new Date(prev.created_at||0).getTime()<12*3600000){const remain=Math.ceil((12*3600000-(Date.now()-new Date(prev.created_at||0).getTime()))/3600000);opt.textContent=safeName(rider)+' · available in '+remain+'h';}});}}};
const originalRenderNav=renderNav;
window.renderNav=function(){originalRenderNav();if(isPending()){document.querySelectorAll('#role-nav .nav-link').forEach(b=>{if(!pendingAllowed.has(b.id.replace('nav-','')))b.remove();});}};
})();
