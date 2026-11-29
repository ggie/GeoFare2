(function(){
 'use strict';
 const byId=id=>document.getElementById(id);
 const norm=v=>String(v??'').trim().toLowerCase().replace(/[^a-z0-9]/g,'');
 const parsedReport=r=>typeof parseReportDetails==='function'?parseReportDetails(r?.description):{data:{},body:String(r?.description||'')};
 function riderForReport(r){
  const parsed=parsedReport(r),d=parsed.data||{},refs=[r?.rider_reference,d.rider_public_id,r?.rider_id,r?.rider_public_id].map(norm).filter(Boolean),plate=norm(d.plate_number||r?.plate_number||'');
  return (state?.riders||[]).find(x=>{const keys=[x.public_id,x.id,x.rider_id,x.plate_number].map(norm).filter(Boolean);return refs.some(v=>keys.includes(v))||(plate&&norm(x.plate_number)===plate)})||null;
 }
 function receiptModel(r){
  const parsed=parsedReport(r),d=parsed.data||{},rider=riderForReport(r);
  const plate=d.plate_number||r?.plate_number||rider?.plate_number||'Not specified';
  const fareRaw=d.fare_demanded??d.fare??r?.fare;
  const fare=Number(String(fareRaw??'').replace(/[^0-9.\-]/g,''));
  const complainant=d.complainant_name||d.complainant||r?.complainant||'Submitted by account holder';
  return {reference_no:r?.reference_no||'GeoFare Report',rider_name:rider?(typeof mergedRiderName==='function'?mergedRiderName(rider):(rider.full_name||rider.public_name||'Registered rider')):(d.rider_public_id||r?.rider_reference||'Unregistered / unidentified rider'),rider_public_id:rider?.public_id||d.rider_public_id||r?.rider_reference||'',rider_registered:!!rider,plate,incident_datetime:r?.incident_datetime||r?.created_at||new Date().toISOString(),route:r?.location_text||r?.route||'Not specified',fare:Number.isFinite(fare)?fare:0,category:r?.category||'Other transportation concern',description:parsed.body||r?.description||'No additional description provided.',complainant,status:r?.status||'New',created_at:r?.created_at||new Date().toISOString()};
 }
 function openReceipt(r){
  if(!r)return toast('The selected report record could not be found. Refresh the report list and try again.','error');
  const model=receiptModel(r);
  if(typeof reportDocumentHtml!=='function')return toast('The report receipt template is unavailable.','error');
  let modal=byId('gf-receipt-modal');
  if(!modal){modal=document.createElement('div');modal.id='gf-receipt-modal';modal.className='gf-receipt-modal';modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.innerHTML='<section class="gf-receipt-dialog"><div class="gf-receipt-toolbar"><strong id="gf-receipt-title">Report receipt</strong><div class="gf-receipt-toolbar-actions"><button type="button" class="btn btn-primary btn-sm" id="gf-receipt-download">Download PDF</button><button type="button" class="btn btn-secondary btn-sm" id="gf-receipt-close">Close</button></div></div><iframe class="gf-receipt-frame" id="gf-receipt-frame" title="Incident report receipt"></iframe></section>';document.body.appendChild(modal);modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('active')});byId('gf-receipt-close').addEventListener('click',()=>modal.classList.remove('active'));document.addEventListener('keydown',e=>{if(e.key==='Escape')modal.classList.remove('active')});}
  modal.dataset.reportId=String(r.id||'');modal.dataset.reference=String(r.reference_no||'');byId('gf-receipt-title').textContent='Receipt · '+model.reference_no;try{byId('gf-receipt-frame').srcdoc=reportDocumentHtml(model);}catch(error){const message=String(error?.message||'The report could not be displayed.');byId('gf-receipt-frame').srcdoc='<!doctype html><html><body style="font-family:Arial;padding:24px"><h3>Report details unavailable</h3><p>'+message.replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#39;'}[c]))+'</p></body></html>';}byId('gf-receipt-download').onclick=()=>downloadReceiptPdf(model);modal.classList.add('active');
 }
 function downloadReceiptPdf(r){
  if(!r)return toast('The report receipt is unavailable.','error');
  const model=receiptModel(r);let w=null;
  try{w=window.open('','_blank','width=850,height=950');if(!w)throw new Error('Your browser blocked the print window. Allow pop-ups for GeoFare, then try again.');w.opener=null;w.document.open();w.document.write(reportDocumentHtml(model));w.document.close();setTimeout(()=>{try{w.focus();w.print()}catch(e){toast('The print dialog could not be opened.','error')}},650);toast('Choose “Save as PDF” in the print destination to download your report slip.','info');}catch(e){toast(e.message||'Unable to open the PDF print view.','error');}
 }
 function visibleReports(){if(typeof window.gfVisibleReportsForCurrentUser==='function')return window.gfVisibleReportsForCurrentUser();const rows=state?.reports||[];if(state?.role==='admin')return rows;if(state?.role==='rider'){const rider=typeof getCurrentRider==='function'?getCurrentRider():null;return rows.filter(r=>!!rider&&riderForReport(r)?.id===rider.id)}return rows.filter(r=>String(r.complainant_id||r.user_id||'')===String(state?.user?.id||''));}
 window.gfOpenIncidentReceipt=openReceipt;
 window.gfDownloadIncidentReceipt=downloadReceiptPdf;
 window.renderReports=function(){
  const target=byId('reports-content');if(!target)return;
  const all=visibleReports(),filter=byId('report-filter')?.value||'all',rows=all.filter(r=>filter==='all'||String(r.status||'New')===filter);
  if(!rows.length){const message=state?.role==='rider'?'No reports or concerns linked to your rider profile were found. Reports matched to your public ID or plate number will appear here.':state?.role==='commuter'?'You have not submitted any incident reports yet. Your submitted reports and downloadable slips will appear here.':'No incident or complaint records match the selected filter.';target.innerHTML='<div class="log-empty"><div class="log-empty-icon">⚠</div>'+message+'</div>';return;}
  target.innerHTML=rows.map(r=>{
   const parsed=parsedReport(r),d=parsed.data||{},rider=riderForReport(r),model=receiptModel(r),status=r.status||'New',plate=model.plate,description=model.description;
   const riderLabel=state?.role==='rider'?(rider?.public_id||rider?.plate_number||'Your rider profile'):(rider?(typeof mergedRiderName==='function'?mergedRiderName(rider):(rider.public_name||rider.full_name||rider.public_id)):r.rider_reference||d.rider_public_id||'—');
   const adminActions=state?.role==='admin'?'<div class="toolbar-row report-admin-actions"><select class="form-select report-status" data-id="'+esc(r.id)+'"><option '+(status==='New'?'selected':'')+'>New</option><option '+(status==='Under Review'?'selected':'')+'>Under Review</option><option '+(status==='Resolved'?'selected':'')+'>Resolved</option><option '+(status==='Dismissed'?'selected':'')+'>Dismissed</option></select><button type="button" class="btn btn-primary btn-sm update-report" data-id="'+esc(r.id)+'">Update status</button></div>':'';
   const receiptButtons=state?.role==='commuter'||state?.role==='admin'?'<div class="receipt-actions"><button type="button" class="btn btn-secondary btn-sm gf-open-receipt" data-id="'+esc(r.id)+'">View receipt</button><button type="button" class="btn btn-primary btn-sm gf-download-receipt" data-id="'+esc(r.id)+'">Download PDF slip</button></div>':state?.role==='rider'?'<div class="receipt-actions"><button type="button" class="btn btn-secondary btn-sm gf-open-receipt" data-id="'+esc(r.id)+'">View report details</button></div>':'';
   const submitter=state?.role==='admin'?'<div><small>Submitted by</small><strong>'+esc(d.complainant_name||d.complainant||r.complainant_name||(state.users||[]).find(u=>String(u.id)===String(r.complainant_id||r.user_id))?.full_name||'Commuter account')+'</strong></div>':'';
   return '<article class="data-card report-record-card" data-report-id="'+esc(r.id)+'"><div class="report-record-head"><div><div class="card-title">'+esc(r.reference_no||'Report')+'</div><div class="muted">'+esc(typeof reportTypeLabel==='function'?reportTypeLabel(r.category||'other'):r.category||'Incident report')+' · '+esc(new Date(r.created_at||Date.now()).toLocaleString('en-PH'))+'</div></div><span class="status-badge '+esc(statusClass(status))+'">'+esc(status)+'</span></div><div class="report-meta-grid"><div><small>Rider reference</small><strong>'+esc(riderLabel)+'</strong></div><div><small>Plate</small><strong>'+esc(plate)+'</strong></div><div><small>Route</small><strong>'+esc(model.route)+'</strong></div><div><small>Incident time</small><strong>'+esc(new Date(model.incident_datetime).toLocaleString('en-PH'))+'</strong></div>'+submitter+'</div><p class="report-description">'+esc(description)+'</p>'+receiptButtons+adminActions+'</article>';
  }).join('');
  target.querySelectorAll('.gf-open-receipt').forEach(b=>b.addEventListener('click',()=>{const r=rows.find(x=>String(x.id)===String(b.dataset.id));openReceipt(r)}));
  target.querySelectorAll('.gf-download-receipt').forEach(b=>b.addEventListener('click',()=>{const r=rows.find(x=>String(x.id)===String(b.dataset.id));downloadReceiptPdf(r)}));
  target.querySelectorAll('.update-report').forEach(b=>b.addEventListener('click',()=>updateReport(b.dataset.id)));
 };
 const oldLoad=window.loadData;if(typeof oldLoad==='function')window.loadData=async function(){const result=await oldLoad.apply(this,arguments);if(byId('reports-content')&&byId('reports-content').offsetParent!==null)window.renderReports();return result};
 const oldShow=window.showPanel;if(typeof oldShow==='function')window.showPanel=function(panel){const result=oldShow.apply(this,arguments);if(panel==='reports')setTimeout(()=>window.renderReports(),0);return result};
 document.addEventListener('change',e=>{if(e.target?.id==='report-filter')window.renderReports()});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{if(byId('reports-content'))window.renderReports()});
})();
