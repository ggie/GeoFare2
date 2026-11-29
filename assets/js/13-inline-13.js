(function(){
  const priorRenderReports=window.renderReports;
  function resolveReportRider(report){
    const parsed=typeof parseReportDetails==='function'?parseReportDetails(report.description):{data:{}};
    const ref=String(report.rider_reference||parsed.data?.rider_public_id||'').trim();
    const plate=String(parsed.data?.plate_number||'').trim().toLowerCase();
    return (state.riders||[]).find(r=>ref&&(String(r.public_id||'')===ref||String(r.id||'')===ref)||plate&&String(r.plate_number||'').trim().toLowerCase()===plate)||null;
  }
  window.renderReports=function(){
    if(typeof priorRenderReports==='function')priorRenderReports();
    const own=state.role==='admin'?state.reports:(state.reports||[]).filter(r=>String(r.complainant_id||r.user_id)===String(state.user?.id));
    const filter=document.getElementById('report-filter')?.value||'all';
    const rows=own.filter(r=>filter==='all'||r.status===filter);
    const cards=document.querySelectorAll('#reports-content .report-record-card');
    rows.forEach((report,i)=>{
      const card=cards[i];if(!card)return;
      const field=card.querySelector('.report-meta-grid > div:first-child');if(!field)return;
      const rider=resolveReportRider(report);
      const publicId=String(rider?.public_id||report.rider_reference||'—');
      const name=rider?(typeof mergedRiderName==='function'?mergedRiderName(rider):(rider.full_name||rider.name||'Registered rider')):'';
      const verified=rider&&(rider.verification_status||rider.status)==='Verified';
      field.innerHTML='<small>Rider reference</small>'+(name&&verified?`<strong><button type="button" class="report-rider-reference-link" data-rider-id="${String(rider.id).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')}" title="Open verified public rider profile">${typeof esc==='function'?esc(name):name}</button></strong><small class="report-public-id">Public ID: ${typeof esc==='function'?esc(publicId):publicId}</small>`:name?`<strong>${typeof esc==='function'?esc(name):name}</strong><small class="report-public-id">Public ID: ${typeof esc==='function'?esc(publicId):publicId}</small>`:`<strong>${typeof esc==='function'?esc(publicId):publicId}</strong>`);
    });
    document.querySelectorAll('.report-rider-reference-link').forEach(btn=>btn.addEventListener('click',()=>{if(typeof openPublicRiderProfile==='function')openPublicRiderProfile(btn.dataset.riderId);}));
  };
  const style=document.createElement('style');style.textContent='.report-rider-reference-link{appearance:none;border:0;background:none;padding:0;color:var(--primary,#D4621A);font:inherit;font-weight:700;text-align:left;text-decoration:underline;text-underline-offset:3px;cursor:pointer}.report-public-id{display:block;margin-top:3px;color:var(--text-muted,#64748b);font-size:.78rem}';document.head.appendChild(style);
})();
