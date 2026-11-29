(function(){
  function syncAdminLayout(){
    const role=window.state?.role||'';
    document.documentElement.dataset.role=role;
  }
  function syncMenuState(){
    const open=document.getElementById('sidebar')?.classList.contains('active');
    document.body.classList.toggle('sidebar-open',!!open);
    document.getElementById('menu-toggle')?.setAttribute('aria-expanded',String(!!open));
  }
  syncAdminLayout();
  syncMenuState();
  window.addEventListener('resize',syncAdminLayout,{passive:true});
  document.addEventListener('click',syncMenuState);
  setInterval(syncAdminLayout,800);

'use strict';
const gfPhotoKey=id=>'geofare.sos.photo.'+String(id);
const gfGetPhoto=id=>{try{const cached=localStorage.getItem(gfPhotoKey(id));if(cached)return cached;const alert=(state.safetyAlerts||[]).find(x=>String(x.id)===String(id));const match=String(alert?.message||'').match(/Photo URL:\s*(https?:\/\/[^\s]+)/i);return match?match[1]:''}catch(_){return ''}};
const gfSetPhoto=(id,value)=>{try{localStorage.setItem(gfPhotoKey(id),value);return true}catch(_){return false}};
function gfCoords(message){const m=String(message||'').match(/Location:\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/i);return m?{lat:Number(m[1]),lng:Number(m[2])}:null;}
function gfMessage(message){return String(message||'').replace(/\n?Location:\s*-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?/i,'').replace(/\n?Photo URL:\s*https?:\/\/[^\s]+/i,'').trim();}
function gfStars(){document.querySelectorAll('.star-field').forEach(field=>{const box=field.querySelector('.star-input'),input=field.querySelector('input[type="hidden"]');if(!box||!input||box.dataset.ready==='1')return;box.dataset.ready='1';box.innerHTML='';for(let i=1;i<=5;i++){const b=document.createElement('button');b.type='button';b.className='star';b.textContent='★';b.setAttribute('aria-label',i+' star'+(i===1?'':'s'));b.addEventListener('click',()=>{input.value=String(i);Array.from(box.children).forEach((x,n)=>x.classList.toggle('active',n<i));box.setAttribute('aria-valuenow',String(i));});b.addEventListener('mouseenter',()=>Array.from(box.children).forEach((x,n)=>x.classList.toggle('active',n<i)));b.addEventListener('mouseleave',()=>{const v=Number(input.value||0);Array.from(box.children).forEach((x,n)=>x.classList.toggle('active',n<v));});box.appendChild(b);}box.setAttribute('role','radiogroup');box.setAttribute('aria-valuemin','1');box.setAttribute('aria-valuemax','5');});}
function gfPhotoPreview(){const input=$('sos-photo');if(!input||input.dataset.previewReady==='1')return;input.dataset.previewReady='1';const img=document.createElement('img');img.className='sos-photo-preview';img.alt='Selected emergency photo preview';input.insertAdjacentElement('afterend',img);input.addEventListener('change',()=>{const file=input.files&&input.files[0];if(!file){img.style.display='none';img.removeAttribute('src');return}if(!file.type.startsWith('image/')){input.value='';img.style.display='none';toast('Please select an image file.','error');return}const reader=new FileReader();reader.onload=()=>{img.src=reader.result;img.style.display='block'};reader.readAsDataURL(file);});}
async function gfSendSOS(){
const message=($('sos-message')?.value||'').trim(),file=$('sos-photo')?.files?.[0];
if(!message)return toast('Please describe the safety concern before sending an SOS alert.','error');
if(!file)return toast('Please attach an emergency photo before sending the SOS alert.','error');
if(!state.user?.id)return toast('You must be signed in to send an SOS alert.','error');
if(!file.type.startsWith('image/'))return toast('The SOS attachment must be an image.','error');
if(file.size>8*1024*1024)return toast('Please keep the emergency photo below 8 MB.','error');
if(!confirm('Send an SOS safety alert now?'))return;
setBusy(true,'Sending SOS alert…');
try{
let coords={latitude:null,longitude:null};
if(navigator.geolocation){try{const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:10000,maximumAge:15000}));coords={latitude:Number(pos.coords.latitude),longitude:Number(pos.coords.longitude)};}catch(_){}}
const now=new Date().toISOString(),random=(globalThis.crypto?.randomUUID?.()||Math.random().toString(36)).replace(/-/g,'').slice(0,10).toUpperCase(),ref='SOS-'+new Date().getFullYear()+'-'+random,locationText=coords.latitude!=null?'Location: '+coords.latitude.toFixed(6)+', '+coords.longitude.toFixed(6):'Location unavailable';
let photoUrl='';
if(usingSupabase()){
const extension=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
const path='sos/'+String(state.user.id)+'/'+ref+'.'+extension;
const upload=await supabaseClient.storage.from('safety-alerts').upload(path,file,{contentType:file.type,upsert:false});
if(upload.error)throw new Error('Emergency photo upload failed: '+upload.error.message);
const publicResult=supabaseClient.storage.from('safety-alerts').getPublicUrl(path);
photoUrl=publicResult?.data?.publicUrl||'';
if(!photoUrl)throw new Error('The uploaded emergency photo URL could not be generated.');
}
const actorName=String(state.profile?.full_name||state.user.user_metadata?.full_name||state.user.email||'Registered user');
const payload={user_id:state.user.id,title:'SOS Alert '+ref,message:message+'\n'+locationText+(photoUrl?'\nPhoto URL: '+photoUrl:''),severity:'critical',is_read:false,created_at:now};
let saved;
if(usingSupabase()){
const result=await supabaseClient.from('safety_alerts').insert(payload).select('*').single();
if(result.error)throw result.error;
saved=result.data;
if(photoUrl)gfSetPhoto(saved.id,photoUrl);
await loadData();
}else{
const a=read(STORAGE.safety,[]);
saved={id:globalThis.crypto?.randomUUID?.()||'sos-'+Date.now(),...payload,local_only:true,actor_name:actorName};
a.unshift(saved);write(STORAGE.safety,a);state.safetyAlerts=a;gfSetPhoto(saved.id,dataUrl);
}
$('sos-message').value='';$('sos-photo').value='';
const preview=document.querySelector('.sos-photo-preview');if(preview){preview.style.display='none';preview.removeAttribute('src');}
renderSafety();renderCommuterDashboard();renderRiderDashboard();
if(typeof addAudit==='function')await addAudit('SOS alert submitted',saved.id,{target_type:'safety_alert',reference_no:ref,actor_name:actorName});
toast('SOS '+ref+' recorded successfully.','success');
}catch(error){console.error('SOS submission failed:',error);toast('SOS was not recorded: '+(error?.message||'database rejected the submission')+'. Your message and photo remain on this form.','error');}
finally{setBusy(false);}
}
function gfReplaceSOSButton(){const old=$('sos-submit');if(!old||old.dataset.gfReady==='1')return;const btn=old.cloneNode(true);btn.dataset.gfReady='1';old.replaceWith(btn);btn.addEventListener('click',gfSendSOS);gfPhotoPreview();}
function gfSafetyRows(){const rows=state.safetyAlerts||[];return rows;}
function gfRenderSafetyMaps(){document.querySelectorAll('.gf-safety-map[data-map-ready="0"]').forEach(el=>{el.dataset.mapReady='1';const c=el.dataset.coords;if(!c||typeof L==='undefined')return;const [lat,lng]=c.split(',').map(Number);if(!Number.isFinite(lat)||!Number.isFinite(lng))return;setTimeout(()=>{try{const mapInstance=L.map(el,{zoomControl:true,attributionControl:false}).setView([lat,lng],16);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19}).addTo(mapInstance);L.marker([lat,lng]).addTo(mapInstance).bindPopup('SOS emergency location').openPopup();setTimeout(()=>mapInstance.invalidateSize(),120);}catch(e){console.warn('Safety map failed',e)}},0);});}
function gfSafetyMarkup(a){const coords=gfCoords(a.message),photo=gfGetPhoto(a.id),photoIsUrl=/^(https?:|data:)/i.test(photo),actor=(state.users||[]).find(u=>String(u.id)===String(a.user_id)),actorName=a.actor_name||actor?.full_name||actor?.email||((String(state.user?.id||'')===String(a.user_id||''))?(state.profile?.full_name||state.user?.email):'Registered user');return '<article class="data-card safety-record integrated-safety-card"><div class="report-record-head"><div><div class="card-title">'+esc(a.title||'SOS Safety Alert')+'</div><div class="muted">'+esc(new Date(a.created_at||Date.now()).toLocaleString('en-PH'))+'</div></div><span class="status-badge '+esc(safetyDisplayClass(a))+'">'+esc(safetyDisplayStatus(a))+'</span></div><div class="small-note">Submitted by: '+esc(actorName)+' · Severity: '+esc(a.severity||'critical')+' · '+(a.is_read?'Read':'Unread')+'</div><p class="report-description">'+esc(gfMessage(a.message))+'</p>'+(coords?'<div class="safety-alert-detail"><strong>Current emergency location</strong><div class="safety-alert-map gf-safety-map" data-map-ready="0" data-coords="'+esc(coords.lat+','+coords.lng)+'"></div></div>':'<div class="safety-alert-detail"><strong>Current emergency location</strong><p class="small-note">Location was not available when this SOS was submitted.</p></div>')+(photo?'<div class="safety-alert-detail"><strong>Emergency photo</strong><img class="safety-alert-photo" src="'+esc(photo)+'" alt="SOS emergency evidence"></div>':'<div class="safety-alert-detail"><strong>Emergency photo</strong><p class="small-note">No photo evidence is attached to this alert record.</p></div>')+'<div class="table-actions"><button type="button" class="btn btn-secondary btn-sm gf-safety-read" data-id="'+esc(a.id)+'" data-read="'+(a.is_read?'false':'true')+'">'+(a.is_read?'Mark unread':'Mark read')+'</button></div></article>';}
function gfRenderIntegratedSafety(){if(state.role!=='admin')return;const target=$('integrated-safety-content');if(!target)return;const filter=$('admin-safety-filter')?.value||'all',q=($('admin-safety-search')?.value||'').trim().toLowerCase(),rows=gfSafetyRows().filter(a=>(filter==='all'||safetyDisplayStatus(a)===filter)&&(!q||String(a.title||'').toLowerCase().includes(q)||String(a.message||'').toLowerCase().includes(q)||String(a.id||'').toLowerCase().includes(q)));target.innerHTML=rows.length?rows.map(gfSafetyMarkup).join(''):'<div class="empty-state">No SOS safety alerts match the current filter.</div>';document.querySelectorAll('.gf-safety-read').forEach(b=>b.addEventListener('click',async()=>{await updateSafetyReadState(b.dataset.id,b.dataset.read==='true');gfEnhanceReports();}));gfRenderSafetyMaps();}
function gfRecordDate(x){return new Date(x.created_at||x.updated_at||x.calculated_at||x.timestamp||x.date||0);}
function gfRecordSets(){return {reports:state.reports||[],safety:state.safetyAlerts||[],calculations:state.calculations||[],audit:state.audit||[],users:state.users||[]};}
function gfSelectedTypes(){return Array.from(document.querySelectorAll('.gf-record-type:checked')).map(x=>x.value);}
function gfRecordsForPrint(){const types=gfSelectedTypes(),fromVal=$('gf-record-from')?.value||'',toVal=$('gf-record-to')?.value||'',from=fromVal?new Date(fromVal):null,to=toVal?new Date(toVal):null,sets=gfRecordSets();let rows=[];types.forEach(type=>(sets[type]||[]).forEach(x=>rows.push({...x,_type:type})));if(from)rows=rows.filter(x=>gfRecordDate(x)>=from);if(to)rows=rows.filter(x=>gfRecordDate(x)<=to);return {rows,from,to,types};}
function gfRecordLabel(type){return ({reports:'Rider Report',safety:'SOS Safety Alert',calculations:'Fare Calculation',audit:'Audit Log',users:'Account Activity'})[type]||type;}
function gfRecordDetails(x){return String(x.description||x.message||x.action||x.target||x.route||x.notes||'').replace(/Location:\s*-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?/i,'').trim();}
function gfUpdatePrintCount(){const r=gfRecordsForPrint(),el=$('gf-record-count');if(el)el.textContent=r.rows.length+' record'+(r.rows.length===1?'':'s')+' match the selected filters.';}
function gfPrintRecords(){
  const r=gfRecordsForPrint();
  if(!r.types.length)return toast('Select at least one record or log type to print.','error');
  if(!r.rows.length)return toast('No records match the selected type and time range.','info');
  const w=window.open('','_blank','width=1100,height=800');
  if(!w)return toast('The print window was blocked. Please allow pop-ups for GeoFare.','error');
  const range=(r.from?r.from.toLocaleString('en-PH'):'All time')+' to '+(r.to?r.to.toLocaleString('en-PH'):'Present');
  const body=r.rows.sort((a,b)=>gfRecordDate(b)-gfRecordDate(a)).map(x=>'<tr><td>'+esc(gfRecordLabel(x._type))+'</td><td>'+esc(x.reference_no||x.title||x.action||x.id||'Record')+'</td><td>'+esc(gfRecordDate(x).toLocaleString('en-PH'))+'</td><td>'+esc(x.status||x.severity||'Recorded')+'</td><td>'+esc(gfRecordDetails(x))+'</td></tr>').join('');
  const printHtml='<!doctype html><html><head><meta charset="utf-8"><title>GeoFare Administrative Records</title><style>body{font-family:Arial,sans-serif;color:#111;padding:28px}h1{font-size:22px;margin:0 0 6px}.meta{font-size:11px;color:#555;margin-bottom:18px}table{width:100%;border-collapse:collapse;font-size:10px}th,td{border:1px solid #bbb;padding:7px;text-align:left;vertical-align:top}th{background:#edf2f7}@media print{body{padding:0}}</style></head><body><h1>GeoFare Administrative Records</h1><div class="meta">Record types: '+esc(r.types.map(gfRecordLabel).join(', '))+'<br>Time range: '+esc(range)+'<br>Generated: '+esc(new Date().toLocaleString('en-PH'))+'</div><table><thead><tr><th>Type</th><th>Reference / Record</th><th>Date & Time</th><th>Status</th><th>Details</th></tr></thead><tbody>'+body+'</tbody></table></body></html>';
  w.document.open();
  w.document.write(printHtml);
  w.document.close();
  setTimeout(()=>w.print(),120);
}
function gfBuildTools(){if(state.role!=='admin')return;const host=document.querySelector('#panel-reports .management-content');if(!host||$('admin-record-tools'))return;const box=document.createElement('section');box.id='admin-record-tools';box.className='form-card admin-record-tools';box.innerHTML='<div class="report-record-head"><div><span class="section-label">Administrative records</span><h3>Reports & Logs Print Center</h3><p class="small-note">Choose exactly which records the administrator wants to keep or print, with an editable date and time range.</p></div><span class="role-chip">PRINTABLE RECORDS</span></div><div class="admin-record-checks"><label class="admin-record-check"><input class="gf-record-type" type="checkbox" value="reports" checked> Rider reports</label><label class="admin-record-check"><input class="gf-record-type" type="checkbox" value="safety" checked> SOS alerts</label><label class="admin-record-check"><input class="gf-record-type" type="checkbox" value="calculations"> Fare calculations</label><label class="admin-record-check"><input class="gf-record-type" type="checkbox" value="audit"> Audit logs</label><label class="admin-record-check"><input class="gf-record-type" type="checkbox" value="users"> Account activity</label></div><div class="admin-record-range"><div class="form-group"><label class="form-label" for="gf-record-from">From</label><input class="form-input" id="gf-record-from" type="datetime-local"></div><div class="form-group"><label class="form-label" for="gf-record-to">To</label><input class="form-input" id="gf-record-to" type="datetime-local"></div></div><div class="admin-record-actions"><button type="button" class="btn btn-primary" id="gf-print-records">🖨 Print selected records</button><button type="button" class="btn btn-secondary btn-sm" id="gf-clear-record-filters">Reset filters</button></div><div class="admin-record-count" id="gf-record-count"></div>';host.appendChild(box);box.querySelectorAll('.gf-record-type').forEach(x=>x.addEventListener('change',gfUpdatePrintCount));$('gf-record-from').addEventListener('change',gfUpdatePrintCount);$('gf-record-to').addEventListener('change',gfUpdatePrintCount);$('gf-print-records').addEventListener('click',gfPrintRecords);$('gf-clear-record-filters').addEventListener('click',()=>{box.querySelectorAll('.gf-record-type').forEach(x=>x.checked=['reports','safety'].includes(x.value));$('gf-record-from').value='';$('gf-record-to').value='';gfUpdatePrintCount()});gfUpdatePrintCount();}
function gfBuildSafetySection(){if(state.role!=='admin')return;const host=document.querySelector('#panel-reports .management-content');if(!host||$('integrated-safety-section'))return;const sec=document.createElement('section');sec.id='integrated-safety-section';sec.className='form-card integrated-safety-wrap';sec.innerHTML='<div class="report-record-head"><div><span class="section-label">Unified safety management</span><h3>Safety Alerts & Emergency Evidence</h3><p class="small-note">SOS alerts are managed here together with rider reports. Each alert shows the sender’s current location directly on a map and its submitted photo evidence.</p></div><div class="safety-queue-tools"><input class="form-input" id="admin-safety-search" placeholder="Search SOS alerts"><select class="form-select" id="admin-safety-filter"><option value="all">All statuses</option><option value="New">New</option><option value="Acknowledged">Acknowledged</option><option value="Responded">Responded</option><option value="Resolved">Resolved</option><option value="Dismissed">Dismissed</option></select></div></div><div id="integrated-safety-content"></div>';host.appendChild(sec);$('admin-safety-search').addEventListener('input',gfRenderIntegratedSafety);$('admin-safety-filter').addEventListener('change',gfRenderIntegratedSafety);}
function gfEnhanceReports(){if(state.role!=='admin')return;const panel=document.getElementById('panel-reports');if(!panel)return;const title=panel.querySelector('.panel-title');const sub=panel.querySelector('.panel-sub');if(title)title.textContent='Reports & Safety Management';if(sub)sub.textContent='Rider reports, SOS safety alerts, emergency locations, evidence, and printable administrative records.';gfBuildTools();gfBuildSafetySection();gfRenderIntegratedSafety();}
function gfDecorateStats(){if(state.role!=='admin')return;const icons=['👥','🧑‍💼','🛵','🛺','✓','⏳','💵','⚠️','🔎','✓','🆘'];document.querySelectorAll('#admin-stats .stat-card').forEach((card,i)=>{if(card.querySelector('.stat-icon'))return;const icon=document.createElement('div');icon.className='stat-icon';icon.textContent=icons[i]||'📊';card.insertBefore(icon,card.firstChild);});}
function gfAfterPanel(){gfStars();gfPhotoPreview();gfReplaceSOSButton();if(state.role==='admin'){gfDecorateStats();if(state.currentPanel==='reports')setTimeout(gfEnhanceReports,0);}}
const originalRenderAdmin=window.renderAdmin;if(typeof originalRenderAdmin==='function'){window.renderAdmin=function(){const r=originalRenderAdmin.apply(this,arguments);setTimeout(gfDecorateStats,0);return r;};}
const originalRenderRatings=window.renderRatings;if(typeof originalRenderRatings==='function'){window.renderRatings=function(){const r=originalRenderRatings.apply(this,arguments);setTimeout(()=>{gfStars();if(typeof gfEnsureRatingStarsFinal==='function')gfEnsureRatingStarsFinal();},0);return r;};}
const originalShowPanel=window.showPanel;if(typeof originalShowPanel==='function'){window.showPanel=function(panel){const r=originalShowPanel.apply(this,arguments);setTimeout(gfAfterPanel,0);return r;};}
const originalRenderSafety=window.renderSafety;if(typeof originalRenderSafety==='function'){window.renderSafety=function(){const r=originalRenderSafety.apply(this,arguments);setTimeout(gfAfterPanel,0);return r;};}
const originalLoadData=window.loadData;if(typeof originalLoadData==='function'){window.loadData=async function(){const r=await originalLoadData.apply(this,arguments);setTimeout(gfAfterPanel,0);return r;};}
setTimeout(gfAfterPanel,300);

function gfEnsureAdminReports(){if(window.state?.role!=='admin')return;const panel=document.getElementById('panel-reports');if(!panel)return;const active=panel.classList.contains('active');if(active){gfEnhanceReports();}}
setTimeout(gfEnsureAdminReports,700);
setInterval(gfEnsureAdminReports,1000);
document.addEventListener('click',function(e){const b=e.target.closest('[data-panel="reports"],#nav-reports');if(b)setTimeout(gfEnsureAdminReports,80);});

function gfEnsureAdminReports(){if(window.state?.role!=='admin')return;const panel=document.getElementById('panel-reports');if(!panel)return;const active=panel.classList.contains('active');if(active){gfEnhanceReports();}}
setTimeout(gfEnsureAdminReports,700);
setInterval(gfEnsureAdminReports,1000);
document.addEventListener('click',function(e){const b=e.target.closest('[data-panel="reports"],#nav-reports');if(b)setTimeout(gfEnsureAdminReports,80);});

})();
