(()=>{
'use strict';
const $=s=>{const q=String(s);return /^[#.\[]|[\s>:]/.test(q)?document.querySelector(q):document.getElementById(q);};
const esc=v=>typeof window.esc==='function'?window.esc(String(v??'')):String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const notify=(m,t='info')=>typeof window.toast==='function'?window.toast(m,t):alert(m);
const style=document.createElement('style');
style.textContent=`
:root{--gf-font-body:'DM Sans',system-ui,sans-serif;--gf-font-display:'DM Sans',system-ui,sans-serif}
html,body,#app,button,input,select,textarea,.nav-link,.form-label,.small-note,.muted{font-family:var(--gf-font-body)!important}
h1,h2,h3,h4,.panel-title,.card-title,.hero-card h2,.about-hero-title{font-family:var(--gf-font-display)!important;letter-spacing:-.025em}
.panel-title{font-weight:800!important;font-size:clamp(19px,2vw,25px)!important}.panel-sub{max-width:850px;line-height:1.55}
.management-content,.dashboard-wrap,.report-content{overflow:visible!important;max-height:none!important}
.table-scroll,.table-wrap{max-height:none!important;overflow-x:auto!important;overflow-y:visible!important}
#panel-map .map-sidebar{overscroll-behavior:contain}
#panel-map .map-ctrl-head{position:sticky;top:0;z-index:5;background:var(--surface);padding-bottom:10px}
#panel-map .map-ctrl-title{font-size:20px;font-weight:800}
#panel-map .map-ctrl-body{gap:11px}
#panel-map .map-mode-btns{position:sticky;top:60px;z-index:4;background:var(--surface);padding:6px 0}
#panel-map .pin-row{min-height:66px}
#panel-map .fare-result{position:sticky;bottom:8px;z-index:6;box-shadow:0 12px 34px rgba(12,36,60,.16);border:1px solid var(--border)}
#panel-map .gf-route-guide{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:2px 0 8px}
#panel-map .gf-route-step{padding:9px 8px;border:1px solid var(--border);border-radius:11px;background:var(--surface2);font-size:11px;color:var(--text2);font-weight:700;text-align:center}
#panel-map .gf-route-step strong{display:block;color:var(--accent);font-size:12px;margin-bottom:3px}
#panel-map .gf-route-help{padding:10px 12px;background:var(--accent-dim);border-radius:11px;color:var(--text2);font-size:12px;line-height:1.5}
.gf-resolution-card{border:1px solid var(--border);background:var(--surface);border-radius:14px;padding:15px;margin:14px 0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px;align-items:center}
.gf-resolution-card h3{margin:0 0 5px;font-size:15px}.gf-resolution-card p{margin:0;color:var(--text2);font-size:12px;line-height:1.5}.gf-resolution-card a{font-weight:700;color:var(--accent);white-space:nowrap}
.gf-resolution-list{display:grid;gap:10px;margin-top:12px}.gf-resolution-item{border:1px solid var(--border);background:var(--surface);border-radius:12px;padding:13px}.gf-resolution-item strong{display:block;font-size:13px}.gf-resolution-item p{margin:5px 0;color:var(--text2);font-size:12px;line-height:1.5}.gf-resolution-item small{color:var(--text3)}
.gf-privacy-modal{position:fixed;inset:0;z-index:12000;background:rgba(4,18,34,.68);display:none;align-items:center;justify-content:center;padding:16px}.gf-privacy-modal.active{display:flex}.gf-privacy-dialog{width:min(620px,100%);max-height:90dvh;overflow:auto;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:18px;padding:22px;box-shadow:0 24px 80px rgba(0,0,0,.3)}.gf-privacy-dialog h2{font-size:22px;margin:0 0 8px}.gf-privacy-dialog p,.gf-privacy-dialog li{font-size:13px;line-height:1.65;color:var(--text2)}.gf-privacy-dialog ul{padding-left:20px}.gf-privacy-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px}
.gf-report-mode{display:grid;grid-template-columns:1fr 1fr;gap:10px}.gf-report-mode label{display:flex;gap:9px;align-items:flex-start;border:1px solid var(--border);border-radius:12px;padding:12px;background:var(--surface);cursor:pointer}.gf-report-mode input{margin-top:3px;accent-color:var(--accent)}.gf-report-mode strong{display:block;font-size:12px}.gf-report-mode small{display:block;color:var(--text2);font-size:11px;line-height:1.4;margin-top:3px}
.gf-kpi-priority{border:1px solid var(--border)!important;box-shadow:var(--shadow)!important}.gf-kpi-priority:first-child{border-color:var(--accent)!important}
#panel-fare-admin .fare-admin-actions{align-items:center}#panel-fare-admin .gf-resolution-fields{display:grid;grid-template-columns:1fr 1.4fr;gap:10px;margin-top:12px}#panel-fare-admin .gf-resolution-fields .full{grid-column:1/-1}
html[data-role="rider"] #panel-riders .public-rider-open{display:none!important}
@media(max-width:760px){.gf-resolution-card{grid-template-columns:1fr}.gf-resolution-card a{white-space:normal}.gf-report-mode{grid-template-columns:1fr}#panel-fare-admin .gf-resolution-fields{grid-template-columns:1fr}#panel-map .gf-route-guide{gap:5px}#panel-map .gf-route-step{font-size:10px;padding:8px 5px}.gf-privacy-dialog{padding:18px}}
@media(min-width:769px){.management-content{padding-bottom:28px!important}#panel-map .map-sidebar{max-height:calc(100dvh - 72px);overflow-y:auto!important}}
`;
document.head.appendChild(style);

const oldNavForRole=window.navForRole;
if(typeof oldNavForRole==='function')window.navForRole=function(role){const nav=oldNavForRole.apply(this,arguments)||[];return role==='rider'?nav.filter(x=>x[0]!=='riders'):nav;};
const oldRiderCard=window.riderPublicCard;
if(typeof oldRiderCard==='function')window.riderPublicCard=function(r){const html=oldRiderCard.apply(this,arguments);return state?.role==='rider'?html.replace(/<button[^>]*class="btn btn-primary btn-sm public-rider-open"[\s\S]*?<\/button>/i,''):html;};
const oldOpenPublic=window.openPublicRiderProfile;
if(typeof oldOpenPublic==='function')window.openPublicRiderProfile=function(id){if(state?.role==='rider'){notify('Verified rider profiles are not available from rider accounts.','info');return;}return oldOpenPublic.apply(this,arguments);};

const mapBody=$('#panel-map .map-ctrl-body');
if(mapBody&&!$('#gf-route-guide')){
 const guide=document.createElement('div');guide.id='gf-route-guide';guide.className='gf-route-guide';guide.innerHTML='<div class="gf-route-step"><strong>1 · Pickup</strong>Choose start</div><div class="gf-route-step"><strong>2 · Destination</strong>Choose end</div><div class="gf-route-step"><strong>3 · Fare</strong>View estimate</div>';
 const help=document.createElement('div');help.className='gf-route-help';help.id='gf-route-help';help.textContent='Start by selecting your pickup point on the map. Then choose your destination to calculate the road-distance fare.';
 const modes=mapBody.querySelector('.map-mode-btns');if(modes){modes.after(guide,help);}
}
const oldUpdateInstruction=window.updateInstruction;
if(typeof oldUpdateInstruction==='function')window.updateInstruction=function(){const result=oldUpdateInstruction.apply(this,arguments);const p=!!state?.pickupMarker,d=!!state?.dropoffMarker,help=$('#gf-route-help');if(help)help.textContent=state?.currentMode==='live'?'Live monitoring uses your device GPS. It does not require pickup or destination points.':p&&d?'Both locations are selected. Select Calculate Fare to view your road-distance estimate.':p?'Pickup selected. Now tap the map or choose a destination for your drop-off point.':d?'Destination selected. Now choose your pickup point.':'Step 1: Tap the map to set your pickup point.';return result;};

const fareForm=$('fare-admin-form');
if(fareForm&&!$('#fare-resolution-file')){
 const wrap=document.createElement('div');wrap.className='gf-resolution-fields';wrap.innerHTML='<div class="form-group"><label class="form-label" for="fare-resolution-title">Joint Resolution title / number *</label><input class="form-input" id="fare-resolution-title" maxlength="180" required placeholder="e.g. Joint Resolution No. 01, s. 2026"></div><div class="form-group"><label class="form-label" for="fare-resolution-file">Upload signed Joint Resolution (PDF or image) *</label><input class="form-input" id="fare-resolution-file" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required><small class="small-note">Maximum 10 MB. Upload the official signed resolution or supporting document.</small></div><div class="form-group full"><label class="form-label" for="fare-resolution-description">Description / basis for fare update *</label><textarea class="form-textarea" id="fare-resolution-description" maxlength="1200" rows="3" required placeholder="Explain what this resolution authorizes, its coverage, and the reason for the fare update."></textarea></div>';
 const actions=fareForm.querySelector('.fare-admin-actions');if(actions)actions.before(wrap);else fareForm.appendChild(wrap);
}
const oldFareSubmit=fareForm?.onsubmit;
if(fareForm){fareForm.onsubmit=async e=>{
 e.preventDefault();if(state?.role!=='admin')return notify('Only authorized administrators can update the fare matrix.','error');
 const id=$('fare-edit-id')?.value.trim()||'',min=Number($('#fare-min')?.value),max=Number($('#fare-max')?.value),regular=Number($('#fare-regular')?.value),discount=Number($('#fare-discount')?.value),version=($('#fare-version')?.value||'').trim(),effective=$('#fare-effective-from')?.value;
 const title=$('#fare-resolution-title')?.value.trim(),description=$('#fare-resolution-description')?.value.trim(),file=$('#fare-resolution-file')?.files?.[0];
 if(!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<min||!Number.isFinite(regular)||regular<0||!Number.isFinite(discount)||discount<0)return notify('Enter valid distance and fare values.','error');
 if(!title||!description||!file)return notify('A Joint Resolution title, description, and supporting file are required for every fare update.','error');
 if(file.size>10*1024*1024)return notify('The resolution file must be 10 MB or smaller.','error');
 if(!/^application\/(pdf|x-pdf)$/.test(file.type)&&!/^image\/(jpeg|png|webp)$/.test(file.type))return notify('Upload a PDF, JPG, PNG, or WEBP file.','error');
 if(!usingSupabase()||!supabaseClient)return notify('Connect to Supabase before publishing a fare update with official evidence.','error');
 const overlap=(state.fareMatrix||[]).some(f=>String(f.id)!==String(id)&&String(f.status||'active').toLowerCase()==='active'&&min<=Number(f.maximum_distance)&&max>=Number(f.minimum_distance));if(overlap)return notify('This active distance range overlaps an existing active fare rule.','error');
 setBusy(true,id?'Publishing fare update and resolution…':'Creating fare rule and resolution…');
 let uploadedPath=null;
 try{
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${state.user.id}/${new Date().toISOString().replace(/[:.]/g,'-')}-${crypto.randomUUID()}-${safeName}`;
  const upload=await supabaseClient.storage.from('fare-resolutions').upload(path,file,{contentType:file.type,upsert:false});if(upload.error){const message=String(upload.error.message||'');if(/bucket.*not found|not found.*bucket/i.test(message))throw new Error("Supabase Storage bucket 'fare-resolutions' does not exist. Create the bucket using the GeoFare storage setup SQL, then retry. No fare matrix record was changed.");throw upload.error;}uploadedPath=path;
  const payload={minimum_distance:min,maximum_distance:max,regular_fare:regular,discounted_fare:discount,status:id?(fareRowById(id)?.status||'active'):'active',effective_from:effective?new Date(effective).toISOString():new Date().toISOString(),version_code:version||`MFRTA-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`};
  const rpc=await supabaseClient.rpc('geofare_save_fare_matrix_with_resolution',{p_fare_id:id||null,p_payload:payload,p_document_path:path,p_resolution_title:title,p_description:description});if(rpc.error)throw rpc.error;
  const result=rpc.data||{};await addAudit(id?'Fare matrix updated with Joint Resolution':'Fare matrix created with Joint Resolution',result.fare_id||id||null,{target_type:'fare_matrix',version_code:payload.version_code,resolution_title:title,document_path:path});
  await loadData();resetFareEditor();$('#fare-resolution-title').value='';$('#fare-resolution-description').value='';$('#fare-resolution-file').value='';renderFareAdmin();renderMatrix();renderAdmin();renderFareResolutions();notify('Fare matrix and supporting Joint Resolution published successfully.','success');
 }catch(err){console.error('Fare resolution update failed:',err);notify('Fare update could not be completed: '+(err?.message||'database rejected the change')+'. Your existing fare matrix remains unchanged.', 'error');if(uploadedPath){try{await supabaseClient.storage.from('fare-resolutions').remove([uploadedPath]);}catch(cleanupError){console.warn('Unused resolution upload remains in storage:',cleanupError);}}}
 finally{setBusy(false);}
};}

window.renderFareResolutions=function(){const rows=state?.fareResolutions||[];const html=rows.length?'<div class="gf-resolution-list">'+rows.map(r=>{const url=r.public_url||r.file_url||'';return `<article class="gf-resolution-item"><strong>${esc(r.resolution_title||'Joint Resolution')}</strong><small>${esc(r.created_at?new Date(r.created_at).toLocaleDateString('en-PH'):'')} · ${esc(r.version_code||'Fare matrix update')}</small><p>${esc(r.description||'No description provided.')}</p>${url?`<a href="${esc(url)}" target="_blank" rel="noopener">View supporting document ↗</a>`:''}</article>`;}).join('')+'</div>':'<p class="small-note">No fare resolution documents have been published yet.</p>';
 ['gf-public-resolutions','gf-admin-resolutions'].forEach(id=>{const el=$(id);if(el)el.innerHTML=html;});};
const matrixPanel=$('#panel-matrix');if(matrixPanel&&!$('#gf-public-resolutions')){const box=document.createElement('section');box.className='gf-resolution-card';box.innerHTML='<div><h3>Official Fare Resolutions & Updates</h3><p>Review the Joint Resolutions and supporting documents associated with published fare matrix versions.</p><div id="gf-public-resolutions"></div></div>';matrixPanel.querySelector('.matrix-content')?.appendChild(box);}
const fareAdmin=$('#panel-fare-admin');if(fareAdmin&&!$('#gf-admin-resolutions')){const section=document.createElement('section');section.className='form-card';section.innerHTML='<h3>Published Joint Resolutions</h3><p class="small-note">Supporting documents remain available to users as part of the fare matrix history.</p><div id="gf-admin-resolutions"></div>';$('#fare-admin-table')?.after(section);}
const oldLoadData=window.loadData;if(typeof oldLoadData==='function')window.loadData=async function(){const result=await oldLoadData.apply(this,arguments);if(usingSupabase()){try{const q=await supabaseClient.from('fare_matrix_resolutions').select('id,fare_matrix_id,resolution_title,description,document_path,version_code,created_at').order('created_at',{ascending:false}).limit(100);if(q.error)throw q.error;state.fareResolutions=(q.data||[]).map(r=>({...r,public_url:supabaseClient.storage.from('fare-resolutions').getPublicUrl(r.document_path).data.publicUrl}));}catch(e){console.warn('Fare resolutions could not be loaded:',e);state.fareResolutions=state.fareResolutions||[];}}else state.fareResolutions=state.fareResolutions||[];window.renderFareResolutions?.();return result;};

const reporterCard=$('#panel-report .reporter-card');
if(reporterCard&&!$('#rpt-identity-mode')){const mode=document.createElement('div');mode.className='form-group';mode.innerHTML='<label class="form-label">How would you like to report?</label><div class="gf-report-mode" id="rpt-identity-mode"><label><input type="radio" name="rpt-identity" value="identified" checked><span><strong>Report with my name</strong><small>Your name is included in the complaint record.</small></span></label><label><input type="radio" name="rpt-identity" value="anonymous"><span><strong>Report anonymously</strong><small>Your name will be displayed as Anonymous to report viewers.</small></span></label></div><small class="small-note">Anonymous reports remain linked to your signed-in account privately for report ownership, security, and abuse prevention. Your name is not shown on the submitted report.</small>';
 const name=$('#rpt-name')?.closest('.form-group');if(name)name.before(mode);else reporterCard.appendChild(mode);
 const sync=()=>{const anon=$('input[name="rpt-identity"]:checked')?.value==='anonymous';const input=$('#rpt-name');if(input){input.disabled=anon;input.required=!anon;input.value=anon?'':(input.value||getCommuterReportName?.()||'');input.closest('.form-group').style.opacity=anon?'.55':'1';}};mode.querySelectorAll('input').forEach(x=>x.addEventListener('change',sync));sync();}
const oldGenerate=window.generateReport;
if(typeof oldGenerate==='function')window.generateReport=function(){const mode=$('input[name="rpt-identity"]:checked')?.value||'identified';window._gfReportMode=mode;const name=$('#rpt-name');if(name&&mode==='anonymous')name.value='Anonymous';else if(name&&!name.value.trim()&&typeof getCommuterReportName==='function')name.value=getCommuterReportName();const result=oldGenerate.apply(this,arguments);if(window._currentReport){window._currentReport.reporter_mode=mode;window._currentReport.complainant=mode==='anonymous'?'Anonymous':(name?.value||window._currentReport.complainant);const fields=$('#rp-fields');if(fields){const complainant=Array.from(fields.querySelectorAll('.rp-field')).find(x=>x.querySelector('.rp-key')?.textContent==='Complainant');if(complainant)complainant.querySelector('.rp-val').textContent=window._currentReport.complainant;}}return result;};
const oldSubmitReport=window.submitReport;
if(typeof oldSubmitReport==='function')window.submitReport=async function(r){if(!r)return;const mode=r.reporter_mode||window._gfReportMode||'identified';r.reporter_mode=mode;r.complainant=mode==='anonymous'?'Anonymous':(r.complainant||'Name not provided');if(!r||r._submitting)return;r._submitting=true;setBusy(true,'Submitting report…');try{if(usingSupabase()){
 const details=[`Rider Public ID: ${r.rider_public_id||'Not matched'}`,`Rider Status: ${r.rider_registered?'Registered':'Unregistered / plate-based'}`,`Plate Number: ${r.plate}`,`Fare Demanded: ${Number(r.fare).toFixed(2)}`,`Reporter Mode: ${mode}`,`Complainant Name: ${mode==='anonymous'?'Anonymous':r.complainant}`,'',r.description].join('\n');
 const payload={reference_no:r.reference_no,complainant_id:null,reporter_user_id:state.user.id,reporter_mode:mode,complainant_name:mode==='anonymous'?null:r.complainant,rider_reference:r.rider_public_id||r.plate,category:r.category,incident_datetime:r.incident_datetime,location_text:r.route,description:details,status:'New'};
 const {data,error}=await supabaseClient.from('incidents').insert(payload).select('*').single();if(error)throw error;await addAudit('Report created',data.id,{target_type:'incident',reference_no:data.reference_no,rider_reference:data.rider_reference,reporter_mode:mode,status:data.status});
 }else{const a=read(STORAGE.reports,[]);if(a.some(x=>x.reference_no===r.reference_no))throw new Error('Duplicate report reference.');a.unshift({...r,id:crypto.randomUUID?crypto.randomUUID():`report-${Date.now()}`,complainant_id:state.user.id,reporter_user_id:state.user.id,reporter_mode:mode});write(STORAGE.reports,a);}
 await loadData();renderReports();renderAdmin();notify(`Report ${r.reference_no} was saved successfully.`,'success');
 }catch(error){console.error('Report submission failed:',error);notify(`Report was not saved to the database: ${error.message||'database rejected the submission'}. The local saved copy remains available.`,'error');}finally{r._submitting=false;setBusy(false);}};
const oldVisibleReports=window.gfVisibleReportsForCurrentUser;if(typeof oldVisibleReports==='function')window.gfVisibleReportsForCurrentUser=function(){if(state?.role==='commuter'){const uid=String(state.user?.id||'');return (state.reports||[]).filter(r=>String(r.reporter_user_id||r.complainant_id||r.user_id||'')===uid);}return oldVisibleReports.apply(this,arguments);};
const oldRenderReports=window.renderReports;if(typeof oldRenderReports==='function')window.renderReports=function(){const result=oldRenderReports.apply(this,arguments);document.querySelectorAll('#reports-content .report-record-card').forEach(card=>{const id=card.dataset.reportId;const r=(state.reports||[]).find(x=>String(x.id)===String(id));if(r?.reporter_mode==='anonymous'&&state?.role==='admin'){const grid=card.querySelector('.report-meta-grid');if(grid){let field=grid.querySelector('.gf-anonymous-submitter');if(!field){field=document.createElement('div');field.className='gf-anonymous-submitter';field.innerHTML='<small>Submitted by</small><strong>Anonymous</strong>';grid.appendChild(field);}else field.querySelector('strong').textContent='Anonymous';}}});return result;};

const privacyVersion='2026-11-18-v1';
async function gfHasPrivacyConsent(userId){
 if(!userId)return false;
 if(!usingSupabase())return localStorage.getItem(`geofare.privacy.${userId}`)===privacyVersion;
 const {data,error}=await supabaseClient.from('privacy_consents').select('id').eq('user_id',userId).eq('policy_version',privacyVersion).maybeSingle();
 if(error)throw error;
 return !!data;
}
if(!$('#gf-privacy-modal')){const modal=document.createElement('div');modal.id='gf-privacy-modal';modal.className='gf-privacy-modal';modal.innerHTML='<section class="gf-privacy-dialog" role="dialog" aria-modal="true" aria-labelledby="gf-privacy-title"><span class="report-section-kicker">DATA PRIVACY NOTICE</span><h2 id="gf-privacy-title">Your privacy matters</h2><p>GeoFare processes personal information to provide fare computation, account services, rider verification, incident reporting, ratings, and public safety features.</p><ul><li><b>Information collected:</b> account details, contact information you provide, route and fare calculation records, ratings, incident reports, and SOS location or evidence when you submit an alert.</li><li><b>Purpose:</b> operate the service, verify riders, calculate fares, review reports, respond to safety alerts, prevent misuse, and maintain audit records.</li><li><b>Access:</b> information is available only to authorized personnel according to their role and applicable access controls. Public views should not expose private contact, license, or identity details.</li><li><b>Retention:</b> records may be retained for legitimate administrative, safety, audit, and legal purposes. Contact the system administrator for access, correction, or other privacy requests.</li><li><b>Your rights:</b> you may exercise applicable rights under the Data Privacy Act of 2012 (RA 10173), subject to lawful limitations.</li></ul><p>Do not submit sensitive personal information unless it is necessary for your report. Anonymous reports hide your name from report viewers, but remain privately linked to your account for security and report ownership.</p><label style="display:flex;gap:10px;align-items:flex-start;margin-top:14px;font-size:13px"><input type="checkbox" id="gf-privacy-ack" style="margin-top:3px"><span>I have read and understood this Data Privacy Notice.</span></label><div class="gf-privacy-actions"><button class="btn btn-secondary" id="gf-privacy-close" type="button">Review later</button><button class="btn btn-primary" id="gf-privacy-accept" type="button" disabled>I acknowledge</button></div></section>';document.body.appendChild(modal);
 $('#gf-privacy-ack').addEventListener('change',e=>$('#gf-privacy-accept').disabled=!e.target.checked);
 $('#gf-privacy-close').addEventListener('click',()=>modal.classList.remove('active'));
 $('#gf-privacy-accept').addEventListener('click',async()=>{
  const userId=state?.user?.id;if(!userId){notify('Please sign in again before saving your acknowledgement.','error');return;}
  const btn=$('#gf-privacy-accept');btn.disabled=true;btn.textContent='Saving…';
  try{
   if(usingSupabase()){
    const alreadyAccepted=await gfHasPrivacyConsent(userId);
    if(!alreadyAccepted){
     const {error}=await supabaseClient.from('privacy_consents').insert({user_id:userId,policy_version:privacyVersion,accepted_at:new Date().toISOString()});
     if(error&&error.code!=='23505')throw error;
    }
   }else{localStorage.setItem(`geofare.privacy.${userId}`,privacyVersion);}
   localStorage.setItem(`geofare.privacy.${userId}`,privacyVersion);
   modal.classList.remove('active');
   const profile=$('#gf-profile-privacy');if(profile){const status=profile.querySelector('.score-row strong');if(status)status.textContent='Acknowledged';}
   notify('Privacy notice acknowledgement saved.','success');
  }catch(e){console.error('GeoFare privacy acknowledgement failed:',e);notify(`Could not save acknowledgement: ${e.message||e.details||'database request failed'}`,'error');}
  finally{btn.textContent='I acknowledge';btn.disabled=!$('#gf-privacy-ack')?.checked;}
 });
}
function addPrivacyLink(){const nav=$('#role-nav');if(!nav||$('#gf-privacy-link'))return;const b=document.createElement('button');b.id='gf-privacy-link';b.type='button';b.className='nav-link';b.innerHTML='<span class="nav-icon">🔒</span><span class="nav-label">Data Privacy</span>';b.addEventListener('click',()=>$('#gf-privacy-modal')?.classList.add('active'));nav.appendChild(b);}
async function checkPrivacy(){if(!state?.user?.id)return;addPrivacyLink();try{const accepted=await gfHasPrivacyConsent(state.user.id);if(accepted){localStorage.setItem(`geofare.privacy.${state.user.id}`,privacyVersion);$('#gf-privacy-modal')?.classList.remove('active');}else $('#gf-privacy-modal')?.classList.add('active');}catch(e){console.error('GeoFare privacy consent lookup failed:',e);$('#gf-privacy-modal')?.classList.add('active');notify(`Could not verify privacy acknowledgement: ${e.message||e.details||'database request failed'}`,'error');}}
const oldRenderNav=window.renderNav;if(typeof oldRenderNav==='function')window.renderNav=function(){const r=oldRenderNav.apply(this,arguments);if(state?.role)document.documentElement.dataset.role=state.role;addPrivacyLink();return r;};
window.gfCheckPrivacy=checkPrivacy;const privacyTimer=setInterval(()=>{if(state?.user?.id){checkPrivacy();clearInterval(privacyTimer);}},700);

const oldRenderAdmin=window.renderAdmin;if(typeof oldRenderAdmin==='function')window.renderAdmin=function(){const r=oldRenderAdmin.apply(this,arguments);const grid=$('#admin-stats');if(grid){const cards=Array.from(grid.children);const rank=label=>({'Active SOS Alerts':0,'Pending Reports':1,'Pending Verification':2,'Verified Riders':3,'Active Fare Rows':4}[label]??10);cards.sort((a,b)=>rank(a.querySelector('.stat-label')?.textContent?.trim())-rank(b.querySelector('.stat-label')?.textContent?.trim()));cards.forEach((el,i)=>{grid.appendChild(el);el.classList.toggle('gf-kpi-priority',i<3);});}return r;};

setTimeout(()=>{if(state?.user?.id){document.documentElement.dataset.role=state.role||'';loadData().then(()=>{window.renderFareResolutions?.();if(state.currentPanel==='matrix')renderMatrix();}).catch(e=>console.warn('Initial resolution refresh failed:',e));}},1200);
})();
