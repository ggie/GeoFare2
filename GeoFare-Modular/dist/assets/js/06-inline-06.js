'use strict';

const GEOFARE_CONFIG = {
  SUPABASE_URL: window.GEOFARE_SUPABASE_URL || 'https://ydizkrfjxkzxfxtelncb.supabase.co',
  SUPABASE_ANON_KEY: window.GEOFARE_SUPABASE_ANON_KEY || 'sb_publishable_PHZeB_415FLZn3pIj0sv_A_c40Zeb07',
  ROUTING_URL: 'https://router.project-osrm.org/route/v1/driving',
  ROUTING_FALLBACK_URL: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org'
};

const HAS_SUPABASE = Boolean(GEOFARE_CONFIG.SUPABASE_URL && GEOFARE_CONFIG.SUPABASE_ANON_KEY);
const supabaseClient = HAS_SUPABASE ? window.supabase.createClient(GEOFARE_CONFIG.SUPABASE_URL, GEOFARE_CONFIG.SUPABASE_ANON_KEY) : null;

const MFRTA_ADMIN_EMAIL='mfrta@manolofortich.gov.ph';
const MFRTA_ADMIN_PASSWORD='';
function usingSupabase(){ return HAS_SUPABASE; }
function statusClass(status){ return 'status-'+String(status||'active').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/(^-+|-+$)/g,''); }
const STORAGE = {
  session: 'geofare.mock.session',
  profiles: 'geofare.mock.profiles',
  riders: 'geofare.mock.riders',
  verifications: 'geofare.mock.verifications',
  fares: 'geofare.mock.fares',
  calculations: 'geofare.mock.calculations',
  reports: 'geofare.mock.reports',
  ratings: 'geofare.mock.ratings',
  audit: 'geofare.mock.audit',
  users: 'geofare.mock.users',
  safety: 'geofare.mock.safety',
  responders: 'geofare.mock.responders',
  barangays: 'geofare.mock.barangays'
};

const SUPPLIED_DEVELOPMENT_FARES = [
  {km:1, regular:20, discount:16}, {km:2, regular:25, discount:20},
  {km:3, regular:30, discount:24}, {km:4, regular:40, discount:32},
  {km:5, regular:45, discount:36}, {km:6, regular:50, discount:40},
  {km:7, regular:60, discount:48}, {km:8, regular:65, discount:52},
  {km:9, regular:70, discount:56}, {km:10, regular:75, discount:60}
];

let safetyChannel = null;
let dataChannel = null;
let qrScanner = null;
let adminRefreshTimer = null;

const state = {
  user: null,
  role: null,
  profile: null,
  currentPanel: 'map',
  currentMode: 'pickup',
  pickupMarker: null,
  dropoffMarker: null,
  routeLine: null,
  lastCalculation: null,
  calculating: false,
  fareMatrix: [],
  reports: [],
  ratings: [],
  riders: [],
  users: [],
  audit: [],
  safetyAlerts: [],
  calculations: [],
  barangays: [],
  liveWatchId: null,
  liveMarker: null,
  liveLine: null,
  livePoints: [],
  liveDistanceKm: 0,
  liveStartedAt: null
};

const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const money = n => Number(n).toLocaleString('en-PH',{style:'currency',currency:'PHP',minimumFractionDigits:2});
const nowPH = () => new Date().toLocaleString('en-PH',{dateStyle:'medium',timeStyle:'short'});

function toast(msg,type='info'){
  const wrap=$('toast-wrap'); const t=document.createElement('div');
  t.className='toast '+type; t.textContent=msg; wrap.appendChild(t);
  setTimeout(()=>t.remove(),3200);
}
function setBusy(active,message='Working…'){ $('loading-overlay')?.classList.toggle('active',active); if($('loading-message')) $('loading-message').textContent=message; }
function authMessage(msg,type='error'){ const el=$('auth-alert'); el.textContent=msg; el.className='auth-alert show '+type; }
function clearAuthMessage(){ $('auth-alert').className='auth-alert'; $('auth-alert').textContent=''; }

function read(key,fallback=[]){ try{return JSON.parse(localStorage.getItem(key)||JSON.stringify(fallback));}catch{return fallback;} }
function write(key,value){ localStorage.setItem(key,JSON.stringify(value)); }

function mockSeed(){
  if(!localStorage.getItem(STORAGE.fares)) write(STORAGE.fares,SUPPLIED_DEVELOPMENT_FARES.map(x=>({...x,version:'DEV-SUPPLIED-2026',status:'development',effective_from:null})));
  if(!localStorage.getItem(STORAGE.profiles)) write(STORAGE.profiles,[]);
  if(!localStorage.getItem(STORAGE.riders)) write(STORAGE.riders,[]);
  if(!localStorage.getItem(STORAGE.verifications)) write(STORAGE.verifications,[]);
  if(!localStorage.getItem(STORAGE.calculations)) write(STORAGE.calculations,[]);
  if(!localStorage.getItem(STORAGE.reports)) write(STORAGE.reports,[]);
  if(!localStorage.getItem(STORAGE.ratings)) write(STORAGE.ratings,[]);
  if(!localStorage.getItem(STORAGE.audit)) write(STORAGE.audit,[]);
  if(!localStorage.getItem(STORAGE.users)) write(STORAGE.users,[]);
   if(!localStorage.getItem(STORAGE.safety)) write(STORAGE.safety,[]);
   if(!localStorage.getItem(STORAGE.barangays)) write(STORAGE.barangays,[]);
}
mockSeed();

function roleLabel(role){ return role==='admin'?'Administrator / MFRTA':role==='rider'?'Habal-Habal Rider':role==='responder'?'Authorized Responder':'Commuter'; }

function navForRole(role){
  if(role==='commuter') return [
    ['commuter-dashboard','⌂','Commuter Dashboard'],
    ['map','🗺️','Fare Calculator'],
    ['matrix','📋','Fare Matrix'],
    ['riders','✓','Verified Riders'],
    ['ratings','★','Ratings / Reviews'],
    ['safety','🆘','Safety & SOS'],
    ['report','⚠','Report Rider'],
    ['reports','🧾','My Reports'],
    ['logs','🕐','Fare History'],
    ['profile','◯','Profile'],
    ['about','ℹ','About']
  ];
  if(role==='rider') return [
    ['rider-dashboard','⌂','Rider Dashboard'],
    ['map','🗺️','Fare Calculator'],
    ['matrix','📋','Fare Matrix'],
    ['riders','✓','Rider Verification'],
    ['ratings','★','My Ratings'],
    ['safety','🆘','Safety Alerts'],
    ['reports','⚠','Reports / Concerns'],
    ['logs','🕐','Fare History'],
    ['profile','◯','Rider Profile'],
    ['about','ℹ','About']
  ];
  if(role==='responder') return [
    ['responder','⌁','Responder Dashboard'],
    ['safety','🆘','Safety Alerts'],
    ['reports','⚠','Incident Records'],
    ['route-records','🗺️','Route Calculation Records'],
    ['profile','◯','Profile'],
    ['about','ℹ','About']
  ];
  return [
    ['admin','▦','MFRTA Dashboard'],
    ['map','🗺️','Fare Calculator'],
    ['matrix','📋','Fare Matrix View'],
    ['fare-admin','⚙','Fare Matrix Management'],
    ['registered-riders','🛵','Registered Riders'],
    ['riders','✓','Rider Verification'],
    ['reports','🛡️','Reports & Safety Management'],
    ['route-records','🗺️','Route Calculation Records'],
    ['ratings','★','Ratings Monitoring'],
    ['users','◉','User Management'],
    ['audit','⌁','Activity / Audit Logs'],
    ['profile','◯','Profile'],
    ['about','ℹ','About']
  ];
}

function renderNav(){
  const nav=$('role-nav'); nav.innerHTML='';
  navForRole(state.role).forEach(([id,icon,label],idx)=>{
    if(idx===2 && state.role!=='admin'){ const d=document.createElement('div'); d.className='section-divider'; nav.appendChild(d); }
    const b=document.createElement('button'); b.className='nav-link '+(state.currentPanel===id?'active':'');
    b.id='nav-'+id; b.type='button'; b.title=label;
    const navIcon=id==='profile'?'<svg class="nav-profile-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M5.2 20c.55-3.25 2.85-5 6.8-5s6.25 1.75 6.8 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>':icon;
    b.innerHTML=`<span class="nav-icon">${navIcon}</span><span class="nav-label">${esc(label)}</span>`;
    if(id==='logs') b.innerHTML += '<span class="nav-badge" id="log-badge" style="display:none">0</span>';
    b.onclick=()=>showPanel(id); nav.appendChild(b);
  });
}

function showPanel(panel){
  const allowed=new Set(navForRole(state.role).map(x=>x[0])); if(state.role==='commuter') allowed.add('report'); if(!allowed.has(panel)) panel=state.role==='admin'?'admin':'map';
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  const target=$('panel-'+panel); if(target) target.classList.add('active');
  state.currentPanel=panel; renderNav();
  if(panel==='commuter-dashboard') renderCommuterDashboard();
  if(panel==='rider-dashboard') renderRiderDashboard();
  if(panel==='matrix') renderMatrix();
  if(panel==='logs') renderLogs();
  if(panel==='riders') renderRiders();
   if(panel==='registered-riders') renderRegisteredRiders();
  if(panel==='ratings') renderRatings();
  if(panel==='reports') renderReports();
  if(panel==='report') renderReportRiderDirectory();
  if(panel==='admin') renderAdmin();
  if(panel==='fare-admin') renderFareAdmin();
  if(panel==='users') renderUsers();
  if(panel==='audit') renderAudit();
  if(panel==='safety') renderSafety();
  if(panel==='responder') renderResponder();
  if(panel==='route-records') renderRouteRecords();
  if(panel==='profile') renderProfile();
  if(panel==='about') window.renderAbout?.();
  if(panel==='map') setTimeout(()=>map.invalidateSize(),150);
  if(window.innerWidth<=768) closeSidebar();
}

function toggleSidebar(){
  const open=$('sidebar').classList.toggle('active');
  $('overlay').classList.toggle('active',open);
  document.body.classList.toggle('sidebar-open',open);
  $('menu-toggle')?.setAttribute('aria-expanded',String(open));
}
function closeSidebar(){
  $('sidebar').classList.remove('active');
  $('overlay').classList.remove('active');
  document.body.classList.remove('sidebar-open');
  $('menu-toggle')?.setAttribute('aria-expanded','false');
}

function updateRoleHeader(){
  $('role-heading').textContent=roleLabel(state.role);
  $('mode-badge').textContent=usingSupabase()?'DATABASE CONNECTED':'DATABASE NOT CONFIGURED';
  $('nav-footer').innerHTML=`GeoFare · ${esc(roleLabel(state.role))}<br>Manolo Fortich, Bukidnon<br><span style="color:var(--accent);font-weight:600">Northern Bukidnon State College</span>`;
}

function stopDataRealtime(){if(dataChannel&&usingSupabase()){try{supabaseClient.removeChannel(dataChannel);}catch(_){}}dataChannel=null;}
function startDataRealtime(){
  if(!usingSupabase()||state.role!=='admin'||!state.user)return;
  stopDataRealtime();
  const refreshAdmin=async()=>{
    try{
      await loadData();
      renderAdmin();
      if(state.currentPanel==='users')renderUsers();
      if(state.currentPanel==='audit')renderAudit();
      if(state.currentPanel==='registered-riders')renderRegisteredRiders();
      if(state.currentPanel==='riders')renderRiders();
      if(state.currentPanel==='ratings')renderRatings();
      if(state.currentPanel==='reports')renderReports();
      if(state.currentPanel==='route-records')renderRouteRecords();
      if(state.currentPanel==='safety')renderSafety();
      if(state.currentPanel==='responder')renderResponder();
    }catch(e){console.warn('GeoFare admin realtime refresh:',e);}
  };
  dataChannel=supabaseClient
    .channel(`geofare-admin-data-${state.user.id}`)
    .on('postgres_changes',{event:'*',schema:'public',table:'profiles'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'rider_profiles'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'ratings'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'incidents'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'fare_calculations'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'audit_logs'},refreshAdmin)
    .on('postgres_changes',{event:'*',schema:'public',table:'safety_alerts'},refreshAdmin)
    .subscribe(status=>console.debug('GeoFare admin realtime:',status));
}

function stopSafetyRealtime(){
  if(safetyChannel&&usingSupabase()){
    try{supabaseClient.removeChannel(safetyChannel);}catch(_){}
  }
  safetyChannel=null;
}
function startSafetyRealtime(){
  if(!usingSupabase()||!state.user||state.role==='admin')return;
  stopSafetyRealtime();
  const config={event:'*',schema:'public',table:'safety_alerts'};
  if(state.role!=='admin')config.filter=`user_id=eq.${state.user.id}`;
  safetyChannel=supabaseClient
    .channel(`geofare-safety-${state.user.id}`)
    .on('postgres_changes',config,async()=>{
      try{
        await loadData();
        if(state.currentPanel==='safety')renderSafety();
        if(state.currentPanel==='responder')renderResponder();
        if(state.currentPanel==='admin')renderAdmin();
        if(state.currentPanel==='commuter-dashboard')renderCommuterDashboard();
        if(state.currentPanel==='rider-dashboard')renderRiderDashboard();
      }catch(e){console.warn('GeoFare safety realtime refresh:',e);}
    })
    .subscribe(status=>console.debug('GeoFare safety realtime:',status));
}
function setupAuthUI(){
  $('auth-switch').onclick=()=>{const isLogin=$('login-form').style.display!=='none';showAuthForm(isLogin?'signup':'login');clearAuthMessage();};
  $('signup-role').onchange=()=>{
    const rider=$('signup-role').value==='rider';
    $('rider-fields').style.display=rider?'block':'none';
    document.querySelectorAll('.commuter-only-signup').forEach(el=>el.style.display=rider?'none':'flex');
  };
  $('login-form').onsubmit=handleLogin;
  $('signup-form').onsubmit=handleSignup;
  $('forgot-password-btn').onclick=()=>{showAuthForm('reset');const value=$('login-identifier').value.trim();if(value.includes('@'))$('reset-email').value=value;clearAuthMessage();};
  $('password-reset-form').onsubmit=e=>e.preventDefault();
  $('send-reset-link').onclick=sendPasswordResetLink;
  $('password-reset-back').onclick=()=>{showAuthForm('login');clearAuthMessage();};
  $('logout-btn').onclick=logout;
  $('profile-btn').onclick=()=>showPanel('profile');
  const demoLine = HAS_SUPABASE
    ? 'Connected mode: Supabase email authentication is enabled.'
    : '<strong>Supabase is not configured.</strong> Configure the existing Supabase project before using GeoFare.';
  $('demo-note').innerHTML = demoLine;
}
function normalizePhoneNumber(value){
  let raw=String(value||'').trim().replace(/[\s().-]/g,'');
  if(!raw)return '';
  if(raw.startsWith('00'))raw='+'+raw.slice(2);
  if(raw.startsWith('+'))return raw;
  if(/^09\d{9}$/.test(raw))return '+63'+raw.slice(1);
  if(/^9\d{9}$/.test(raw))return '+63'+raw;
  if(/^639\d{9}$/.test(raw))return '+'+raw;
  return raw;
}
function validPhilippinePhone(value){return /^\+639\d{9}$/.test(normalizePhoneNumber(value));}
function normalizePlate(value){return String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
function phoneDisplay(value){const p=normalizePhoneNumber(value);return p||String(value||'').trim();}
const GEOFARE_PHONE_EMAIL_DOMAIN='geofare.local';
function identifierToEmail(value){
  const raw=String(value||'').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)?raw:'';
}
function identifierType(value){return 'email';}
function authIdentifierDisplay(value){return String(value||'').trim().toLowerCase();}
function getAuthContactNumber(identifier,fallback=''){
  if(validPhilippinePhone(identifier))return normalizePhoneNumber(identifier);
  if(validPhilippinePhone(fallback))return normalizePhoneNumber(fallback);
  return '';
}
function showAuthForm(name){
  const forms={login:$('login-form'),signup:$('signup-form'),reset:$('password-reset-form')};
  Object.entries(forms).forEach(([key,el])=>{if(el)el.style.display=key===name?'block':'none';});
  if($('auth-switch'))$('auth-switch').style.display=['login','signup'].includes(name)?'inline':'none';
  if(name==='login'){
    $('auth-title').textContent='Sign in to GeoFare';
    $('auth-switch-text').textContent='Need an account?';
    $('auth-switch').textContent='Sign up';
  }else if(name==='signup'){
    $('auth-title').textContent='Create your GeoFare account';
    $('auth-switch-text').textContent='Already have an account?';
    $('auth-switch').textContent='Sign in';
  }else if(name==='reset')$('auth-title').textContent='Reset your password';
  requestAnimationFrame(()=>{const screen=$('auth-screen');if(screen)screen.scrollTo({top:0,left:0,behavior:'smooth'});});
}
async function sendPasswordResetLink(){
  clearAuthMessage();
  const email=$('reset-email').value.trim().toLowerCase();
  if(!email||!/^[^\s@]+@[^\s@]+$/.test(email))return authMessage('Enter a valid email address.');
  setBusy(true,'Sending password reset email…');
  try{
    const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.href});
    if(error)throw error;
    authMessage('Password reset instructions were sent to '+email+'.','success');
  }catch(err){authMessage(err.message||'Unable to send the password reset email.');}
  finally{setBusy(false);}
}
async function handleLogin(e){
  e.preventDefault(); clearAuthMessage(); setBusy(true,'Signing in…');
  try{
    const email=$('login-identifier').value.trim().toLowerCase(), password=$('login-password').value;
    if(!identifierToEmail(email)||!password)throw new Error('Enter your registered email address and password.');
    if(!HAS_SUPABASE)throw new Error('Supabase is not configured. Configure GEOFARE_SUPABASE_URL and GEOFARE_SUPABASE_ANON_KEY before signing in.');
    const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});
    if(error)throw new Error('Invalid email address or password.');
    await establishSupabaseSession(data.session);
  }catch(err){authMessage(err.message||'Unable to sign in.');}
  finally{setBusy(false);}
}
async function ensureSupabaseProfile(user, fallback = {}){
  if(!HAS_SUPABASE || !user?.id) return null;
  const meta = user.user_metadata || {};
  const role = ['commuter','rider','admin','responder'].includes(fallback.role || meta.role) ? (fallback.role || meta.role) : 'commuter';
  const authEmail=String(user.email||fallback.email||'').trim().toLowerCase();
  const contact=normalizePhoneNumber(fallback.contact_number || meta.contact_number || (authEmail.endsWith('@'+GEOFARE_PHONE_EMAIL_DOMAIN)?authEmail.slice(0,-('@'+GEOFARE_PHONE_EMAIL_DOMAIN).length):''));
  const profile = {
    id: user.id,
    email: authEmail,
    full_name: fallback.full_name || meta.full_name || contact || authEmail || 'GeoFare User',
    role,
    contact_number: contact || fallback.contact_number || meta.contact_number || '',
    address: fallback.address ?? meta.address ?? '',
    status: fallback.status || 'active'
  };
  const {data,error}=await supabaseClient.from('profiles').upsert(profile,{onConflict:'id'}).select('*').single();
  if(error){console.warn('GeoFare profile sync:',error.message);return profile;}
  return data || profile;
}
async function findUnlinkedRiderMatch(plate,permit){
  if(!HAS_SUPABASE)return null;
  const normalizedPlate=normalizePlate(plate), normalizedPermit=String(permit||'').trim().toLowerCase();
  if(!normalizedPlate)return null;
  const result=await supabaseClient.from('rider_profiles').select('*').is('profile_id',null);
  if(result.error)throw result.error;
  const matches=(result.data||[]).filter(r=>normalizePlate(r.plate_number)===normalizedPlate && normalizedPermit && String(r.business_permit_reference||'').trim().toLowerCase()===normalizedPermit);
  return matches.length===1?matches[0]:matches.length>1?{ambiguous:true,count:matches.length}:null;
}
async function ensureSupabaseRiderProfile(user, signupData={}){
  if(!HAS_SUPABASE || !user?.id || signupData.role!=='rider') return null;
  const plate=String(signupData.plate_number||'').trim().toUpperCase();
  const permit=String(signupData.business_permit_reference||'').trim();
  let existing=await findUnlinkedRiderMatch(plate,permit);
  if(existing && existing.ambiguous)existing=null;
  if(existing){
    const linked=await supabaseClient.from('rider_profiles').update({profile_id:user.id,updated_at:new Date().toISOString()}).eq('id',existing.id).is('profile_id',null).select('*').single();
    if(linked.error)throw linked.error;
    await addAudit('Existing MFRTA rider record linked to new rider account',existing.id,{plate_number:plate,business_permit_reference:permit,automatic_link:true});
    return linked.data;
  }
  const rider={profile_id:user.id,public_id:signupData.public_id||('RDR-'+crypto.randomUUID().slice(0,8).toUpperCase()),business_permit_reference:permit,ally_group:signupData.ally_group||'',plate_number:plate,verification_status:'Pending',qr_token:signupData.qr_token||crypto.randomUUID(),average_rating:null};
  const {data,error}=await supabaseClient.from('rider_profiles').upsert(rider,{onConflict:'profile_id'}).select('*').single();
  if(error)throw new Error('Rider profile could not be created. Confirm the rider_profiles columns and RLS policy.');
  const verification={rider_id:data.id||data.profile_id||user.id,status:'Pending',submitted_at:new Date().toISOString(),note:null};
  const vr=await supabaseClient.from('rider_verifications').insert(verification);
  if(vr.error && !/relation .*rider_verifications|column .*rider_id/i.test(vr.error.message||''))console.warn('GeoFare rider verification sync:',vr.error.message);
  await addAudit('Rider registration submitted',data.id||data.profile_id,{});
  return data;
}
async function finishEmailSignup(session,user,payload){
  const profile=await ensureSupabaseProfile(user,payload);
  if(payload.role==='rider')await ensureSupabaseRiderProfile(user,payload);
  state.profile=profile;
  authMessage('Account created successfully. Opening your GeoFare dashboard…','success');
  await establishSupabaseSession(session);
}
async function handleSignup(e){
  e.preventDefault();clearAuthMessage();setBusy(true,'Creating account…');
  try{
    const name=$('signup-name').value.trim(), email=$('signup-identifier').value.trim().toLowerCase();
    const password=$('signup-password').value, confirm=$('signup-confirm').value, role=normalizeRole($('signup-role').value);
    const contact=normalizePhoneNumber($('signup-contact').value);
    const address=role==='rider'?'':$('signup-address').value.trim();
    const group=role==='rider'?(( $('signup-group-select')?.value==='__manual__' || !$('signup-group-select')?.value )?$('signup-group').value.trim():$('signup-group-select').value.trim()):'';
    const permit=role==='rider'?$('signup-permit').value.trim():'';
    const plate=role==='rider'?$('signup-plate').value.trim():'';
    if(!name||!identifierToEmail(email))throw new Error('Full name and a valid email address are required.');
    if(password!==confirm)throw new Error('Passwords do not match.');
    if(password.length<8)throw new Error('Password must be at least 8 characters.');
    if(role==='rider'&&!group)throw new Error('Rider accounts require an association/group.');
    if(role==='rider'&&!permit)throw new Error('Rider accounts require a registered business permit number.');
    if(role==='rider'&&!plate)throw new Error('Rider accounts require a plate number.');
    if(!usingSupabase())throw new Error('Supabase is not configured.');
    const payload={full_name:name,role,contact_number:contact,address,business_permit_reference:permit||null,ally_group:group||null,plate_number:plate||null,real_email:email};
    const redirectUrl=`${window.location.origin}${window.location.pathname}`;
    const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:payload,emailRedirectTo:redirectUrl}});
    if(error)throw new Error(/already registered|already exists/i.test(error.message||'')?'An account with this email already exists.':error.message);
    if(!data?.user)throw new Error('Supabase did not return the new account. Please try again.');
    if(data.session){
      await finishEmailSignup(data.session,data.user,payload);
    }else{
      showAuthForm('login');
      $('login-identifier').value=email;
      authMessage('Account created. Check your email for the Supabase confirmation link, then return to GeoFare and sign in.','success');
    }
  }catch(err){authMessage(err.message||'Unable to create account.');}
  finally{setBusy(false);}
}
async function establishSupabaseSession(session){
  if(!session?.user) throw new Error('No authenticated session returned.');
  state.user=session.user;
  const meta=session.user.user_metadata||{};
  let profile=null;
  const lookup=await supabaseClient.from('profiles').select('*').eq('id',session.user.id).maybeSingle();
  if(lookup.error) console.warn('Profile lookup:',lookup.error.message);
  profile=lookup.data||null;
  profile=await ensureSupabaseProfile(session.user,profile||{
    email:session.user.email || '',
    full_name:meta.full_name,
    role:meta.role,
    contact_number:meta.contact_number || getAuthContactNumber('',session.user.email || ''),
    address:meta.address,
    status:'active'
  });
  if(!profile) throw new Error('Your account is authenticated, but its GeoFare profile could not be synchronized. Please contact the administrator.');
  if(profile.role!=='admin' && String(session.user.email||'').toLowerCase()===MFRTA_ADMIN_EMAIL.toLowerCase()){
    const roleUpdate=await supabaseClient.from('profiles').update({role:'admin',updated_at:new Date().toISOString()}).eq('id',session.user.id);
    if(roleUpdate.error) throw new Error('MFRTA administrator account is authenticated, but its profile could not be assigned the admin role. Check Supabase RLS for profiles.');
    profile={...profile,role:'admin'};
  }
  state.profile=profile;
  state.role=normalizeRole(profile.role);
  if(state.role==='rider'){
    const permit=meta.business_permit_reference||'';
    const serviceArea=meta.service_area||'';
    const riderLookup=await supabaseClient.from('rider_profiles').select('*').eq('profile_id',session.user.id).maybeSingle();
    if(riderLookup.error) console.warn('Rider profile lookup:',riderLookup.error.message);
    if(!riderLookup.data && permit) await ensureSupabaseRiderProfile(session.user,{role:'rider',business_permit_reference:permit,service_area:serviceArea});
  }
  await enterApplication();
}
async function handleEmailConfirmationReturn(){
  const hash=window.location.hash||'';
  const search=window.location.search||'';
  const hasAuthCallback=/(access_token|refresh_token|type=signup|type=email|error_code|error_description)/.test(hash+' '+search);
  if(!hasAuthCallback)return false;
  try{
    const {data}=await supabaseClient.auth.getSession();
    if(data.session){
      await supabaseClient.auth.signOut();
      if(window.history&&window.history.replaceState)window.history.replaceState({},document.title,window.location.pathname+window.location.search.replace(/([?&])(code|token_hash|type|error|error_code|error_description)=[^&]*&?/g,'$1').replace(/[?&]$/,''));
      showAuthForm('login');
      authMessage('Email confirmed successfully. You can now sign in to GeoFare.','success');
      return true;
    }
  }catch(err){console.warn('Email confirmation callback:',err.message||err);}
  return false;
}
async function restoreSession(){
  if(!usingSupabase()){$('auth-screen').classList.remove('hidden');authMessage('GeoFare cannot start because the Supabase configuration is missing.');return;}
  if(await handleEmailConfirmationReturn()){return;}
  const {data,error}=await supabaseClient.auth.getSession();
  if(error){console.warn('Session restore:',error.message);$('auth-screen').classList.remove('hidden');return;}
  if(data.session){try{await establishSupabaseSession(data.session);return;}catch(e){console.warn('Session initialization:',e);}}
  $('auth-screen').classList.remove('hidden');
}
async function enterApplication(){
  $('auth-screen').classList.add('hidden'); $('app').style.display='flex'; updateRoleHeader(); renderNav();
  const reportName=state.profile?.full_name||state.user?.user_metadata?.full_name||state.user?.user_metadata?.username||state.user?.email?.split('@')[0]||'';
  if($('rpt-name')&&state.role==='commuter')$('rpt-name').value=reportName;
  await loadData(); startSafetyRealtime(); startDataRealtime(); startAdminRefresh(); showPanel(state.role==='admin'?'admin':state.role==='rider'?'rider-dashboard':'map');
}
async function logout(){
  setBusy(true,'Signing out…');
  try{
    stopSafetyRealtime();
    stopDataRealtime();
    clearInterval(adminRefreshTimer);
    if(usingSupabase()) await supabaseClient.auth.signOut();
    localStorage.removeItem(STORAGE.session);
  }
  finally{
    state.user=null;state.role=null;state.profile=null;state.currentPanel='map';
    $('app').style.display='none'; $('auth-screen').classList.remove('hidden');
    $('login-form').reset();
    setBusy(false); toast('Signed out.','info');
  }
}

async function loadData(){
  const localProfiles=read(STORAGE.profiles,[]), localRiders=read(STORAGE.riders,[]);
  if(usingSupabase()){
    const safe=async(promise,fallback=[])=>{try{const r=await promise;return r?.error?{data:fallback,error:r.error}:{data:r.data||fallback,error:null};}catch(error){return {data:fallback,error};}};
    const [fares,riders,ratings,reports,calculations,safety,profiles,audit]=await Promise.all([
      safe(state.role==='admin'?supabaseClient.from('fare_matrix_versions').select('*').order('effective_from',{ascending:false}):supabaseClient.from('fare_matrix_versions').select('*').eq('status','active').order('effective_from',{ascending:false})),
      safe(supabaseClient.from('rider_profiles').select('*')),
      safe(supabaseClient.from('ratings').select('*').limit(500)),
      safe(supabaseClient.from('incidents').select('*').order('created_at',{ascending:false})),
      safe(state.role==='admin'?supabaseClient.from('fare_calculations').select('*').order('calculated_at',{ascending:false}).limit(500):supabaseClient.from('fare_calculations').select('*').eq('user_id',state.user.id).limit(100)),
      safe(state.role==='admin'?supabaseClient.from('safety_alerts').select('*').order('created_at',{ascending:false}).limit(200):supabaseClient.from('safety_alerts').select('*').eq('user_id',state.user.id).order('created_at',{ascending:false}).limit(50)),
      safe(supabaseClient.from('profiles').select('id,full_name,email,role,status,contact_number,address,created_at,updated_at').limit(500)),
      state.role==='admin'?safe(supabaseClient.from('audit_logs').select('*').order('created_at',{ascending:false}).limit(300)):{data:[],error:null}
    ]);
    state.fareMatrix=fares.data||[];
    const dbRiders=riders.data||[];
    const profileMap=new Map((profiles.data||[]).map(p=>[String(p.id),p]));
    const byKey=new Map();
    dbRiders.forEach(r=>{
      const p=profileMap.get(String(r.profile_id));
      const keys=[r.plate_number,r.business_permit_reference,p?.full_name,r.full_name,r.name].map(v=>String(v||'').trim().toLowerCase()).filter(Boolean);
      keys.forEach(k=>{if(!byKey.has(k))byKey.set(k,r);});
    });
    const merged=[]; const used=new Set();
    dbRiders.forEach(r=>{
      const profile=profileMap.get(String(r.profile_id))||r.profile||{};
      merged.push({...r,profile});
      used.add(String(r.id));
    });
    (profiles.data||[]).filter(p=>String(p.role||'').toLowerCase()==='rider').forEach(p=>{
      const already=merged.some(r=>String(r.profile_id)===String(p.id));
      if(already)return;
      const rid='account-rider-'+String(p.id);
      merged.push({id:rid,profile_id:p.id,profile:p,full_name:p.full_name,public_name:p.full_name,ally_group:'',address:p.address||'',contact_no:p.contact_number||'',verification_status:String(p.status||'active').toLowerCase()==='suspended'?'Suspended':'Verified',record_status:'Active',source_record:false,account_only:true});
      used.add(rid);
    });
    const source=(window.MFRTA_SOURCE_RECORDS||MFRTA_SOURCE_RECORDS||[]);
    source.forEach((src,idx)=>{
      const keys=[src.plate_number,src.business_permit_no,src.name].map(v=>String(v||'').trim().toLowerCase()).filter(Boolean);
      const match=keys.map(k=>byKey.get(k)).find(Boolean);
      if(match){
        const i=merged.findIndex(x=>String(x.id)===String(match.id));
        if(i>=0){
          merged[i]={...merged[i],source_no:src.no,source_name:src.name,source_association:src.association,
            address:merged[i].address||src.address,license_no:merged[i].license_no||src.license_no,license_expiry:merged[i].license_expiry||src.license_expiry,
            or_cr_name:merged[i].or_cr_name||src.or_cr_name,plate_number:merged[i].plate_number||src.plate_number,make:merged[i].make||src.make,
            contact_no:merged[i].contact_no||src.contact_no,remarks:merged[i].remarks||src.remarks,business_permit_reference:merged[i].business_permit_reference||src.business_permit_no,
            ally_group:merged[i].ally_group||src.association,verification_status:merged[i].verification_status||'Verified',record_status:merged[i].record_status||'Active'};
        }
      }else{
        const token=deterministicMfrtaToken(src,idx);
        const id='mfrta-'+token.replace(/[^a-z0-9-]/gi,'');
        merged.push({id,source_record:true,source_no:src.no,source_index:idx,name:src.name,full_name:src.name,address:src.address,license_no:src.license_no,
          license_expiry:src.license_expiry,or_cr_name:src.or_cr_name,plate_number:src.plate_number,make:src.make,contact_no:src.contact_no,remarks:src.remarks,
          business_permit_reference:src.business_permit_no,ally_group:src.association,verification_status:'Verified',record_status:'Active',public_id:`GF-MFRTA-${String(idx+1).padStart(4,'0')}`,qr_token:token,profile:null});
      }
    });
    const overrides=read('geofare.rider.overrides',{});
    state.riders=merged.map(r=>({...r,...(overrides[String(r.id)]||{})}));
    state.ratings=(ratings.data||[]).sort((a,b)=>new Date(b.created_at||b.updated_at||b.timestamp||0)-new Date(a.created_at||a.updated_at||a.timestamp||0));
    state.reports=(reports.data||[]).sort((a,b)=>new Date(b.created_at||b.updated_at||b.filed||0)-new Date(a.created_at||a.updated_at||a.filed||0));
    state.calculations=(calculations.data||[]).sort((a,b)=>new Date(b.created_at||b.timestamp||b.time||0)-new Date(a.created_at||a.timestamp||a.time||0));
    state.safetyAlerts=(safety.data||[]).sort((a,b)=>new Date(b.created_at||b.updated_at||b.timestamp||0)-new Date(a.created_at||a.updated_at||a.timestamp||0));
    state.users=(profiles.data||[]).sort((a,b)=>new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0));
    { const dbAudit=audit.data||[]; const localAudit=read(STORAGE.audit,[]); const seen=new Set(dbAudit.map(x=>`${x.action}|${x.target}|${x.created_at||x.timestamp||''}`)); state.audit=[...dbAudit,...localAudit.filter(x=>!seen.has(`${x.action}|${x.target}|${x.created_at||x.timestamp||''}`))].sort((a,b)=>new Date(b.created_at||b.timestamp||0)-new Date(a.created_at||a.timestamp||0)); }
    state.barangays=[];
  }else{
    const profiles=read(STORAGE.profiles,[]); state.fareMatrix=read(STORAGE.fares,[]); state.riders=read(STORAGE.riders,[]).map(r=>({...r,profile:profiles.find(p=>p.id===r.profile_id)||{}})); state.ratings=read(STORAGE.ratings,[]); state.reports=read(STORAGE.reports,[]); state.calculations=read(STORAGE.calculations,[]).filter(x=>state.role==='admin'||x.user_id===state.user.id); state.safetyAlerts=read(STORAGE.safety,[]); state.users=read(STORAGE.users,[]); state.audit=read(STORAGE.audit,[]); state.barangays=[];
  }
  if(typeof renderReportRiderDirectory==='function') renderReportRiderDirectory();
}

function fareRuleArchived(f){
  const until=f?.effective_until;
  return !!until && Number.isFinite(new Date(until).getTime()) && new Date(until).getTime()<=Date.now();
}
function activeFareRows(){
  const now=Date.now();
  let rows=(state.fareMatrix||[]).filter(f=>{
    const status=String(f.status??'active').toLowerCase();
    const from=f.effective_from?new Date(f.effective_from).getTime():null;
    const until=f.effective_until?new Date(f.effective_until).getTime():null;
    if(!(status==='active'||status==='development'||!f.status))return false;
    if(Number.isFinite(from) && from>now)return false;
    if(Number.isFinite(until) && until<=now)return false;
    return true;
  });
  rows.sort((a,b)=>Number(a.minimum_distance??a.km??1)-Number(b.minimum_distance??b.km??1));
  if(!rows.length){
    rows=SUPPLIED_DEVELOPMENT_FARES.map(x=>({...x,status:'development',version:'DEV-SUPPLIED-2026'}));
  }
  return rows;
}
function getFare(km){
  const rows=activeFareRows();
  const distance=Number(km);
  if(!Number.isFinite(distance)||distance<0) throw new Error('Invalid road distance.');
  if(!rows.length) throw new Error('No active fare matrix is available.');
  const chargeableKm=Math.max(1,Math.floor(distance+0.5+1e-9));
  const range=rows.find(f=>{
    const min=Number(f.minimum_distance??f.km??1);
    const max=Number(f.maximum_distance??f.km??min);
    return chargeableKm>=min && chargeableKm<=max;
  });
  if(range){
    const regular=Number(range.regular_fare??range.regular);
    const discounted=Number(range.discounted_fare??range.discount);
    if(!Number.isFinite(regular)||!Number.isFinite(discounted)) throw new Error('The active fare rule contains an invalid fare value.');
    return {regular,discount:discounted,version:range.id||range.version_code||'ACTIVE',extended:false};
  }
  const ordered=[...rows].sort((a,b)=>Number(a.maximum_distance??a.km??a.minimum_distance??0)-Number(b.maximum_distance??b.km??b.minimum_distance??0));
  const last=ordered[ordered.length-1];
  const lastMax=Number(last.maximum_distance??last.km??last.minimum_distance??0);
  const lastRegular=Number(last.regular_fare??last.regular);
  const lastDiscount=Number(last.discounted_fare??last.discount);
  if(!Number.isFinite(lastMax)||!Number.isFinite(lastRegular)||!Number.isFinite(lastDiscount)) throw new Error('The active fare matrix contains invalid values.');
  let regularStep=0,discountStep=0;
  if(ordered.length>=2){
    const previous=ordered[ordered.length-2];
    const previousMax=Number(previous.maximum_distance??previous.km??previous.minimum_distance??0);
    const previousRegular=Number(previous.regular_fare??previous.regular);
    const previousDiscount=Number(previous.discounted_fare??previous.discount);
    const kmStep=lastMax-previousMax;
    if(kmStep>0 && Number.isFinite(previousRegular) && Number.isFinite(previousDiscount)){
      regularStep=(lastRegular-previousRegular)/kmStep;
      discountStep=(lastDiscount-previousDiscount)/kmStep;
    }
  }
  if(!Number.isFinite(regularStep)||regularStep<=0) regularStep=lastRegular/Math.max(lastMax,1);
  if(!Number.isFinite(discountStep)||discountStep<=0) discountStep=lastDiscount/Math.max(lastMax,1);
  const extraKm=Math.max(0,chargeableKm-lastMax);
  const regular=Math.round((lastRegular+(extraKm*regularStep))*100)/100;
  const discounted=Math.round((lastDiscount+(extraKm*discountStep))*100)/100;
  return {regular,discount:discounted,version:last.id||last.version_code||'ACTIVE',extended:true,baseDistance:lastMax};
}
function renderMatrix(){
  const tb=$('matrix-tbody'); if(!tb)return; const rows=activeFareRows();
  tb.innerHTML=rows.length?rows.map(f=>`<tr><td>${esc(f.km||f.minimum_distance)} km</td><td><span class="fare-pill reg">${money(f.regular||f.regular_fare)}</span></td><td><span class="fare-pill disc">${money(f.discount||f.discounted_fare)}</span></td></tr>`).join(''):`<tr><td colspan="3">No fare matrix is currently configured.</td></tr>`;
}
function createIcon(color,emoji){
  return L.divIcon({html:`<div style="background:${color};width:36px;height:36px;border-radius:50% 50% 50% 4px;border:3px solid #fff;box-shadow:0 3px 12px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font-size:16px;transform:rotate(-45deg)"><span style="transform:rotate(45deg)">${emoji}</span></div>`,iconSize:[36,36],iconAnchor:[18,34],popupAnchor:[0,-36]});
}
const iconPickup=createIcon('#2a7a4a','🟢'),iconDropoff=createIcon('#e05c2a','📍');

const map=L.map('map',{center:[8.3648,124.8600],zoom:13,zoomControl:true});
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap contributors',maxZoom:19}).addTo(map);
L.circle([8.3648,124.8600],{color:'#e05c2a',fillColor:'#e05c2a',fillOpacity:.04,weight:1.5,dashArray:'6,4'}).addTo(map).bindPopup('<b>Manolo Fortich, Bukidnon</b><br>Select pickup and drop-off points.');
window.addEventListener('resize',()=>map.invalidateSize());

async function reverseGeocode(lat,lng){
  try{
    const res=await fetch(`${GEOFARE_CONFIG.NOMINATIM_URL}/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`,{headers:{'Accept-Language':'en'}});
    if(!res.ok) throw new Error();
    const d=await res.json(),a=d.address||{};
    return [a.road,a.suburb||a.village||a.town||a.municipality,a.province||a.state].filter(Boolean).slice(0,3).join(', ')||`${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }catch{return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;}
}
function setMode(m){
  state.currentMode=m;
  document.querySelectorAll('.map-mode-btn').forEach(b=>b.classList.remove('active-mode'));
  $('mode-'+m)?.classList.add('active-mode');
  document.querySelectorAll('.pin-row').forEach(r=>r.classList.remove('active-pin'));
  if(m==='pickup'||m==='dropoff')$(''+m+'-row')?.classList.add('active-pin');
  updateInstruction();
}
function updateInstruction(){
  const el=$('map-instruction'); if(!el)return;
  if(state.currentMode==='live'){
    el.innerHTML='Live monitoring uses your device location automatically. <strong>No pickup or drop-off points are required.</strong>';
    el.style.display='block';
    return;
  }
  if(!state.pickupMarker&&!state.dropoffMarker)el.innerHTML='Tap anywhere on the map to set your <strong>pickup</strong> point';
  else if(state.pickupMarker&&!state.dropoffMarker)el.innerHTML='Now tap to set the <strong>drop-off</strong> point';
  else if(!state.pickupMarker&&state.dropoffMarker)el.innerHTML='Now tap to set the <strong>pickup</strong> point';
  else el.style.display='none';
  if(state.pickupMarker&&state.dropoffMarker)el.style.display='none'; else el.style.display='block';
}
map.on('click',async e=>{
  if(state.currentMode==='live'){
    toast('Live Monitor is active. Your device location is tracked automatically.','info');
    return;
  }
  const {lat,lng}=e.latlng; setBusy(true,'Looking up location…');
  try{
    const addr=await reverseGeocode(lat,lng);
    if(state.currentMode==='pickup'){
      if(state.pickupMarker)map.removeLayer(state.pickupMarker);
      state.pickupMarker=L.marker([lat,lng],{icon:iconPickup}).addTo(map).bindPopup(`<b>Pickup</b><br>${esc(addr)}`);
      $('pickup-addr').textContent=addr;
      if(!state.dropoffMarker)setMode('dropoff');
    }else{
      if(state.dropoffMarker)map.removeLayer(state.dropoffMarker);
      state.dropoffMarker=L.marker([lat,lng],{icon:iconDropoff}).addTo(map).bindPopup(`<b>Drop-off</b><br>${esc(addr)}`);
      $('dropoff-addr').textContent=addr;
    }
    updateInstruction();
    if(state.pickupMarker&&state.dropoffMarker)await calculateFare();
  }catch(err){toast(err.message||'Unable to set location.','error');}finally{setBusy(false);}
});
function clearPin(type){
  if(type==='pickup'&&state.pickupMarker){map.removeLayer(state.pickupMarker);state.pickupMarker=null;$('pickup-addr').textContent='Tap map to set';}
  if(type==='dropoff'&&state.dropoffMarker){map.removeLayer(state.dropoffMarker);state.dropoffMarker=null;$('dropoff-addr').textContent='Tap map to set';}
  if(state.routeLine){map.removeLayer(state.routeLine);state.routeLine=null;}
  $('fare-result').style.display='none';$('fare-actions').style.display='none';$('calculate-btn')?.style.setProperty('display','block');$('save-btn')?.style.setProperty('display','none');$('mobile-fare-float').classList.remove('visible');state.lastCalculation=null;updateInstruction();
}
function clearAll(){if(state.liveWatchId!==null)stopLiveTrip();if(state.liveMarker){map.removeLayer(state.liveMarker);state.liveMarker=null;}if(state.liveLine){map.removeLayer(state.liveLine);state.liveLine=null;}state.livePoints=[];state.liveDistanceKm=0;clearPin('pickup');clearPin('dropoff');setMode('pickup');}
async function calculateFare(manual=false){
  if(!state.pickupMarker||!state.dropoffMarker){
    toast('Set both pickup and drop-off points first.','error');
    return;
  }
  if(state.calculating)return;
  const p=state.pickupMarker.getLatLng(),d=state.dropoffMarker.getLatLng();
  if(Math.abs(p.lat-d.lat)<1e-7 && Math.abs(p.lng-d.lng)<1e-7){
    toast('Pickup and drop-off cannot be the same location.','error');
    return;
  }
  state.calculating=true; setBusy(true,'Calculating road-network route…'); showLoading(true);
  try{
    const endpoints=[GEOFARE_CONFIG.ROUTING_URL,GEOFARE_CONFIG.ROUTING_FALLBACK_URL].filter(Boolean);
    let data=null,lastError=null,usedFallback=false;
    for(const endpoint of endpoints){
      try{
        const controller=new AbortController();
        const timer=setTimeout(()=>controller.abort(),12000);
        const url=`${endpoint}/${p.lng},${p.lat};${d.lng},${d.lat}?overview=full&geometries=geojson&steps=false`;
        const res=await fetch(url,{signal:controller.signal,headers:{'Accept':'application/json'}});
        clearTimeout(timer);
        if(!res.ok)throw new Error(`Routing service returned HTTP ${res.status}.`);
        const candidate=await res.json();
        if(candidate.code!=='Ok'||!candidate.routes?.length)throw new Error(candidate.message||'No route found.');
        data=candidate;break;
      }catch(e){lastError=e;}
    }

    let km,coords=null,routeMethod='OSRM road-network';
    if(data?.routes?.length){
      const route=data.routes[0];
      km=Number(route.distance)/1000;
      if(Array.isArray(route.geometry?.coordinates))coords=route.geometry.coordinates.map(c=>[c[1],c[0]]);
      usedFallback=data.__fallback===true;
    }else{
      throw new Error('Road-network routing is temporarily unavailable. Please retry before saving a fare.');
    }

    const fare=getFare(km);
    if(state.routeLine)map.removeLayer(state.routeLine);
    if(coords?.length){
      state.routeLine=L.polyline(coords,{color:'#e05c2a',weight:4,opacity:.85}).addTo(map);
      map.fitBounds(state.routeLine.getBounds(),{padding:[40,40]});
    }else{
      state.routeLine=L.polyline([[p.lat,p.lng],[d.lat,d.lng]],{color:'#e05c2a',weight:3,opacity:.65,dashArray:'8,8'}).addTo(map);
      map.fitBounds(state.routeLine.getBounds(),{padding:[40,40]});
    }
    const distLabel=km.toFixed(2)+' km'+(usedFallback?' (estimated)':' (road-network)');
    $('res-distance').textContent=distLabel;
    $('res-regular').textContent=money(fare.regular);
    $('res-discount').textContent=money(fare.discount);
    $('fare-result').style.display='block';
    $('fare-actions').style.display='flex';
    $('calculate-btn').style.display='block';
    $('save-btn').style.display='flex';
    $('mff-dist').textContent=distLabel;$('mff-reg').textContent=money(fare.regular);$('mff-disc').textContent=money(fare.discount);$('mobile-fare-float').classList.add('visible');
    state.lastCalculation={user_id:state.user.id,pickup:$('pickup-addr').textContent,dropoff:$('dropoff-addr').textContent,pickup_lat:p.lat,pickup_lng:p.lng,dropoff_lat:d.lat,dropoff_lng:d.lng,distance_km:Number(km.toFixed(3)),regular_fare:fare.regular,discounted_fare:fare.discount,fare_matrix_version:fare.version,route_method:routeMethod,routing_fallback:usedFallback,timestamp:new Date().toISOString(),created_at:new Date().toISOString()};
    if(!usedFallback)toast(fare.extended?`Fare calculated from ${km.toFixed(2)} km road distance using the matrix rate beyond ${fare.baseDistance} km.`:'Fare calculated from actual road-network distance.','success');
  }catch(err){
    console.error('GeoFare fare calculation:',err);
    $('fare-result').style.display='none';$('fare-actions').style.display='none';
    toast(err.message||'Unable to calculate fare.','error');
  }finally{state.calculating=false;setBusy(false);showLoading(false);}
}
function saveLog(){
  if(!state.lastCalculation)return;
  if(usingSupabase()) saveCalculationSupabase(); else {const a=read(STORAGE.calculations,[]);a.unshift({...state.lastCalculation,id:'calc-'+Date.now()});write(STORAGE.calculations,a);state.calculations=state.role==='admin'?a:a.filter(x=>x.user_id===state.user.id);renderLogs();renderRouteRecords();toast('Calculation saved to history.','success');$('save-btn').style.display='none';}
}
async function saveCalculationSupabase(){
  if(!state.lastCalculation||!state.user?.id) return;
  if(state.lastCalculation._saving) return;
  state.lastCalculation._saving=true;
  setBusy(true,'Saving fare record…');
  const base=state.lastCalculation;
  const payload={
    user_id:state.user.id,
    pickup:String(base.pickup||'Pickup'),
    dropoff:String(base.dropoff||'Drop-off'),
    pickup_lat:Number(base.pickup_lat), pickup_lng:Number(base.pickup_lng),
    dropoff_lat:Number(base.dropoff_lat), dropoff_lng:Number(base.dropoff_lng),
    distance_km:Number(base.distance_km),
    regular_fare:Number(base.regular_fare), discounted_fare:Number(base.discounted_fare),
    fare_matrix_version:base.fare_matrix_version||null,
    routing_provider:base.route_method||'OSRM',
    calculated_at:base.created_at||new Date().toISOString(),
    timestamp:new Date().toISOString()
  };
  try{
    for(const [key,value] of Object.entries(payload)){
      if(['fare_matrix_version'].includes(key)) continue;
      if(typeof value==='number'&&!Number.isFinite(value)) throw new Error(`Invalid ${key.replace(/_/g,' ')}.`);
      if(value===''||value==null) throw new Error(`Missing ${key.replace(/_/g,' ')}.`);
    }
    const {data,error}=await supabaseClient.from('fare_calculations').insert(payload).select('*').single();
    if(error) throw error;
    await addAudit('Fare calculation recorded',data.id,{target_type:'fare_calculation',distance_km:data.distance_km,regular_fare:data.regular_fare});
    await loadData();
    renderLogs(); renderRouteRecords(); renderAdmin();
    $('save-btn').style.display='none';
    toast('Fare calculation saved to the shared database.','success');
  }catch(e){
    console.error('Fare calculation save failed:',e);
    toast(`Fare calculation was not saved to Supabase: ${e.message||'database rejected the record'}. You may correct the issue and retry.`, 'error');
  }finally{
    state.lastCalculation._saving=false;
    setBusy(false);
  }
}
function renderLogs(){
  const el=$('logs-list'), logs=state.calculations||[];
  $('logs-count').textContent=`${logs.length} record${logs.length===1?'':'s'}`;
  const badge=$('log-badge'); if(badge){badge.style.display=logs.length?'inline':'none';badge.textContent=logs.length;}
  if(!logs.length){el.innerHTML='<div class="log-empty"><div class="log-empty-icon">🛵</div>No fare calculations yet.<br>Use the map to calculate a fare.</div>';return;}
  el.innerHTML=logs.map((l,i)=>`<div class="log-card"><div class="log-num">${logs.length-i}</div><div class="log-body"><div class="log-route">📍 ${esc(l.pickup||l.pickup_address||'Pickup')}<br>→ ${esc(l.dropoff||l.dropoff_address||'Drop-off')}</div><div class="log-meta"><span class="log-chip dist">📏 ${Number(l.distance_km||l.km||0).toFixed(2)} km</span><span class="log-chip fare">${money(l.regular_fare||l.regular||0)}</span><span class="log-chip disc">Discount ${money(l.discounted_fare||l.discount||0)}</span><span class="log-chip time">🕐 ${esc(new Date(l.created_at||l.timestamp||l.time||Date.now()).toLocaleString('en-PH'))}</span></div></div></div>`).join('');
}
async function clearLogs(){
  if(!state.calculations.length || !confirm('Clear your fare calculation history?')) return;
  try{
    if(usingSupabase()){
      const {error}=await supabaseClient.from('fare_calculations').delete().eq('user_id',state.user.id);
      if(error) throw error;
    }else{
      const all=read(STORAGE.calculations,[]).filter(x=>x.user_id!==state.user.id); write(STORAGE.calculations,all);
    }
    await loadData(); renderLogs(); toast('Fare history cleared.','info');
  }catch(e){toast('Fare history could not be cleared.','error');}
}

function ratingStars(value){
  const n=Math.max(0,Math.min(5,Math.round(Number(value)||0)));
  return '<span class="gf-rating-stars" aria-label="'+n+' out of 5 stars">'+Array.from({length:5},(_,i)=>'<span class="gf-rating-star '+(i<n?'is-filled':'')+'">★</span>').join('')+'</span>';
}
function riderPublicCard(r){
  const rs=state.ratings.filter(x=>String(x.rider_id)===String(r.id));
  const avg=rs.length?(rs.reduce((a,x)=>a+(Number(x.professionalism||0)+Number(x.safety||0)+Number(x.punctuality||0)+Number(x.service_quality||0))/4,0)/rs.length).toFixed(1):null;
  return `<div class="data-card"><div style="display:flex;justify-content:space-between;gap:10px"><div><div class="card-title">${esc(mergedRiderName(r))}</div><div class="muted">${esc(r.public_id||'Verified MFRTA rider')}</div></div><span class="status-badge status-verified">Verified</span></div><div class="score-row"><span>Association</span><strong>${esc(r.ally_group||'—')}</strong></div><div class="score-row"><span>Plate / Make</span><strong>${esc((r.plate_number||'—')+' · '+(r.make||'—'))}</strong></div><div class="score-row"><span>Business permit</span><strong>${esc(r.business_permit_reference||'—')}</strong></div><div class="score-row"><span>Average rating</span><strong>${avg?ratingStars(avg)+' <span class=\"gf-rating-number\">'+esc(avg)+'/5</span>':'No ratings yet'}</strong></div><button class="btn btn-primary btn-sm public-rider-open" data-id="${esc(r.id)}" type="button" style="margin-top:12px">View Verified Profile</button></div>`;
}
function renderRiders(){
  const q=($('rider-search')?.value||'').trim().toLowerCase();
  const plate=($('rider-search-plate')?.value||'').trim().toLowerCase();
  const permit=($('rider-search-permit')?.value||'').trim().toLowerCase();
  const group=($('rider-search-group')?.value||'').trim().toLowerCase();
  const make=($('rider-search-make')?.value||'').trim().toLowerCase();
  const qr=($('rider-search-qr')?.value||'').trim().toLowerCase();
  const verified=state.riders.filter(r=>isRiderVisible(r)&&(r.verification_status||r.status)==='Verified');
  const rows=verified.filter(r=>{
    const hay=[r.public_id,r.profile?.full_name,r.full_name,r.ally_group,r.plate_number,r.business_permit_reference,r.make].join(' ').toLowerCase();
    return (!q||hay.includes(q)) &&
      (!plate||String(r.plate_number||'').toLowerCase().includes(plate)) &&
      (!permit||String(r.business_permit_reference||'').toLowerCase().includes(permit)) &&
      (!group||String(r.ally_group||'').toLowerCase().includes(group)) &&
      (!make||String(r.make||'').toLowerCase().includes(make)) && (!qr||String(r.qr_token||'').toLowerCase().includes(qr));
  });
  $('rider-results').innerHTML=rows.length?rows.map(riderPublicCard).join(''):'<div class="log-empty" style="grid-column:1/-1"><div class="log-empty-icon">✓</div>No verified riders found.</div>';
  const sel=$('rating-rider'); if(sel)sel.innerHTML='<option value="">Select rider</option>'+verified.map(r=>`<option value="${esc(r.id)}">${esc(mergedRiderName(r))}</option>`).join('');
  document.querySelectorAll('.public-rider-open').forEach(b=>b.onclick=()=>openPublicRiderProfile(b.dataset.id));
}

function renderRatings(){
  const form=document.getElementById('rating-form'); if(form)form.style.display=state.role==='commuter'?'block':'none';
  const mine=state.role==='rider'?state.ratings.filter(r=>String(r.rider_id)===String(getCurrentRider()?.id)||String(r.rider_id)===String(state.profile?.rider_id)||String(r.rider_id)===String(state.user?.id)):state.ratings;
  if(!mine.length)$('ratings-content').innerHTML='<div class="log-empty"><div class="log-empty-icon">★</div>No ratings yet.<br>Ratings will appear after commuters submit feedback.</div>';
  else $('ratings-content').innerHTML=`<div class="card-grid">${mine.map(r=>`<div class="data-card rating-record-card"><div class="card-title">${esc(r.rider_name||r.rider_id||'Rider')}</div><div class="score-row"><span>Professionalism</span><strong>${ratingStars(r.professionalism)} <span class="gf-rating-number">${Number(r.professionalism||0)}/5</span></strong></div><div class="score-row"><span>Safety</span><strong>${ratingStars(r.safety)} <span class="gf-rating-number">${Number(r.safety||0)}/5</span></strong></div><div class="score-row"><span>Punctuality</span><strong>${ratingStars(r.punctuality)} <span class="gf-rating-number">${Number(r.punctuality||0)}/5</span></strong></div><div class="score-row"><span>Service Quality</span><strong>${ratingStars(r.service_quality)} <span class="gf-rating-number">${Number(r.service_quality||0)}/5</span></strong></div><p class="muted" style="margin-top:10px">${esc(r.comment||'No comment')}</p></div>`).join('')}</div>`;
  setTimeout(()=>{if(typeof gfStars==='function')gfStars();if(typeof gfEnsureRatingStarsFinal==='function')gfEnsureRatingStarsFinal();},0);
}
$('rating-form').onsubmit=async e=>{
  e.preventDefault();
  if(state.role!=='commuter')return toast('Only commuter accounts can submit rider feedback.','error');
  const riderId=$('rating-rider')?.value;
  const vals={professionalism:Number($('rate-prof')?.value),safety:Number($('rate-safe')?.value),punctuality:Number($('rate-punct')?.value),service_quality:Number($('rate-service')?.value),comment:($('rate-comment')?.value||'').trim()};
  const scores=[vals.professionalism,vals.safety,vals.punctuality,vals.service_quality];
  if(!riderId||scores.some(v=>!Number.isInteger(v)||v<1||v>5))return toast('Please provide valid 1–5 ratings for every criterion.','error');
  const rider=findRider(riderId);
  if(!rider||!isRiderVisible(rider)||(rider.verification_status||'')!=='Verified')return toast('The selected rider is no longer available for rating.','error');
  setBusy(true,'Submitting rating…');
  try{
    const existing=state.ratings.find(x=>String(x.rider_id)===String(rider.id)&&String(x.commuter_id)===String(state.user.id));
    if(usingSupabase()){
      if(existing)throw new Error('You already rated this rider. The current Supabase RLS policy does not allow commuters to update an existing rating.');
      const payload={...vals,rider_id:rider.id,commuter_id:state.user.id,created_at:new Date().toISOString()};
      const {data,error}=await supabaseClient.from('ratings').insert(payload).select('*').single();
      if(error)throw error;
      await loadData();
      await addAudit('Rider rating submitted',data.id,{rider_id:rider.id});
    }else{
      if(existing)throw new Error('You already rated this rider.');
      const a=read(STORAGE.ratings,[]); a.unshift({...vals,rider_id:rider.id,commuter_id:state.user.id,created_at:new Date().toISOString(),id:globalThis.crypto?.randomUUID?.()||`rating-${Date.now()}`}); write(STORAGE.ratings,a); state.ratings=a;
    }
    $('rating-form').reset(); refreshRiderViews(); renderRatings(); renderAdmin(); toast('Rating submitted successfully.','success');
  }catch(error){console.error('Rating submission failed:',error);toast(error.message||'The rating could not be completed.','error');}
  finally{setBusy(false);}
};
function reportTypeLabel(v){return ({overcharging:'Fare concern / overcharging','refuse-discount':'Discount concern','rude-conduct':'Rider conduct','unsafe-driving':'Unsafe behavior','other':'Other transportation concern'})[v]||v;}
$('refresh-reports').onclick=()=>loadData().then(renderReports);
$('report-filter').onchange=renderReports;
function parseReportDetails(text){
  const raw=String(text||'');
  const lines=raw.split(/\n/); const data={}; let body=[];
  for(const line of lines){
    const m=line.match(/^(Rider Public ID|Plate Number|Fare Demanded|Complainant Name):\s*(.*)$/i);
    if(m)data[m[1].toLowerCase().replace(/\s+/g,'_')]=m[2]; else body.push(line);
  }
  while(body.length&&body[0].trim()==='') body.shift();
  return {data,body:body.join('\n').trim()};
}
function renderReports(){
  const own=state.role==='admin'?state.reports:(state.reports||[]).filter(r=>String(r.complainant_id||r.user_id)==String(state.user?.id));
  const filter=$('report-filter')?.value||'all';
  const rows=own.filter(r=>filter==='all'||r.status===filter);
  const target=$('reports-content'); if(!target)return;
  if(!rows.length){target.innerHTML='<div class="log-empty"><div class="log-empty-icon">⚠</div>No incidents or complaints have been submitted.</div>';return;}
  target.innerHTML=rows.map(r=>{
    const parsed=parseReportDetails(r.description); const d=parsed.data;
    return `<article class="data-card report-record-card"><div class="report-record-head"><div><div class="card-title">${esc(r.reference_no||'Report')}</div><div class="muted">${esc(r.category||'Other transportation concern')} · ${esc(new Date(r.created_at||Date.now()).toLocaleString('en-PH'))}</div></div><span class="status-badge ${statusClass(r.status||'New')}">${esc(r.status||'New')}</span></div>
      <div class="report-meta-grid"><div><small>Rider reference</small><strong>${esc(r.rider_reference||d.rider_public_id||'—')}</strong></div><div><small>Plate</small><strong>${esc(d.plate_number||'—')}</strong></div><div><small>Route</small><strong>${esc(r.location_text||'—')}</strong></div><div><small>Incident time</small><strong>${r.incident_datetime?esc(new Date(r.incident_datetime).toLocaleString('en-PH')):'—'}</strong></div></div>
      <p class="report-description">${esc(parsed.body||r.description||'No description provided.')}</p>
      ${state.role==='admin'?`<div class="toolbar-row report-admin-actions"><select class="form-select report-status" data-id="${esc(r.id)}"><option ${r.status==='New'?'selected':''}>New</option><option ${r.status==='Under Review'?'selected':''}>Under Review</option><option ${r.status==='Resolved'?'selected':''}>Resolved</option><option ${r.status==='Dismissed'?'selected':''}>Dismissed</option></select><button class="btn btn-primary btn-sm update-report" data-id="${esc(r.id)}">Update status</button></div>`:''}</article>`;
  }).join('');
  document.querySelectorAll('.update-report').forEach(btn=>btn.onclick=()=>updateReport(btn.dataset.id));
}
async function updateReport(id){
  if(state.role!=='admin') return;
  const select=document.querySelector(`.report-status[data-id="${CSS.escape(String(id))}"]`);
  const status=select?.value;
  if(!status) return;
  try{
    const previous=state.reports.find(r=>String(r.id)===String(id));
    if(usingSupabase()){
      const patch={status,updated_at:new Date().toISOString()};
      if(status==='Resolved') patch.resolved_at=new Date().toISOString();
      const {error}=await supabaseClient.from('incidents').update(patch).eq('id',id);
      if(error) throw error;
    }else{
      const a=read(STORAGE.reports,[]); const r=a.find(x=>String(x.id)===String(id)); if(!r)throw new Error('Report not found.');
      r.status=status; r.updated_at=new Date().toISOString(); if(status==='Resolved')r.resolved_at=r.updated_at; write(STORAGE.reports,a);
    }
    await addAudit('Report status changed',id,{target_type:'incident',from:previous?.status||'New',to:status});
    await loadData(); renderReports(); renderAdmin();
    toast(`Report status updated to ${status}.`,'success');
  }catch(e){console.error('Report update failed:',e);toast(`Report status could not be updated: ${e.message||'database rejected the change'}.`,'error');}
}
function bindReportForm(){
  const oldButton=document.querySelector('#panel-report .btn-primary'); if(oldButton) oldButton.onclick=generateReport;
  $('report-rider-search')?.addEventListener('input',renderReportRiderDirectory);
  $('rpt-plate')?.addEventListener('input',()=>{
    const entered=($('rpt-plate').value||'').trim().replace(/\s+/g,'').toUpperCase();
    const selected=$('report-rider-id')?.value||'';
    const rider=(state.riders||[]).find(r=>String(r.id)===String(selected));
    if(rider&&String(rider.plate_number||'').replace(/\s+/g,'').toUpperCase()!==entered){
      $('report-rider-id').value='';
      renderReportRiderDirectory();
    }
  });
  renderReportRiderDirectory();
}
function renderReportRiderDirectory(){
  const list=$('report-rider-list'); if(!list)return;
  const q=($('report-rider-search')?.value||'').trim().toLowerCase();
  const riders=(state.riders||[]).filter(r=>isRiderVisible(r));
  const rows=riders.filter(r=>[mergedRiderName(r),r.public_id,r.plate_number,r.ally_group,r.make,r.business_permit_reference,r.verification_status||r.status].join(' ').toLowerCase().includes(q)).sort((a,b)=>mergedRiderName(a).localeCompare(mergedRiderName(b)));
  const count=$('report-rider-count'); if(count)count.textContent=`${rows.length} ${rows.length===1?'rider':'riders'}${q?' found':''}`;
  if(!rows.length){list.innerHTML=`<div class="report-rider-empty">${q?'No registered riders match your search. Try another search.':'No registered riders are currently available.'}</div>`;return;}
  const selected=$('report-rider-id')?.value||'';
  list.innerHTML=rows.map(r=>{const verified=(r.verification_status||r.status)==='Verified';const chosen=String(selected)===String(r.id);return `<div class="report-rider-card ${chosen?'selected':''}"><div class="report-rider-top"><div><div class="report-rider-name">${esc(mergedRiderName(r))}</div><div class="report-rider-meta">${esc(r.public_id||'No public ID')}</div></div><span class="status-badge ${verified?'status-verified':'status-pending'}">${esc(r.verification_status||r.status||'Registered')}</span></div><div class="report-rider-info"><div><small>Plate</small><strong>${esc(r.plate_number||'Not recorded')}</strong></div><div><small>Make</small><strong>${esc(r.make||'Not recorded')}</strong></div><div><small>Association</small><strong>${esc(r.ally_group||'Not recorded')}</strong></div><div><small>Permit</small><strong>${esc(r.business_permit_reference||'Not recorded')}</strong></div></div><button class="btn ${chosen?'btn-primary':'btn-secondary'} btn-sm select-report-rider" data-id="${esc(r.id)}" type="button">${chosen?'✓ Rider Selected':'Select Rider'}</button></div>`}).join('');
  document.querySelectorAll('.select-report-rider').forEach(btn=>btn.onclick=()=>selectReportRider(btn.dataset.id));
}
function selectReportRider(id){
  const rider=(state.riders||[]).find(r=>String(r.id)===String(id));
  if(!rider)return;
  $('report-rider-id').value=rider.id||'';
  $('rpt-plate').value=(rider.plate_number||'').toUpperCase();
  renderReportRiderDirectory();
  toast(`${mergedRiderName(rider)} selected for this report.`,'success');
}
function reportStorageKey(){return 'geofare.saved.citizen.reports';}
function getSavedReportSlips(){try{return JSON.parse(localStorage.getItem(reportStorageKey())||'[]')}catch(e){return []}}
function saveReportSlip(r){if(!r)return false;const rows=getSavedReportSlips().filter(x=>x.reference_no!==r.reference_no);rows.unshift({...r,saved_at:new Date().toISOString()});localStorage.setItem(reportStorageKey(),JSON.stringify(rows.slice(0,50)));renderSavedReportSlips();return true}
function removeSavedReportSlip(ref){const rows=getSavedReportSlips().filter(x=>x.reference_no!==ref);localStorage.setItem(reportStorageKey(),JSON.stringify(rows));renderSavedReportSlips();}
function reportDocumentHtml(r){const safe=v=>esc(String(v??''));return `<!doctype html><html><head><meta charset="utf-8"><title>${safe(r.reference_no)} - Citizen Complaint Report</title><style>body{font-family:Arial,Helvetica,sans-serif;color:#20252b;background:#fff;margin:0;padding:36px}.doc{max-width:760px;margin:auto;border:1px solid #d9e0e6;border-radius:16px;padding:30px}.head{text-align:center;border-bottom:2px solid #064439;padding-bottom:18px;margin-bottom:18px}.badge{display:inline-block;background:#e8f0ed;color:#064439;padding:6px 10px;border-radius:999px;font-size:11px;font-weight:800;text-transform:uppercase}.title{font-size:24px;font-weight:800;margin-top:10px}.sub{font-size:12px;color:#66737d;margin-top:5px}.row{display:grid;grid-template-columns:180px 1fr;gap:14px;padding:10px 0;border-bottom:1px solid #e5e9ed}.key{font-size:11px;font-weight:800;color:#64717b;text-transform:uppercase}.val{font-size:13px;white-space:pre-wrap;line-height:1.55}.foot{margin-top:22px;font-size:11px;color:#68757e;line-height:1.6}@media(max-width:600px){body{padding:12px}.doc{padding:18px}.row{grid-template-columns:1fr;gap:4px}}</style></head><body><div class="doc"><div class="head"><div class="badge">Citizen Complaint Report</div><div class="title">Habal-Habal Driver Complaint</div><div class="sub">Manolo Fortich, Bukidnon • MFRTA-CADO</div></div>${[['Reference No.',r.reference_no],['Report Status',r.status||'New'],['Submitted On',new Date(r.created_at||Date.now()).toLocaleString('en-PH')],['Rider',r.rider_name],['Rider Status',r.rider_registered?'Registered rider matched':'Unregistered rider reported by plate'],['Rider ID',r.rider_public_id||'Plate-based report'],['Plate',r.plate],['Incident Date/Time',new Date(r.incident_datetime).toLocaleString('en-PH')],['Route',r.route],['Fare Demanded',money(r.fare)],['Category',reportTypeLabel(r.category)],['Description',r.description],['Complainant',r.complainant]].map(([k,v])=>`<div class="row"><div class="key">${safe(k)}</div><div class="val">${safe(v)}</div></div>`).join('')}<div class="foot">Reference No: ${safe(r.reference_no)}<br>Generated via GeoFare Fare Calculator · manolofortich.gov.ph<br>Submit to: mfrta@manolofortich.gov.ph or call 0917-159-5855<br>This document is a citizen-submitted complaint record for administrative review.</div></div>


<style id="geofare-final-reliability-patch">
.gf-receipt-frame{display:block;min-height:0;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch}
.gf-receipt-dialog{min-width:0}
.safety-alert-photo{display:block;max-width:100%;width:auto;height:auto;max-height:520px;object-fit:contain;border-radius:12px;background:var(--surface2);border:1px solid var(--border)}
.safety-alert-detail{min-width:0;overflow-wrap:anywhere}
.report-record-card,.safety-record{min-width:0;overflow-wrap:anywhere}
@media(max-width:768px){.gf-receipt-frame{width:100%;height:100%;min-height:0}.gf-receipt-dialog{width:100%;max-width:100%;height:96dvh;max-height:96dvh}.safety-alert-photo{max-height:65vh}}
</style>
</body></html>`}
function reportFileName(r){return `${String(r.reference_no||'GeoFare-Citizen-Complaint').replace(/[^a-z0-9_-]/gi,'_')}.html`}
function downloadReportFile(r){if(!r)return toast('Generate a report first.','error');const blob=new Blob([reportDocumentHtml(r)],{type:'text/html;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=reportFileName(r);document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Complaint report file downloaded successfully.','success');}
function renderSavedReportSlips(){const section=$('saved-reports-section'),list=$('saved-reports-list');if(!section||!list)return;const rows=getSavedReportSlips();section.style.display=rows.length?'block':'none';if(!rows.length){list.innerHTML='';return;}list.innerHTML=rows.map(r=>`<div class="data-card saved-report-card"><div class="report-record-head"><div><div class="card-title">${esc(r.reference_no)}</div><div class="muted">${esc(r.rider_name||'Rider complaint')} · ${esc(new Date(r.saved_at||r.created_at||Date.now()).toLocaleString('en-PH'))}</div></div><span class="status-badge status-new">Saved</span></div><div class="report-meta-grid"><div><small>Plate</small><strong>${esc(r.plate||'—')}</strong></div><div><small>Category</small><strong>${esc(reportTypeLabel(r.category)||'—')}</strong></div><div><small>Route</small><strong>${esc(r.route||'—')}</strong></div><div><small>Fare</small><strong>${esc(money(r.fare))}</strong></div></div><div class="toolbar-row"><button class="btn btn-primary btn-sm saved-open-report" data-ref="${esc(r.reference_no)}" type="button">Open</button><button class="btn btn-secondary btn-sm saved-download-report" data-ref="${esc(r.reference_no)}" type="button">Download</button><button class="btn btn-secondary btn-sm saved-gmail-report" data-ref="${esc(r.reference_no)}" type="button">Submit to Gmail</button><button class="btn btn-danger btn-sm saved-delete-report" data-ref="${esc(r.reference_no)}" type="button">Delete</button></div></div>`).join('');list.querySelectorAll('.saved-open-report').forEach(b=>b.onclick=()=>openSavedReport(b.dataset.ref));list.querySelectorAll('.saved-download-report').forEach(b=>b.onclick=()=>{const r=getSavedReportSlips().find(x=>x.reference_no===b.dataset.ref);downloadReportFile(r)});list.querySelectorAll('.saved-gmail-report').forEach(b=>b.onclick=()=>{const r=getSavedReportSlips().find(x=>x.reference_no===b.dataset.ref);submitReportToMfrtaGmail(r)});list.querySelectorAll('.saved-delete-report').forEach(b=>b.onclick=()=>removeSavedReportSlip(b.dataset.ref));}
function openSavedReport(ref){const r=getSavedReportSlips().find(x=>x.reference_no===ref);if(!r)return;window._currentReport={...r};$('rp-ref').textContent=r.reference_no;$('rp-fields').innerHTML=[['Reference No.',r.reference_no],['Rider',r.rider_name],['Rider Status',r.rider_registered?'Registered rider matched':'Unregistered rider reported by plate'],['Rider ID',r.rider_public_id||'Plate-based report'],['Plate',r.plate],['Incident Date/Time',new Date(r.incident_datetime).toLocaleString('en-PH')],['Route',r.route],['Fare Demanded',money(r.fare)],['Category',reportTypeLabel(r.category)],['Description',r.description],['Complainant',r.complainant]].map(([k,v])=>`<div class="rp-field"><div class="rp-key">${esc(k)}</div><div class="rp-val">${esc(v)}</div></div>`).join('');$('report-preview').classList.add('visible');$('report-actions').style.display='flex';document.getElementById('panel-report')?.scrollIntoView({behavior:'smooth',block:'start'});}
function saveCurrentReport(){const r=window._currentReport;if(!r)return toast('Generate a report first.','error');saveReportSlip(r);toast(`Report ${r.reference_no} was saved on this device.`,'success');}
function gmailComposeUrl(r){const subject=encodeURIComponent(`Citizen Complaint Report ${r.reference_no} - ${r.plate}`);const body=encodeURIComponent(`Good day MFRTA-CADO,\n\nPlease review the attached Citizen Complaint Report.\n\nReference No.: ${r.reference_no}\nRider: ${r.rider_name}\nPlate: ${r.plate}\nIncident Date/Time: ${new Date(r.incident_datetime).toLocaleString('en-PH')}\nRoute: ${r.route}\nCategory: ${reportTypeLabel(r.category)}\nFare Demanded: ${money(r.fare)}\nComplainant: ${r.complainant}\n\nThe complete complaint report is prepared by GeoFare.`);return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(MFRTA_ADMIN_EMAIL)}&su=${subject}&body=${body}`;}
async function submitReportToMfrtaGmail(r){if(!r)return toast('Generate or open a saved report first.','error');saveReportSlip(r);const blob=new Blob([reportDocumentHtml(r)],{type:'text/html'});const file=new File([blob],reportFileName(r),{type:'text/html'});if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({title:`Citizen Complaint Report ${r.reference_no}`,text:`Citizen Complaint Report ${r.reference_no} for MFRTA-CADO`,files:[file]});toast('Report shared with the file attached. Select Gmail and MFRTA-CADO in the share sheet.','success');return;}catch(e){if(e&&e.name==='AbortError')return;}}downloadReportFile(r);window.open(gmailComposeUrl(r),'_blank','noopener');toast('Gmail compose opened and the report file was downloaded for attachment. Web browsers do not allow a mailto/Gmail compose link to programmatically attach a local file.','info');}
function getCommuterReportName(){return String(state.profile?.full_name||state.user?.user_metadata?.full_name||state.user?.user_metadata?.username||state.user?.email?.split('@')[0]||'Registered commuter').trim();}
function generateReport(){
  const riderId=$('report-rider-id')?.value||'';
  const selectedRider=riderId?(state.riders||[]).find(r=>String(r.id)===String(riderId)):null;
  const plate=($('rpt-plate')?.value||'').trim().toUpperCase();
  const dt=$('rpt-datetime')?.value;
  const route=($('rpt-route')?.value||'').trim();
  const fare=Number($('rpt-fare')?.value);
  const type=$('rpt-type')?.value;
  const desc=($('rpt-desc')?.value||'').trim();
  const name=($('rpt-name')?.value||'').trim()||getCommuterReportName();
  if($('rpt-name'))$('rpt-name').value=name;
  if(!state.user) return toast('You must be signed in to submit a report.','error');
  if(!plate||!dt||!route||!Number.isFinite(fare)||fare<0||!type||!desc) return toast('Please complete all required report fields with valid values.','error');
  const plateKey=plate.replace(/\s+/g,'').toUpperCase();
  const plateMatchedRider=selectedRider||(state.riders||[]).find(r=>String(r.plate_number||'').replace(/\s+/g,'').toUpperCase()===plateKey)||null;
  const random=(crypto.randomUUID?crypto.randomUUID().replace(/-/g,'').slice(0,12):`${Date.now().toString(36)}${Math.random().toString(36).slice(2,10)}`).toUpperCase();
  const r={reference_no:`RPT-${new Date().getFullYear()}-${random}`,rider_id:plateMatchedRider?.id||null,rider_public_id:plateMatchedRider?.public_id||'',rider_name:plateMatchedRider?mergedRiderName(plateMatchedRider):'Unregistered / unidentified rider',rider_registered:!!plateMatchedRider,plate,incident_datetime:new Date(dt).toISOString(),route,fare,category:type,description:desc,complainant:name,created_at:new Date().toISOString(),status:'New'};
  window._currentReport=r;
  saveReportSlip(r);
  $('rp-ref').textContent=r.reference_no;
  $('rp-fields').innerHTML=[['Reference No.',r.reference_no],['Rider',r.rider_name],['Rider Status',r.rider_registered?'Registered rider matched':'Unregistered rider reported by plate'],['Rider ID',r.rider_public_id||'Plate-based report'],['Plate',plate],['Incident Date/Time',new Date(r.incident_datetime).toLocaleString('en-PH')],['Route',route],['Fare Demanded',money(fare)],['Category',reportTypeLabel(type)],['Description',desc],['Complainant',name]].map(([k,v])=>`<div class="rp-field"><div class="rp-key">${esc(k)}</div><div class="rp-val">${esc(v)}</div></div>`).join('');
  $('report-preview').classList.add('visible'); $('report-actions').style.display='flex';
  submitReport(r);
}
function saveReportLog(){saveCurrentReport();}
async function submitReport(r){
  if(!r||r._submitting)return;
  r._submitting=true; setBusy(true,'Submitting report…');
  try{
    if(usingSupabase()){
      const details=[`Rider Public ID: ${r.rider_public_id||'Not matched'}`,`Rider Status: ${r.rider_registered?'Registered':'Unregistered / plate-based'}`,`Plate Number: ${r.plate}`,`Fare Demanded: ${Number(r.fare).toFixed(2)}`,`Complainant Name: ${r.complainant}`,'',r.description].join('\n');
      const payload={reference_no:r.reference_no,complainant_id:state.user.id,rider_reference:r.rider_public_id||r.plate,category:r.category,incident_datetime:r.incident_datetime,location_text:r.route,description:details,status:'New'};
      const {data,error}=await supabaseClient.from('incidents').insert(payload).select('*').single();
      if(error)throw error;
      await addAudit('Report created',data.id,{target_type:'incident',reference_no:data.reference_no,rider_reference:data.rider_reference,status:data.status});
    }else{
      const a=read(STORAGE.reports,[]); if(a.some(x=>x.reference_no===r.reference_no))throw new Error('Duplicate report reference.');
      a.unshift({...r,id:crypto.randomUUID?crypto.randomUUID():`report-${Date.now()}`,complainant_id:state.user.id}); write(STORAGE.reports,a);
    }
    await loadData(); renderReports(); renderAdmin();
    toast(`Report ${r.reference_no} was saved successfully.`,'success');
  }catch(error){
    console.error('Report submission failed:',error);
    toast(`Report was not saved to the database: ${error.message||'database rejected the submission'}. The local saved copy remains available.`,'error');
  }finally{r._submitting=false;setBusy(false);}
}
function printReport(){const p=$('report-preview'),w=window.open('','_blank','width=700,height=900');if(!w)return;w.document.write(`<html><head><title>GeoFare Incident Report</title><style>body{font-family:Arial;padding:40px;max-width:680px;margin:auto}.rp-field{display:flex;gap:14px;padding:9px 0;border-bottom:1px solid #ddd}.rp-key{width:150px;font-weight:bold;font-size:12px}.rp-val{font-size:13px}.rp-header{text-align:center;margin-bottom:20px}.rp-footer{margin-top:20px;font-size:11px;color:#666}</style></head><body>${p.innerHTML}

</body></html>`);w.document.close();w.print();}
function clearReport(){['rpt-plate','rpt-datetime','rpt-route','rpt-fare','rpt-desc'].forEach(id=>{if($(id))$(id).value=''});if($('rpt-name'))$('rpt-name').value=state.role==='commuter'?getCommuterReportName():'';$('rpt-type').value='';if($('report-rider-id'))$('report-rider-id').value='';if($('report-rider-search'))$('report-rider-search').value='';$('report-preview').classList.remove('visible');$('report-actions').style.display='none';window._currentReport=null;renderReportRiderDirectory();}
function bindReportActionButtons(){const save=$('save-report-local-btn'),gmail=$('mfrta-gmail-btn'),download=$('download-report-btn'),print=$('print-report-btn'),fresh=$('new-report-btn');if(save)save.onclick=saveCurrentReport;if(gmail)gmail.onclick=()=>submitReportToMfrtaGmail(window._currentReport);if(download)download.onclick=()=>downloadReportFile(window._currentReport);if(print)print.onclick=printReport;if(fresh)fresh.onclick=clearReport;}
bindReportActionButtons();
renderSavedReportSlips();
$('save-report-btn')?.addEventListener('click',saveReportLog);

function getCurrentRider(){
  return state.riders.find(r=>r.profile_id===state.user?.id || r.id===state.profile?.rider_id || r.rider_id===state.user?.id);
}
function riderAverageRating(riderId){
  const rows=state.ratings.filter(r=>String(r.rider_id)===String(riderId));
  if(!rows.length)return null;
  const avg=rows.reduce((sum,r)=>sum+(Number(r.professionalism||0)+Number(r.safety||0)+Number(r.punctuality||0)+Number(r.service_quality||0))/4,0)/rows.length;
  return avg.toFixed(1);
}
function renderCommuterDashboard(){
  const name=state.profile?.full_name||state.user?.user_metadata?.full_name||'Commuter';
  $('commuter-name').textContent=name;
  $('commuter-status').textContent=`${roleLabel(state.role)} · ${state.profile?.status||'active'}`;
  const ownReports=state.reports.filter(r=>r.user_id===state.user.id||r.complainant_id===state.user.id);
  const ownAlerts=state.safetyAlerts.filter(a=>a.user_id===state.user.id||a.sender_id===state.user.id);
  $('commuter-kpis').innerHTML=[
    ['🧾','Fare calculations',state.calculations.length],
    ['⚠️','My reports',ownReports.length],
    ['🆘','SOS alerts',ownAlerts.length],
    ['✓','Verified riders',state.riders.filter(r=>(r.verification_status||r.status)==='Verified').length]
  ].map(([i,l,v])=>`<div class="kpi"><div class="kpi-icon">${i}</div><div class="kpi-value">${v}</div><div class="kpi-label">${l}</div></div>`).join('');
  const latest=ownAlerts[0];
  $('commuter-safety-summary').innerHTML=latest
    ? `<div class="score-row"><span>Latest alert</span><strong>${esc(latest.status||'New')}</strong></div><div class="score-row"><span>Submitted</span><strong>${esc(new Date(latest.created_at||Date.now()).toLocaleString('en-PH'))}</strong></div><div class="small-note" style="margin-top:10px">Use the Safety & SOS section to view the complete alert record.</div>`
    : '<div class="empty-state">No SOS alerts recorded for this account.</div>';
}

function checkRiderFareCompliance(){
  const km=Number(document.getElementById('rider-check-distance')?.value);
  const charged=Number(document.getElementById('rider-check-charged')?.value);
  const target=document.getElementById('rider-fare-summary');
  if(!Number.isFinite(km)||km<=0||!Number.isFinite(charged)||charged<0){toast('Enter a valid distance and fare collected.','error');return;}
  try{
    const fare=getFare(km), diff=charged-fare.regular;
    const status=Math.abs(diff)<0.005?'Within matrix':diff>0?'Above matrix':'Below matrix';
    const tone=status==='Within matrix'?'status-verified':status==='Above matrix'?'status-rejected':'status-pending';
    target.innerHTML=`<div class="score-row"><span>Road distance</span><strong>${km.toFixed(2)} km</strong></div><div class="score-row"><span>Expected regular fare</span><strong>${money(fare.regular)}</strong></div><div class="score-row"><span>Fare collected</span><strong>${money(charged)}</strong></div><div class="score-row"><span>Difference</span><strong>${money(Math.abs(diff))}</strong></div><div style="margin-top:12px"><span class="status-badge ${tone}">${status}</span></div>`;
  }catch(e){target.innerHTML='<div class="empty-state">No active fare rule applies to this distance.</div>';toast(e.message,'error');}
}
function renderRiderDashboard(){
  const r=getCurrentRider();
  setTimeout(()=>generateRiderQR(r),0);
  const verification=r?.verification_status||r?.status||'Pending';
  $('rider-verification').textContent=verification;
  $('rider-public-id').textContent=`Public ID ${r?.public_id||r?.rider_id||'—'}`;
  const rating=r?riderAverageRating(r.id):null;
  const myReports=state.reports.filter(x=>x.rider_reference===r?.public_id||x.rider_reference===r?.id);
  const alerts=state.safetyAlerts.filter(a=>a.rider_id===r?.id||a.rider_reference===r?.public_id||a.user_id===state.user.id);
  $('rider-kpis').innerHTML=[
    ['✓','Verification',verification],
    ['★','Average rating',rating||'—'],
    ['⚠️','Related reports',myReports.length],
    ['🆘','Related safety alerts',alerts.length]
  ].map(([i,l,v])=>`<div class="kpi"><div class="kpi-icon">${i}</div><div class="kpi-value" style="font-size:${String(v).length>9?'16px':'22px'}">${esc(v)}</div><div class="kpi-label">${l}</div></div>`).join('');
  const rows=activeFareRows().slice(0,3);
  $('rider-fare-summary').innerHTML=rows.length?rows.map(f=>`<div class="score-row"><span>${esc(f.km||f.minimum_distance)} km</span><strong>${money(f.regular||f.regular_fare)}</strong></div>`).join(''):'<div class="empty-state">No active fare matrix.</div>';
  $('rider-alert-summary').innerHTML=alerts.length?alerts.slice(0,3).map(a=>`<div class="score-row"><span>${esc(a.reference_no||a.id||'Alert')}</span><strong>${esc(a.status||'New')}</strong></div>`).join(''):'<div class="empty-state">No related safety alerts.</div>';
}
async function sendSOS(){
  const message=($('sos-message')?.value||'').trim();if(!message)return toast('Please describe the safety concern before sending an SOS alert.','error');if(!state.user)return toast('You must be signed in to send an SOS alert.','error');if(!confirm('Send an SOS safety alert now?'))return;
  setBusy(true,'Sending SOS alert…');const now=new Date().toISOString();
  try{let coords={latitude:null,longitude:null};if(navigator.geolocation){try{const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,timeout:7000,maximumAge:30000}));coords={latitude:Number(pos.coords.latitude),longitude:Number(pos.coords.longitude)};}catch(_){}}
    const random=globalThis.crypto?.randomUUID?.().replace(/-/g,'').slice(0,10).toUpperCase()||Math.random().toString(36).slice(2,10).toUpperCase(),ref=`SOS-${new Date().getFullYear()}-${random}`,locationText=coords.latitude!=null?`Location: ${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`:'Location unavailable';
    const payload={user_id:state.user.id,title:`SOS Alert ${ref}`,message:`${message}\n${locationText}`,severity:'critical',is_read:false,created_at:now};
    if(usingSupabase()){const {error}=await supabaseClient.from('safety_alerts').insert(payload).select('*').single();if(error)throw error;await loadData();}else{const a=read(STORAGE.safety,[]);a.unshift({id:globalThis.crypto?.randomUUID?.()||`sos-${Date.now()}`,...payload,local_only:true});write(STORAGE.safety,a);state.safetyAlerts=a;}
    $('sos-message').value='';renderSafety();renderCommuterDashboard();renderRiderDashboard();toast(`SOS ${ref} recorded successfully.`,'success');
  }catch(error){console.error('SOS submission failed:',error);toast(`SOS was not recorded: ${error.message||'database rejected the submission'}. Your message was preserved.`,'error');}finally{setBusy(false);}
}
function safetyHasWorkflow(){ return (state.safetyAlerts||[]).some(a=>Object.prototype.hasOwnProperty.call(a,'status')); }
function safetyDisplayStatus(alert){ return alert?.status || (alert?.is_read?'Read':'New'); }
function safetyDisplayClass(alert){ return statusClass(safetyDisplayStatus(alert)); }
function renderSafety(){
  const isManager=state.role==='admin';
  const own=isManager?(state.safetyAlerts||[]):(state.safetyAlerts||[]).filter(a=>String(a.user_id||'')===String(state.user?.id||''));
  const safetyHero=document.querySelector('#panel-safety .safety-hero'); if(safetyHero)safetyHero.style.display=isManager?'flex':'none';
  const sosForm=$('sos-form-card'); if(sosForm)sosForm.style.display=['commuter','rider'].includes(state.role)?'block':'none';
  const adminBlock=$('admin-safety-block'); if(adminBlock)adminBlock.style.display=isManager?'block':'none';
  const title=$('safety-list-title'); if(title)title.textContent=isManager?'Safety alert queue':'My recent alerts';
  const kpi=$('safety-kpis'); if(kpi){const all=state.safetyAlerts||[];const active=all.filter(a=>!['Resolved','Dismissed'].includes(safetyDisplayStatus(a))).length;const unread=all.filter(a=>!a.is_read).length;const critical=all.filter(a=>String(a.severity||'').toLowerCase()==='critical').length;kpi.innerHTML=[[all.length,'Total alerts'],[active,'Active alerts'],[unread,'Unread'],[critical,'Critical']].map(([n,l])=>`<div class="safety-kpi"><div class="label">${l}</div><div class="num">${n}</div></div>`).join('');}
  const el=$('my-safety-alerts'); if(el)el.innerHTML=own.length?own.map(a=>`<article class="data-card safety-record"><div class="report-record-head"><div><strong>${esc(a.title||'Safety Alert')}</strong><div class="muted">${esc(new Date(a.created_at||Date.now()).toLocaleString('en-PH'))}</div></div><span class="status-badge ${safetyDisplayClass(a)}">${esc(safetyDisplayStatus(a))}</span></div><div class="small-note">Severity: ${esc(a.severity||'info')} · ${a.is_read?'Read':'Unread'}</div><p style="white-space:pre-line">${esc(a.message||'')}</p></article>`).join(''):'<div class="empty-state">No safety alerts recorded.</div>';
  if(isManager)renderAdminSafety();
}
function renderAdminSafety(){
  if(state.role!=='admin')return;
  const target=$('admin-safety-content'); if(!target)return;
  const workflow=safetyHasWorkflow();
  const filter=($('safety-filter')?.value||'all'); const query=($('safety-search')?.value||'').trim().toLowerCase(); const rows=(state.safetyAlerts||[]).filter(a=>(filter==='all'||safetyDisplayStatus(a)===filter)&&(!query||String(a.title||'').toLowerCase().includes(query)||String(a.message||'').toLowerCase().includes(query)||String(a.id||'').toLowerCase().includes(query)));
  if(!rows.length){target.innerHTML='<div class="empty-state">No safety alerts are currently available.</div>';return;}
  target.innerHTML=`${workflow?'':'<div class="info-banner">Workflow status columns are not available in the current database. Run the supplied safety SQL migration to enable Acknowledge, Respond, Resolve, and Dismiss.</div>'}`+rows.map(a=>`<article class="data-card safety-record"><div class="report-record-head"><div><div class="card-title">${esc(a.title||'Safety Alert')}</div><div class="muted">${esc(new Date(a.created_at||Date.now()).toLocaleString('en-PH'))}</div></div><span class="status-badge ${safetyDisplayClass(a)}">${esc(safetyDisplayStatus(a))}</span></div><div class="small-note">Severity: ${esc(a.severity||'info')} · ${a.is_read?'Read':'Unread'}</div><p style="white-space:pre-line">${esc(a.message||'')}</p><div class="table-actions"><button class="btn btn-secondary btn-sm safety-read-btn" data-id="${esc(a.id)}" data-read="${a.is_read?'false':'true'}">${a.is_read?'Mark unread':'Mark read'}</button>${workflow?`<select class="form-select safety-status-select" data-id="${esc(a.id)}"><option ${a.status==='New'?'selected':''}>New</option><option ${a.status==='Acknowledged'?'selected':''}>Acknowledged</option><option ${a.status==='Responded'?'selected':''}>Responded</option><option ${a.status==='Resolved'?'selected':''}>Resolved</option><option ${a.status==='Dismissed'?'selected':''}>Dismissed</option></select><button class="btn btn-primary btn-sm safety-status-btn" data-id="${esc(a.id)}">Update workflow</button>`:''}</div></article>`).join('');
  document.querySelectorAll('.safety-read-btn').forEach(b=>b.onclick=()=>updateSafetyReadState(b.dataset.id,b.dataset.read==='true'));
  document.querySelectorAll('.safety-status-btn').forEach(b=>b.onclick=()=>{const select=document.querySelector(`.safety-status-select[data-id="${CSS.escape(String(b.dataset.id))}"]`);updateSafetyStatus(b.dataset.id,select?.value);});
  $('safety-search')?.addEventListener('input',renderAdminSafety); $('safety-filter')?.addEventListener('change',renderAdminSafety);
}
async function updateSafetyReadState(id,isRead){
  try{
    if(usingSupabase()){const {error}=await supabaseClient.from('safety_alerts').update({is_read:isRead}).eq('id',id);if(error)throw error;}
    else {const a=read(STORAGE.safety,[]);const r=a.find(x=>String(x.id)===String(id));if(!r)throw new Error('Alert not found.');r.is_read=isRead;write(STORAGE.safety,a);}
    await loadData();renderSafety();renderAdmin();toast(isRead?'Alert marked as read.':'Alert marked as unread.','success');
  }catch(e){console.error('Safety read update failed:',e);toast(`Safety alert could not be updated: ${e.message||'permission denied'}.`,'error');}
}
async function updateSafetyStatus(id,status){
  if(state.role!=='admin'||!status)return;
  if(!safetyHasWorkflow()){toast('Run the safety-alert SQL migration first to enable workflow statuses.','error');return;}
  try{
    const patch={status,is_read:true};
    const {error}=await supabaseClient.from('safety_alerts').update(patch).eq('id',id);if(error)throw error;
    await addAudit('Safety alert status changed',id,{target_type:'safety_alert',status});
    await loadData();renderSafety();renderAdmin();toast(`Safety alert updated to ${status}.`,'success');
  }catch(e){console.error('Safety workflow update failed:',e);toast(`Safety workflow update failed: ${e.message||'database rejected the update'}.`,'error');}
}
function renderResponder(){ if(state.role==='admin') renderAdminSafety(); }

function renderRouteRecords(){
  if(state.role!=='admin')return;
  const rows=[...(state.calculations||[])].sort((a,b)=>new Date(b.calculated_at||b.created_at||b.timestamp||0)-new Date(a.calculated_at||a.created_at||a.timestamp||0));
  const target=$('route-records-content'); if(!target)return;
  if(!rows.length){target.innerHTML='<div class="empty-state">No route calculation records are available yet. Saved fare calculations will appear here automatically.</div>';return;}
  target.innerHTML=`<div class="table-wrap"><table class="data-table"><thead><tr><th>Pickup</th><th>Drop-off</th><th>Distance</th><th>Regular</th><th>Discounted</th><th>Matrix ID</th><th>Provider</th><th>Recorded</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.pickup||'—')}</td><td>${esc(r.dropoff||'—')}</td><td>${Number(r.distance_km||0).toFixed(2)} km</td><td>${money(r.regular_fare||0)}</td><td>${money(r.discounted_fare||0)}</td><td>${esc(r.fare_matrix_version||'—')}</td><td>${esc(r.routing_provider||r.route_method||'—')}</td><td>${esc(new Date(r.calculated_at||r.created_at||r.timestamp||Date.now()).toLocaleString('en-PH'))}</td></tr>`).join('')}</tbody></table></div>`;
}
document.getElementById('sos-map-btn')?.addEventListener('click',()=>{showPanel('safety');setTimeout(()=>document.getElementById('sos-submit')?.focus(),50);});
document.getElementById('sos-submit')?.addEventListener('click',sendSOS);
document.getElementById('locate-btn')?.addEventListener('click',useMyLocation);
document.getElementById('rider-check-btn')?.addEventListener('click',checkRiderFareCompliance);
document.querySelectorAll('[data-panel]').forEach(b=>b.addEventListener('click',()=>showPanel(b.dataset.panel)));

function accountEvents(){const audit=(state.audit||[]).filter(a=>/account|registration|rider|profile|user/i.test(String(a.action||'')));const derived=(state.users||[]).map(u=>({action:u.role==='rider'?'Rider account registered':'User account registered',target:u.full_name||u.contact_number||u.email,created_at:u.created_at,metadata:{role:u.role,status:u.status||'active'}}));return [...audit,...derived].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));}
function renderAdminLiveMonitoring(){if(state.role!=='admin')return;const users=[...(state.users||[])].sort((a,b)=>new Date(b.updated_at||b.created_at||0)-new Date(a.updated_at||a.created_at||0));const target=$('admin-live-users');if(target)target.innerHTML=users.length?users.slice(0,20).map(u=>{const rider=state.riders.find(r=>r.profile_id===u.id);return `<div class="monitor-row"><div class="monitor-avatar">${u.role==='rider'?'🛵':u.role==='admin'?'M':'👤'}</div><div class="monitor-main"><strong>${esc(u.full_name||u.contact_number||u.email||'Unnamed User')}</strong><span>${esc(roleLabel(u.role))}${rider?` · ${esc(rider.plate_number||rider.public_id||'Rider')}`:''} · <span class="status-badge ${statusClass(u.status||'active')}">${esc(u.status||'active')}</span></span></div><div class="monitor-time">${esc(new Date(u.updated_at||u.created_at||Date.now()).toLocaleString('en-PH'))}</div></div>`}).join(''):'<div class="empty-state">No user accounts have been registered yet.</div>';const events=accountEvents(),eventTarget=$('admin-account-events');if(eventTarget)eventTarget.innerHTML=events.length?events.slice(0,12).map(e=>`<div class="account-event"><strong>${esc(e.action||'Account activity')}</strong><small>${esc(e.target||'—')} · ${esc(new Date(e.created_at||Date.now()).toLocaleString('en-PH'))}</small></div>`).join(''):'<div class="empty-state">No account activity recorded yet.</div>';}

function renderAdmin(){
  if(state.role!=='admin')return;
  renderAdminSafety();
  renderAdminLiveMonitoring();
  renderRegisteredRiders();
  const reports=state.reports, pending=state.riders.filter(r=>(r.verification_status||r.status)==='Pending'),verified=state.riders.filter(r=>(r.verification_status||r.status)==='Verified');
  const stats=[['👥','Total Users',state.users.length],['🧑‍💼','Commuter Accounts',state.users.filter(u=>u.role==='commuter').length],['🛵','Rider Accounts',state.users.filter(u=>u.role==='rider').length],['🛺','Registered Riders',state.riders.length],['✓','Verified Riders',verified.length],['⏳','Pending Verification',pending.length],['💵','Active Fare Rows',activeFareRows().length],['⚠️','Total Reports',reports.length],['🔎','Pending Reports',reports.filter(r=>r.status==='New'||r.status==='Under Review').length],['✓','Resolved Reports',reports.filter(r=>r.status==='Resolved').length],['🆘','Active SOS Alerts',state.safetyAlerts.filter(a=>!['Resolved','Dismissed'].includes(a.status)).length]];
  $('admin-stats').innerHTML=stats.map(([i,l,v])=>`<div class="stat-card"><div class="stat-icon" aria-hidden="true">${i}</div><div class="stat-value">${Number(v||0)}</div><div class="stat-label">${l}</div></div>`).join('');
  $('pending-riders').innerHTML=pending.length?pending.map(r=>`<div class="data-card" style="margin-bottom:10px"><div class="card-title">${esc(r.profile?.full_name||r.full_name||r.id)}</div><div class="muted">${esc(r.business_permit_reference||'No permit reference')}</div><div class="toolbar-row" style="margin-top:10px"><button class="btn btn-primary btn-sm verify-rider" data-id="${esc(r.id)}">Verify</button><button class="btn btn-danger btn-sm reject-rider" data-id="${esc(r.id)}">Reject</button></div></div>`).join(''):'<div class="muted">No pending rider verifications.</div>';
  $('audit-preview').innerHTML=state.audit.slice(-6).reverse().map(a=>`<div class="score-row"><span>${esc(a.action)}</span><strong>${esc(new Date(a.created_at||a.timestamp||Date.now()).toLocaleString('en-PH'))}</strong></div>`).join('')||'<div class="muted">No administrative activity recorded.</div>';
  document.querySelectorAll('.verify-rider').forEach(b=>b.onclick=()=>setRiderVerification(b.dataset.id,'Verified'));
  document.querySelectorAll('.reject-rider').forEach(b=>b.onclick=()=>setRiderVerification(b.dataset.id,'Rejected'));
}
async function setRiderVerification(id,status){
  if(state.role!=='admin')return;
  const rider=findRider(id);
  if(!rider){toast('Rider record could not be found.','error');return;}
  setBusy(true,`${status==='Verified'?'Verifying':'Updating'} rider record…`);
  try{
    if(usingSupabase()){
      const update={verification_status:status,updated_at:new Date().toISOString()};
      const result=await supabaseClient.from('rider_profiles').update(update).eq('id',id);
      if(result.error)throw result.error;
      Object.assign(rider,update);
      
      try{
        const trail=await supabaseClient.from('rider_verifications').insert({rider_id:id,reviewed_by:state.user.id,status,review_note:`Status set to ${status}`});
        if(trail.error)console.warn('Verification trail not written:',trail.error.message);
      }catch(e){console.warn('Verification trail unavailable:',e);}
      await addAudit(`Admin ${status.toLowerCase()} rider`,id,{status});
    } else {
      const a=read(STORAGE.riders,[]);const r=a.find(x=>String(x.id)===String(id));if(!r)throw new Error('Rider record not found.');
      r.verification_status=status;write(STORAGE.riders,a);
      Object.assign(rider,r);state.riders=a.map(x=>({...x,profile:read(STORAGE.profiles,[]).find(p=>String(p.id)===String(x.profile_id))||{}}));
      await addAudit(`Admin ${status.toLowerCase()} rider`,id,{status});
    }
    await loadData();
    refreshRiderViews();
    toast(`Rider marked ${status}.`,'success');
  }catch(e){console.error('Rider verification:',e);toast(`Rider verification could not be updated: ${e.message||'unknown error'}.`,'error');}
  finally{setBusy(false);}
}
function resetFareEditor(){
  $('fare-admin-form')?.reset();$('fare-edit-id').value='';
  const btn=$('fare-save-btn');if(btn)btn.textContent='Save Fare Rule';
}
function fareRowById(id){return (state.fareMatrix||[]).find(f=>String(f.id)===String(id));}
function renderFareAdmin(){
  const rows=[...(state.fareMatrix||[])].sort((a,b)=>Number(a.minimum_distance||0)-Number(b.minimum_distance||0));
  const target=$('fare-admin-table');if(!target)return;
  if(!rows.length){target.innerHTML='<div class="empty-state">No fare matrix records are available.</div>';return;}
  target.innerHTML=`<div class="table-wrap"><table class="data-table"><thead><tr><th>Distance range</th><th>Regular</th><th>Discounted</th><th>Version</th><th>Effective from</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows.map(f=>{const archived=fareRuleArchived(f);const displayStatus=archived?'Archived':(f.status||'active');return `<tr><td>${Number(f.minimum_distance)} – ${Number(f.maximum_distance)} km</td><td>${money(f.regular_fare)}</td><td>${money(f.discounted_fare)}</td><td>${esc(f.version_code||f.id||'—')}</td><td>${f.effective_from?esc(new Date(f.effective_from).toLocaleString('en-PH')):'—'}</td><td><span class="status-badge ${archived?'status-pending':(String(f.status).toLowerCase()==='active'?'status-verified':'status-pending')}">${esc(displayStatus)}</span></td><td class="table-actions"><button class="btn btn-secondary btn-sm edit-fare" data-id="${esc(f.id)}">Edit</button>${archived?`<button class="btn btn-primary btn-sm restore-fare" data-id="${esc(f.id)}">Restore</button>`:`<button class="btn btn-danger btn-sm archive-fare" data-id="${esc(f.id)}">Archive</button>`}</td></tr>`;}).join('')}</tbody></table></div>`;
  document.querySelectorAll('.edit-fare').forEach(b=>b.onclick=()=>{const f=fareRowById(b.dataset.id);if(!f)return;$('fare-edit-id').value=f.id;$('fare-min').value=f.minimum_distance;$('fare-max').value=f.maximum_distance;$('fare-version').value=f.version_code||'';$('fare-regular').value=f.regular_fare;$('fare-discount').value=f.discounted_fare;$('fare-status').value='active';$('fare-effective-from').value=f.effective_from?new Date(f.effective_from).toISOString().slice(0,16):'';$('fare-save-btn').textContent='Update Fare Rule';$('fare-min').scrollIntoView({behavior:'smooth',block:'center'});});
  document.querySelectorAll('.archive-fare').forEach(b=>b.onclick=()=>archiveFareRow(b.dataset.id));
  document.querySelectorAll('.restore-fare').forEach(b=>b.onclick=()=>restoreFareRow(b.dataset.id));
}
async function archiveFareRow(id){
  const f=fareRowById(id);if(!f)return;if(!confirm(`Archive fare rule ${f.version_code||f.id}? It will be removed from fare calculation but preserved in the database.`))return;
  setBusy(true,'Archiving fare rule…');
  try{
    
    const patch={effective_until:new Date().toISOString(),updated_at:new Date().toISOString()};
    if(usingSupabase()){const {error}=await supabaseClient.from('fare_matrix_versions').update(patch).eq('id',id);if(error)throw error;}
    else{Object.assign(f,patch);write(STORAGE.fares,state.fareMatrix);}
    await addAudit('Fare matrix archived',id,{target_type:'fare_matrix',version_code:f.version_code,archive_method:'effective_until'});
    await loadData();renderFareAdmin();renderMatrix();renderAdmin();toast('Fare rule archived. You can restore it anytime.','success');
  }catch(e){console.error('Fare archive failed:',e);toast(`Fare rule could not be archived: ${e.message||'database rejected the update'}.`,'error');}
  finally{setBusy(false);}
}
async function restoreFareRow(id){
  const f=fareRowById(id);if(!f)return;
  setBusy(true,'Restoring fare rule…');
  try{
    const patch={effective_until:null,updated_at:new Date().toISOString()};
    if(usingSupabase()){const {error}=await supabaseClient.from('fare_matrix_versions').update(patch).eq('id',id);if(error)throw error;}
    else{Object.assign(f,patch);write(STORAGE.fares,state.fareMatrix);}
    await addAudit('Fare matrix restored',id,{target_type:'fare_matrix',version_code:f.version_code});
    await loadData();renderFareAdmin();renderMatrix();renderAdmin();toast('Fare rule restored and available for calculation.','success');
  }catch(e){console.error('Fare restore failed:',e);toast(`Fare rule could not be restored: ${e.message||'database rejected the update'}.`,'error');}
  finally{setBusy(false);}
}
$('fare-cancel-edit')?.addEventListener('click',resetFareEditor);
$('fare-admin-form').onsubmit=async e=>{
  e.preventDefault();if(state.role!=='admin')return;
  const id=$('fare-edit-id').value.trim(),min=Number($('fare-min').value),max=Number($('fare-max').value),regular=Number($('fare-regular').value),discount=Number($('fare-discount').value),version=($('fare-version').value||'').trim(),existing=fareRowById(id),status=(id&&existing?.status)||'active',effective=$('fare-effective-from').value;
  if(!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<min||!Number.isFinite(regular)||regular<0||!Number.isFinite(discount)||discount<0){toast('Enter a valid distance range and fare values.','error');return;}
  const overlap=(state.fareMatrix||[]).some(f=>String(f.id)!==String(id)&&String(f.status).toLowerCase()==='active'&&status==='active'&&min<=Number(f.maximum_distance)&&max>=Number(f.minimum_distance));
  if(overlap)return toast('This active distance range overlaps an existing active fare rule.','error');
  setBusy(true,id?'Updating fare rule…':'Creating fare rule…');
  try{
    const payload={minimum_distance:min,maximum_distance:max,regular_fare:regular,discounted_fare:discount,status,effective_from:effective?new Date(effective).toISOString():new Date().toISOString(),updated_at:new Date().toISOString()};
    if(usingSupabase()){
      if(id){const {error}=await supabaseClient.from('fare_matrix_versions').update(payload).eq('id',id);if(error)throw error;await addAudit('Fare matrix updated',id,{target_type:'fare_matrix',...payload});}
      else{payload.version_code=version||`MFRTA-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;payload.created_by=state.user.id;delete payload.updated_at;const {data,error}=await supabaseClient.from('fare_matrix_versions').insert(payload).select('*').single();if(error)throw error;await addAudit('Fare matrix created',data.id,{target_type:'fare_matrix',...payload});}
    }else{if(id){Object.assign(fareRowById(id),payload,{version_code:version||fareRowById(id).version_code});}else state.fareMatrix.push({id:crypto.randomUUID(),version_code:version||`DEV-${Date.now()}`,...payload,created_at:new Date().toISOString()});write(STORAGE.fares,state.fareMatrix);}
    await loadData();resetFareEditor();renderFareAdmin();renderMatrix();renderAdmin();toast('Fare matrix record saved.','success');
  }catch(e){console.error('Fare save failed:',e);toast(`Fare matrix update failed: ${e.message||'database rejected the change'}.`,'error');}
  finally{setBusy(false);}
};

function renderUsers(){
  if(!state.users.length){$('users-content').innerHTML='<div class="log-empty"><div class="log-empty-icon">◉</div>No user records are available.</div>';return;}
  const rows=[...state.users].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  $('users-content').innerHTML=`<div class="table-wrap"><table class="data-table"><thead><tr><th>Name</th><th>Mobile Number</th><th>Role</th><th>Status</th><th>Rider ID</th><th>Created</th><th>Actions</th></tr></thead><tbody>${rows.map(u=>{const rider=state.riders.find(r=>r.profile_id===u.id);const isSelf=u.id===state.user?.id;const suspended=String(u.status||'active').toLowerCase()==='suspended';return `<tr><td>${esc(u.full_name||u.name||'Unnamed User')}</td><td>${esc(u.contact_number||u.email||'—')}</td><td><span class="role-chip">${esc(roleLabel(u.role))}</span></td><td><span class="status-badge ${statusClass(u.status||'active')}">${esc(u.status||'active')}</span></td><td>${esc(rider?.public_id||'—')}</td><td>${u.created_at?esc(new Date(u.created_at).toLocaleString('en-PH')):'—'}</td><td class="table-actions"><button class="btn btn-secondary btn-sm edit-user-btn" data-id="${esc(u.id)}">Edit</button><button class="btn ${suspended?'btn-primary':'btn-danger'} btn-sm toggle-user-status" data-id="${esc(u.id)}" data-status="${suspended?'active':'suspended'}" ${isSelf?'disabled title="You cannot suspend your own account"':''}>${suspended?'Activate':'Suspend'}</button></td></tr>`;}).join('')}</tbody></table></div>`;
  document.querySelectorAll('.edit-user-btn').forEach(b=>b.onclick=()=>openUserEdit(b.dataset.id));document.querySelectorAll('.toggle-user-status').forEach(b=>b.onclick=()=>updateUserStatus(b.dataset.id,b.dataset.status));
}
function openUserEdit(id){if(state.role!=='admin')return;const u=state.users.find(x=>String(x.id)===String(id));if(!u)return;const rider=state.riders.find(r=>String(r.profile_id)===String(id));$('edit-user-id').value=u.id;$('edit-full-name').value=u.full_name||'';$('edit-email').value=u.email||'';$('edit-contact').value=u.contact_number||'';$('edit-address').value=u.address||'';$('edit-role').value=['commuter','rider','admin','responder'].includes(u.role)?u.role:'commuter';$('edit-status').value=String(u.status||'active').toLowerCase()==='suspended'?'suspended':'active';$('edit-group').value=rider?.ally_group||'';$('edit-permit').value=rider?.business_permit_reference||'';$('edit-plate').value=rider?.plate_number||'';$('edit-verification').value=rider?.verification_status||'Pending';$('edit-rider-fields').style.display=$('edit-role').value==='rider'?'block':'none';$('user-edit-subtitle').textContent=`${roleLabel(u.role)} · ${u.email||u.id}`;$('user-edit-modal').classList.add('active');}
function closeUserEdit(){$('user-edit-modal')?.classList.remove('active');}
$('edit-role')?.addEventListener('change',()=>{$('edit-rider-fields').style.display=$('edit-role').value==='rider'?'block':'none';});$('close-user-edit')?.addEventListener('click',closeUserEdit);$('cancel-user-edit')?.addEventListener('click',closeUserEdit);$('user-edit-modal')?.addEventListener('click',e=>{if(e.target.id==='user-edit-modal')closeUserEdit();});
$('user-edit-form')?.addEventListener('submit',async e=>{e.preventDefault();if(state.role!=='admin')return;const id=$('edit-user-id').value,role=$('edit-role').value;const profilePayload={full_name:$('edit-full-name').value.trim(),contact_number:$('edit-contact').value.trim(),address:$('edit-address').value.trim(),role,status:$('edit-status').value,updated_at:new Date().toISOString()};if(!profilePayload.full_name){toast('Full name is required.','error');return;}if(id===state.user?.id&&role!=='admin'){toast('You cannot remove your own administrator role.','error');return;}try{if(usingSupabase()){const pr=await supabaseClient.from('profiles').update(profilePayload).eq('id',id);if(pr.error)throw pr.error;const existing=state.riders.find(r=>String(r.profile_id)===String(id));if(role==='rider'){const riderPayload={profile_id:id,ally_group:$('edit-group').value.trim(),business_permit_reference:$('edit-permit').value.trim(),plate_number:$('edit-plate').value.trim(),verification_status:$('edit-verification').value,updated_at:new Date().toISOString()};if(existing){const rr=await supabaseClient.from('rider_profiles').update(riderPayload).eq('id',existing.id);if(rr.error)throw rr.error;}else{riderPayload.public_id='RDR-'+crypto.randomUUID().slice(0,8).toUpperCase();riderPayload.qr_token=crypto.randomUUID();const rr=await supabaseClient.from('rider_profiles').insert(riderPayload);if(rr.error)throw rr.error;}}}else{const profiles=read(STORAGE.profiles,[]);const p=profiles.find(x=>String(x.id)===String(id));if(p)Object.assign(p,profilePayload);write(STORAGE.profiles,profiles);const users=read(STORAGE.users,[]);const u=users.find(x=>String(x.id)===String(id));if(u)Object.assign(u,profilePayload);write(STORAGE.users,users);if(role==='rider'){const riders=read(STORAGE.riders,[]);let r=riders.find(x=>String(x.profile_id)===String(id));if(!r){r={id:'rider-'+Date.now(),profile_id:id,public_id:'RDR-'+crypto.randomUUID().slice(0,8).toUpperCase(),qr_token:crypto.randomUUID()};riders.push(r);}Object.assign(r,{ally_group:$('edit-group').value.trim(),business_permit_reference:$('edit-permit').value.trim(),plate_number:$('edit-plate').value.trim(),verification_status:$('edit-verification').value});write(STORAGE.riders,riders);}}await addAudit('Admin edited user account',id,{role,status:profilePayload.status});await loadData();closeUserEdit();renderUsers();renderAdmin();toast('User account updated successfully.','success');}catch(err){console.error(err);toast('User account could not be updated. Check profiles/rider_profiles permissions.','error');}});

async function updateUserRole(id,role){
  try{
    if(usingSupabase()){const {error}=await supabaseClient.from('profiles').update({role}).eq('id',id);if(error)throw error;}
    else{
      const users=read(STORAGE.users,[]);const u=users.find(x=>x.id===id);if(u)u.role=role;write(STORAGE.users,users);
      const profiles=read(STORAGE.profiles,[]);const p=profiles.find(x=>x.id===id);if(p)p.role=role;write(STORAGE.profiles,profiles);
    }
    await addAudit('Admin changed user role',id,{role});
    await loadData();renderUsers();renderAdmin();
    toast('User role updated.','success');
  }catch(e){toast('User role could not be updated.','error');}
}
async function updateUserStatus(id,status){
  try{
    if(usingSupabase()){const {error}=await supabaseClient.from('profiles').update({status}).eq('id',id);if(error)throw error;}
    else{
      const users=read(STORAGE.users,[]);const u=users.find(x=>x.id===id);if(u)u.status=status;write(STORAGE.users,users);
      const profiles=read(STORAGE.profiles,[]);const p=profiles.find(x=>x.id===id);if(p)p.status=status;write(STORAGE.profiles,profiles);
    }
    await addAudit(`Admin set user status to ${status}`,id,{status});
    await loadData();renderUsers();renderAdmin();
    toast(`User account marked ${status}.`,'success');
  }catch(e){toast('User status could not be updated.','error');}
}
async function addAudit(action,target,meta={}){
  const record={user_id:state.user?.id,actor_id:state.user?.id||null,action:String(action||'Activity'),target_type:meta.target_type||'system',target_id:target==null?null:String(target),new_value:{...meta,actor_name:meta.actor_name||state.profile?.full_name||state.user?.user_metadata?.full_name||state.user?.email||'Registered user'},created_at:new Date().toISOString()};
  if(usingSupabase()){
    try{
      const {data,error}=await supabaseClient.from('audit_logs').insert(record).select('*').single();
      if(error) throw error;
      state.audit=[data,...(state.audit||[]).filter(x=>String(x.id)!==String(data.id))];
      return true;
    }catch(e){console.error('Audit log write failed:',e);return false;}
  }
  const local={...record,id:'audit-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),local_only:true};
  state.audit=[local,...(state.audit||[])];write(STORAGE.audit,state.audit);return true;
}
function renderAudit(){
  const target=$('audit-content'); if(!target)return;
  const profiles=new Map((state.users||[]).map(u=>[String(u.id),u]));
  const rows=[...(state.audit||[])].sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  if(!rows.length){target.innerHTML='<div class="log-empty"><div class="log-empty-icon">⌁</div>No activity has been recorded.</div>';return;}
  target.innerHTML=`<div class="table-wrap"><table class="data-table"><thead><tr><th>Actor</th><th>Action</th><th>Target</th><th>Timestamp</th><th>Details</th></tr></thead><tbody>${rows.map(a=>{const actor=profiles.get(String(a.actor_id||a.user_id));const details=a.new_value&&Object.keys(a.new_value).length?Object.entries(a.new_value).filter(([k])=>k!=='target_type').map(([k,v])=>`${k.replace(/_/g,' ')}: ${typeof v==='object'?JSON.stringify(v):v}`).join(' · '):'—';return `<tr><td>${esc(actor?.full_name||actor?.email||a.new_value?.actor_name||a.user_id||'System')}</td><td>${esc(a.action||'Activity')}</td><td>${esc(a.target_type||'system')} · ${esc(a.target_id||'—')}</td><td>${esc(new Date(a.created_at||Date.now()).toLocaleString('en-PH'))}</td><td>${esc(details)}</td></tr>`;}).join('')}</tbody></table></div>`;
}
function renderProfile(){
  const p=state.profile||state.user||{};
  $('profile-content').innerHTML=`<div class="data-card" style="max-width:650px"><div class="card-title">${esc(p.full_name||p.name||'')}</div><div class="muted">${esc(p.contact_number||p.email||'')}</div><div class="score-row"><span>Role</span><strong>${esc(roleLabel(state.role))}</strong></div><div class="score-row"><span>Contact</span><strong>${esc(p.contact_number||'—')}</strong></div><div class="score-row"><span>Address</span><strong>${esc(p.address||'—')}</strong></div><div class="score-row"><span>Account status</span><strong>${esc(p.status||'active')}</strong></div>${state.role==='rider'?`<div class="score-row"><span>Verification</span><strong>${esc(state.riders.find(r=>r.profile_id===state.user.id)?.verification_status||'Pending')}</strong></div>`:''}</div>`;
}

function bindMisc(){
  const dt=$('rpt-datetime');if(dt)dt.value=new Date().toISOString().slice(0,16);
  const originalReportButtons=document.querySelectorAll('#panel-report .btn');if(originalReportButtons[0])originalReportButtons[0].onclick=generateReport;if(originalReportButtons[1])originalReportButtons[1].onclick=clearReport;
  bindReportActionButtons();
  $('clearReport')?.addEventListener('click',clearReport);
  initTheme();
  initSidebarCollapse();
}

function applyTheme(theme){
  document.documentElement.setAttribute('data-theme',theme);
  localStorage.setItem('geofare.theme',theme);
  const isDark=theme==='dark';
  const favicon=document.querySelector('link[rel="icon"][data-geofare-theme-icon]');
  if(favicon) favicon.href=isDark?'https://ydizkrfjxkzxfxtelncb.supabase.co/storage/v1/object/public/Geofare%20logo/geofare-icon-dark.svg':'https://ydizkrfjxkzxfxtelncb.supabase.co/storage/v1/object/public/Geofare%20logo/geofare-icon-light.svg';
  const sidebarLogo=document.querySelector('.geofare-logo[data-light-logo]');
  if(sidebarLogo) sidebarLogo.src=isDark?sidebarLogo.dataset.darkLogo:sidebarLogo.dataset.lightLogo;
  const sidebarMark=document.querySelector('.geofare-mark-logo[data-light-logo]');
  if(sidebarMark) sidebarMark.src=isDark?sidebarMark.dataset.darkLogo:sidebarMark.dataset.lightLogo;
  const authLogo=document.querySelector('.auth-geofare-logo[data-logo-dark]');
  if(authLogo) authLogo.src=isDark?authLogo.dataset.logoDark:authLogo.dataset.logoLight;
  const btn=$('theme-toggle');
  if(btn){
    btn.classList.toggle('theme-is-dark',theme==='dark');
    btn.setAttribute('aria-label',theme==='dark'?'Switch to light mode':'Switch to dark mode');
    btn.title=theme==='dark'?'Switch to light mode':'Switch to dark mode';
  }
}
function initTheme(){
  applyTheme(localStorage.getItem('geofare.theme')||'light');
  $('theme-toggle')?.addEventListener('click',()=>{
    const current=document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
    applyTheme(current==='dark'?'light':'dark');
  });
}

function initSidebarCollapse(){
  const btn=$('sidebar-collapse-btn'); if(!btn)return;
  const collapsed=localStorage.getItem('geofare.sidebarCollapsed')==='1';
  if(collapsed){$('sidebar').classList.add('collapsed');btn.textContent='⟩';}
  btn.addEventListener('click',()=>{
    const nowCollapsed=$('sidebar').classList.toggle('collapsed');
    localStorage.setItem('geofare.sidebarCollapsed',nowCollapsed?'1':'0');
    btn.textContent=nowCollapsed?'⟩':'⟨';
    setTimeout(()=>map?.invalidateSize(),320);
  });
}
function showLoading(b){$('loading-line')?.classList.toggle('active',b);}

function liveDistanceKm(a,b){
  const R=6371,rad=x=>x*Math.PI/180;
  const dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(h)));
}
function updateLiveFare(){
  const km=state.liveDistanceKm;
  const fare=getFare(km);
  $('res-distance').textContent=`${km.toFixed(2)} km`;
  $('res-regular').textContent=money(fare.regular);
  $('res-discount').textContent=money(fare.discount);
  $('fare-result').style.display='block';
  $('fare-actions').style.display='flex';
  $('live-trip-status').style.display='block';
  $('live-trip-status').textContent=`Live tracking active · ${state.livePoints.length} location updates · ${km.toFixed(2)} km traveled`;
  state.lastCalculation={
    pickup:state.livePoints[0]||null,
    dropoff:state.livePoints[state.livePoints.length-1]||null,
    distance:km,
    regular:fare.regular,
    discount:fare.discount,
    method:'Live GPS distance',
    timestamp:new Date().toISOString(),
    live:true
  };
}
function startLiveTrip(){
  if(!navigator.geolocation){toast('Live tracking requires browser geolocation support.','error');return;}
  if(state.liveWatchId!==null){toast('Live trip tracking is already active.','info');return;}
  state.livePoints=[];state.liveDistanceKm=0;state.liveStartedAt=new Date().toISOString();
  if(state.liveLine){map.removeLayer(state.liveLine);state.liveLine=null;}
  $('live-trip-btn').style.display='none';$('stop-live-trip-btn').style.display='flex';
  $('live-trip-status').style.display='block';$('live-trip-status').textContent='Waiting for live GPS location…';$('live-monitor-pill').textContent='Connecting';
  state.liveWatchId=navigator.geolocation.watchPosition(pos=>{
    const point={lat:pos.coords.latitude,lng:pos.coords.longitude,accuracy:Number(pos.coords.accuracy||0),timestamp:new Date(pos.timestamp).toISOString()};
    const prev=state.livePoints[state.livePoints.length-1];
    if(prev){
      const segment=liveDistanceKm(prev,point);
      if(segment<0.25) state.liveDistanceKm+=segment;
    }
    state.livePoints.push(point);
    if(!state.liveMarker)state.liveMarker=L.marker([point.lat,point.lng]).addTo(map).bindPopup('<b>Live tracked location</b>');
    else state.liveMarker.setLatLng([point.lat,point.lng]);
    if(state.livePoints.length===1)map.setView([point.lat,point.lng],16);
    const latlngs=state.livePoints.map(p=>[p.lat,p.lng]);
    if(state.liveLine)state.liveLine.setLatLngs(latlngs);
    else state.liveLine=L.polyline(latlngs,{color:'#D4621A',weight:5,opacity:.9}).addTo(map);
    updateLiveFare();
  },err=>{
    $('live-trip-status').textContent='Live tracking error: '+(err.message||'Unable to obtain location.');
    toast('Live tracking could not access your location. Check browser location permission.','error');
  },{enableHighAccuracy:true,maximumAge:3000,timeout:15000});
}
function stopLiveTrip(){
  if(state.liveWatchId!==null){navigator.geolocation.clearWatch(state.liveWatchId);state.liveWatchId=null;}
  $('live-trip-btn').style.display='flex';$('stop-live-trip-btn').style.display='none';
  $('live-trip-status').style.display='block';
  $('live-trip-status').textContent=`Live trip ended · ${state.liveDistanceKm.toFixed(2)} km recorded`;$('live-monitor-pill').textContent='Ended';$('live-monitor-card')?.classList.remove('tracking');
  updateLiveFare();
  toast(`Live trip ended. Distance recorded: ${state.liveDistanceKm.toFixed(2)} km.`,'success');
}

function useMyLocation(){
  if(!navigator.geolocation){toast('Geolocation is not supported on this device.','error');return;}
  setBusy(true,'Getting your location…');
  navigator.geolocation.getCurrentPosition(async pos=>{
    const {latitude:lat,longitude:lng}=pos.coords;
    map.setView([lat,lng],15); const addr=await reverseGeocode(lat,lng);
    if(state.currentMode==='pickup'){if(state.pickupMarker)map.removeLayer(state.pickupMarker);state.pickupMarker=L.marker([lat,lng],{icon:iconPickup}).addTo(map);$('pickup-addr').textContent=addr;if(!state.dropoffMarker)setMode('dropoff');}
    else{if(state.dropoffMarker)map.removeLayer(state.dropoffMarker);state.dropoffMarker=L.marker([lat,lng],{icon:iconDropoff}).addTo(map);$('dropoff-addr').textContent=addr;}
    if(state.pickupMarker&&state.dropoffMarker)await calculateFare();updateInstruction();setBusy(false);
  },()=>{setBusy(false);toast('Could not get your location. Please allow location access.','error');},{enableHighAccuracy:false,timeout:10000});
}

const MFRTA_SOURCE_RECORDS = [{"no":"1","name":"BAYLOSIS, NOEL O.","address":"P-3, LIBONA, BUKIDNON","license_no":"K18-22-302160","license_expiry":"27/05/26","or_cr_name":"BAYLOSIS, NOEL O.","plate_number":"080KXX","make":"HONDA","contact_no":"9535093940","remarks":"RENEWED","business_permit_no":"4708","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"2","name":"CAAYUPAN, REXELLE M.","address":"MANOLO FORTICH","license_no":"K02-20-004515","license_expiry":"34/08/14","or_cr_name":"CAAYUPAN, REXELLE M.","plate_number":"100103","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"5479","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"3","name":"FUERTES, ALVIN J.","address":"MANOLO FORTICH","license_no":"K02-05-112874","license_expiry":"33/10/02","or_cr_name":"FUERTES, ALVIN J.","plate_number":"K324GX","make":"KAWASAKI","contact_no":"9756250447","remarks":"RENEWED","business_permit_no":"4795","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"4","name":"JUMAWAN, SAMSON M.","address":"MANOLO FORTICH","license_no":"K03-90-013486","license_expiry":"29/09/11","or_cr_name":"LUCENARA, JEMUEL B.","plate_number":"631KYL","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4873","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"5","name":"MANAGA, NEOMIE M.","address":"LIBONA, BUKIDNON","license_no":"K14-19-007840","license_expiry":"29/07/13","or_cr_name":"MANAGA, NEOMIE M.","plate_number":"722ZLO","make":"YAMAHA","contact_no":"9405081028","remarks":"RENEWED","business_permit_no":"5034","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"6","name":"OBIAS, RUBEN D.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K02-91-047098","license_expiry":"32/04/24","or_cr_name":"NAQUILA, ANDRES JR. L.","plate_number":"623KFY","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4770","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"7","name":"GALLETO, PRECIOSO","address":"AGUSAN CANYON MANOLOF/BUK","license_no":"","license_expiry":"","or_cr_name":"GALLETO, PRECIOSO","plate_number":"K261EF","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"5121","association":"APHMODA- Agusan Packing House Motorist Drivers Assoc."},{"no":"1","name":"BACULO, ARDIANO JR. E.","address":"P-6 ALAE, MANOLO FORTICH, BUK","license_no":"D08-18-003482","license_expiry":"25/05/2032","or_cr_name":"SAME","plate_number":"914KDY","make":"HONDA-BLACK","contact_no":"","remarks":"RENEWED","business_permit_no":"5153","association":"ARA- Alae Riders Association"},{"no":"2","name":"DANUCO, ARIEL","address":"ALAE MANOLO FORTICH BUKIDNON","license_no":"","license_expiry":"","or_cr_name":"","plate_number":"654KOB","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"4908","association":"ARA- Alae Riders Association"},{"no":"3","name":"NOBLE, EFREN","address":"Z-5 ALAE MANOLO FORTICH BUK","license_no":"","license_expiry":"","or_cr_name":"","plate_number":"","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"5208","association":"ARA- Alae Riders Association"},{"no":"1","name":"ROSALES, RENEL L.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"K02-10-007470","license_expiry":"32/07/08","or_cr_name":"OCTOBRE, RAMIL L.","plate_number":"KA63725","make":"HONDA","contact_no":"9658313835","remarks":"RENEWED","business_permit_no":"5571","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"2","name":"YAMOAY, JOEL C.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"K02-15-008845","license_expiry":"34/04/10","or_cr_name":"YAMOAY, JOEL C.","plate_number":"K5999D","make":"HONDA","contact_no":"9653160073","remarks":"RENEWED","business_permit_no":"5837","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"3","name":"MULATO, TEOFILO JR B.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"M02-19-002541","license_expiry":"33/15/11","or_cr_name":"MULATO, TEOFILO JR B.","plate_number":"420KDG","make":"KAWASAKI","contact_no":"9818504911","remarks":"RENEWED","business_permit_no":"5484","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"4","name":"MULATO, TEOFILO JR B.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"M02-19-002541","license_expiry":"33/15/11","or_cr_name":"MULATO, TEOFILO JR B.","plate_number":"129","make":"BAJAJ","contact_no":"","remarks":"RENEWED","business_permit_no":"5485","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"5","name":"MANTE, JOSE JR O.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"K02-02-092185","license_expiry":"34/11/18","or_cr_name":"MANTE, JOSE JR O.","plate_number":"M1021A","make":"HONDA","contact_no":"9878172398","remarks":"RENEWED","business_permit_no":"5482","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"6","name":"ELLEVERA, BOIT T.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"K11-07-000184","license_expiry":"32/10/03","or_cr_name":"ELLEVERA, BOIT T.","plate_number":"579KMI","make":"KAWASAKI","contact_no":"9927003630","remarks":"RENEWED","business_permit_no":"5572","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"7","name":"ALCANTARA, PEDRO JR. J.","address":"ALAE, MANOLO FORTICH, BUK","license_no":"K02-15-024589","license_expiry":"34/03/12","or_cr_name":"ALCANTARA, PEDRO JR. J.","plate_number":"130KFT","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"5838","association":"AVMMC- Alae Village Motorist Multi-Purpose Cooperative"},{"no":"1","name":"ALFANTA, ARIEL E.","address":"TANKULAN, MANOLO FORTICH, BUK","license_no":"K02-13-008204","license_expiry":"33/10/12","or_cr_name":"DUCOS, ROSANNA B.","plate_number":"312KQR","make":"HONDA","contact_no":"0905-790-9318","remarks":"RENEWED","business_permit_no":"4843","association":"CMA- Central Motorist Association"},{"no":"2","name":"BALINDEZ, RICARDO E.","address":"STO.NINO, MANOLO FORTICH, BUK","license_no":"K03-21-203738","license_expiry":"26/04/29","or_cr_name":"BALINDEZ, RICARDO E.","plate_number":"770KQR","make":"JIANGMEN HAOJUE","contact_no":"0928-942-4907","remarks":"RENEWED","business_permit_no":"4838","association":"CMA- Central Motorist Association"},{"no":"3","name":"CAGAS, JEROME M.","address":"CAMAMANAN CDO","license_no":"K02-19-003935","license_expiry":"33/05/04","or_cr_name":"CAGAS, JEROME M.","plate_number":"541KQR","make":"SUZUKI","contact_no":"0926-750-9359","remarks":"RENEWED","business_permit_no":"4847","association":"CMA- Central Motorist Association"},{"no":"4","name":"CAGAS, RICHARD M.","address":"POL-OTON, MANOLO FORTICH, BUK","license_no":"K02-19-001025","license_expiry":"33/02/25","or_cr_name":"CAGAS, RICHARD M.","plate_number":"284KFJ","make":"SUZUKI","contact_no":"0935-699-1054","remarks":"RENEWED","business_permit_no":"4853","association":"CMA- Central Motorist Association"},{"no":"5","name":"CANGKE, MILONE M.","address":"POL-OTON, MANOLO FORTICH, BUK","license_no":"M02-19-009158","license_expiry":"34/07/30","or_cr_name":"CANGKE, MILONE M.","plate_number":"270KJA","make":"HONDA","contact_no":"0935-099-1056","remarks":"RENEWED","business_permit_no":"4852","association":"CMA- Central Motorist Association"},{"no":"6","name":"DAYONDON, RONELO C.","address":"CANUN ZAMBOANGA DEL SUR","license_no":"J03-03-032928","license_expiry":"32/03/19","or_cr_name":"DAYONDON, RONELO C.","plate_number":"181KUZ","make":"KAWASAKI","contact_no":"0926-214-6375","remarks":"RENEWED","business_permit_no":"4850","association":"CMA- Central Motorist Association"},{"no":"7","name":"EGA, ARMANDO L.","address":"TANKULAN, MANOLO FORTICH, BUK","license_no":"K03-22-307760","license_expiry":"27/10/25","or_cr_name":"CAIBEN, WELMA C.","plate_number":"284KFI","make":"HONDA","contact_no":"0965-314-9342","remarks":"RENEWED","business_permit_no":"4840","association":"CMA- Central Motorist Association"},{"no":"8","name":"FERRER, REYNANTE E.","address":"POL-OTON, MANOLO FORTICH, BUK","license_no":"K04-07-002947","license_expiry":"34/01/04","or_cr_name":"FERRER, REYNANTE E.","plate_number":"390KJL","make":"YAMAHA","contact_no":"0906-043-3375","remarks":"RENEWED","business_permit_no":"4859","association":"CMA- Central Motorist Association"},{"no":"9","name":"GANINAY, DANSON D.","address":"MANOL FORTICH, BUK","license_no":"K03-21-000081","license_expiry":"35/08/24","or_cr_name":"BOYLES, MINDA B.","plate_number":"KA49275","make":"YAMAHA","contact_no":"0997-809-1141","remarks":"RENEWED","business_permit_no":"4813","association":"CMA- Central Motorist Association"},{"no":"10","name":"TINAHAN, EUGENE B.","address":"TANKULAN, MANOLO FORTICH, BUK","license_no":"K03-21-205846","license_expiry":"35/11/26","or_cr_name":"TINAHAN, EUGENE B.","plate_number":"K378BC","make":"KAWASAKI","contact_no":"0975-828-0708","remarks":"RENEWED","business_permit_no":"4810","association":"CMA- Central Motorist Association"},{"no":"11","name":"VELEZ, SHERWIN A.","address":"LINGION, MANOLO FORTICH, BUK","license_no":"K02-00-084580","license_expiry":"33/04/30","or_cr_name":"VELEZ, SHERWIN A.","plate_number":"81BKFY","make":"KAWASAKI","contact_no":"0926-949-1815","remarks":"RENEWED","business_permit_no":"4844","association":"CMA- Central Motorist Association"},{"no":"12","name":"PEPITO, RHOEL DAHUNAN","address":"LINGION, MANOLO FORTICH, BUK","license_no":"K02-15-009806","license_expiry":"2023/11/29","or_cr_name":"PEPITO, DONNA ROSE G.","plate_number":"485KDY","make":"YAMAHA","contact_no":"","remarks":"RENEWED","business_permit_no":"4881","association":"CMA- Central Motorist Association"},{"no":"13","name":"DOFREDO, ELJHAN","address":"TANKULAN, MANOLO FORTICH, BUK","license_no":"K02-20-007894","license_expiry":"2034/11/24","or_cr_name":"DOFREDO, ELJHAN","plate_number":"172KER","make":"KAWASAKI","contact_no":"0866579187","remarks":"RENEWED","business_permit_no":"4659","association":"CMA- Central Motorist Association"},{"no":"14","name":"BALENDEZ, ANTONIO","address":"STO.NINO, MANOLO FORTICH, BUK","license_no":"K03-19-000777","license_expiry":"2033/08/02","or_cr_name":"BALENDEZ, ANTONIO","plate_number":"171KDV","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4611","association":"CMA- Central Motorist Association"},{"no":"1","name":"OLAMIT, LEO B.","address":"Z-2 DALIRIG MANOLO FORTICH BUK","license_no":"K02-14-000411","license_expiry":"2029/01/28","or_cr_name":"LAYAOAN, JARIEL S.","plate_number":"K392BY","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4911","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"2","name":"LIRA, JERRY JOU T.","address":"DALIRIG, MANOLO FORTICH, BUK","license_no":"K03-24-002957","license_expiry":"2029/02/22","or_cr_name":"GANOL, RUDY H.","plate_number":"779GKX","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4904","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"3","name":"CAGADAS, JUNIE D.","address":"DALIRIG, MANOLO FORTICH, BUK","license_no":"K19-24-001329","license_expiry":"2028/07/16","or_cr_name":"YAMAG, REZON","plate_number":"483KDS","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"4927","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"4","name":"GONZAGA, RENAN","address":"Z-5 DALIRIG MANOLO FORTICH BUK","license_no":"K02-15-008451","license_expiry":"2032/07/23","or_cr_name":"GONZAGA, RENAN","plate_number":"535ICO","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"4918","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"5","name":"CORNELIO, NARDING D.","address":"DALIRIG MANOLO FORTICH BUK","license_no":"K02-14-010415","license_expiry":"2032/08/14","or_cr_name":"SALAMANCA, RUSSEL STYNX","plate_number":"642KQR","make":"HAOJIE","contact_no":"","remarks":"RENEWED","business_permit_no":"4919","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"6","name":"MAGLASANG, RICO","address":"DALIRIG MANOLO FORTICH BUK","license_no":"M02-20-019179","license_expiry":"2034/11/19","or_cr_name":"MAGLASANG, RICO P.","plate_number":"K319BL","make":"YAMAHA","contact_no":"","remarks":"RENEWED","business_permit_no":"4925","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"7","name":"GUMAY, PAUL JOHN A.","address":"Z-2 DALIRIG MANOLO FORTICH BUK","license_no":"K03-24-001531","license_expiry":"2028/12/09","or_cr_name":"GUMINLAY, GEMMA","plate_number":"K806CT","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"5045","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"8","name":"BALAOD, ALEX D.","address":"DALIRIG MANOLO FORTICH BUK","license_no":"K03-97-038020","license_expiry":"2034/01/10","or_cr_name":"LUMINTAD, JONATHAN","plate_number":"748KDI","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"5047","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"9","name":"PESIAO, RITCHIE","address":"DALIRIG MANOLO FORTICH BUK","license_no":"K03-19-002348","license_expiry":"2034/01/08","or_cr_name":"PESIAO, RITCHIE","plate_number":"L1348A","make":"YAMAHA","contact_no":"","remarks":"RENEWED","business_permit_no":"5077","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"10","name":"BUYOC, ROMEO JR.","address":"DALIRIG MANOLO FORTICH BUK","license_no":"K14-20-010012","license_expiry":"2035/08/03","or_cr_name":"BUYOC, ROMEO JR.","plate_number":"703KUG","make":"YAMAHA","contact_no":"9756663197","remarks":"RENEWED","business_permit_no":"5265","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"11","name":"ESTEMADO, RICHARD C.","address":"DALIRIG MANOLO FORTICH BUK","license_no":"F01-08-000602","license_expiry":"2033/04/12","or_cr_name":"ESTEMADO, RICHARD C.","plate_number":"K545FJ","make":"KAWASAKI","contact_no":"9971154292","remarks":"RENEWED","business_permit_no":"5481","association":"DALIRIG RIDERS ASSOCIATION"},{"no":"1","name":"EPANTO, EDELINO S.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K02-02-094186","license_expiry":"32/01/25","or_cr_name":"EPANTO, EDELINO S.","plate_number":"782KCQ","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"5033","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"2","name":"JACUTIN, GUILLERMO E.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K02-14-009213","license_expiry":"32/02/03","or_cr_name":"JACUTIN, GUILLERMO E.","plate_number":"377KCQ","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4954","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"3","name":"LABIS, ALEX D.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"M02-20-003804","license_expiry":"34/08/05","or_cr_name":"DEARBC","plate_number":"4168KR","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4851","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"4","name":"LAURITO, RAVIL B.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K18-23-005255","license_expiry":"28/02/20","or_cr_name":"LAURITO, MARY JANE C.","plate_number":"K597CO","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4877","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"5","name":"LUDIANA, EFREN B.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K02-18-014697","license_expiry":"33/02/02","or_cr_name":"LUDIANA, EFREN B.","plate_number":"100105","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"5704","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"6","name":"OBALANG, HENRY M.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K02-11-001609","license_expiry":"32/01/16","or_cr_name":"SANORIA, AURORA B.","plate_number":"370KW","make":"YAMAHA","contact_no":"","remarks":"RENEWED","business_permit_no":"4878","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"7","name":"PACHECO, JERVEN D.","address":"DAMILAG, MANOLO FORTICH, BUK","license_no":"K03-21-203083","license_expiry":"35/07/07","or_cr_name":"","plate_number":"K1711T","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"4879","association":"DAMMODA-(Damilag Motorist Drivers Association)"},{"no":"1","name":"BACALA, DARWIN B.","address":"ALAE, MANOLO FORTICH","license_no":"M02-20-000670","license_expiry":"34/06/28","or_cr_name":"DUNGO, PANTALEON JR. M.","plate_number":"KA89449","make":"HONDA","contact_no":"9353350082","remarks":"RENEWED","business_permit_no":"4864","association":"GSMA-Global Single Motorist Association"},{"no":"2","name":"BACULIO, GIOVANNE A.","address":"MANTIBUGAO, MANOLO FORTICH","license_no":"K02-15-005983","license_expiry":"33/05/05","or_cr_name":"SAME","plate_number":"253KXE","make":"HONDA","contact_no":"9559028196","remarks":"RENEWED","business_permit_no":"4497","association":"GSMA-Global Single Motorist Association"},{"no":"3","name":"BALINGCOS, JOSE L.","address":"ALAE, MANOLO FORTICH","license_no":"K02-19-018900","license_expiry":"34/03/09","or_cr_name":"SAME","plate_number":"","make":"HONDA","contact_no":"9631279077","remarks":"RENEWED","business_permit_no":"4496","association":"GSMA-Global Single Motorist Association"},{"no":"4","name":"BINGCOLADO, HENRY S. JR.","address":"BANTILES BUGO, CAGAYAN DE ORO","license_no":"K02-11-005799","license_expiry":"32/04/25","or_cr_name":"ESTANO, LEMA C.","plate_number":"KB257G","make":"HONDA","contact_no":"9920833007","remarks":"RENEWED","business_permit_no":"4493","association":"GSMA-Global Single Motorist Association"},{"no":"5","name":"BOLOCOON, JHONNEL G.","address":"LUNOCAN, MANOLO FORTICH","license_no":"K02-09-005203","license_expiry":"33/09/05","or_cr_name":"JOSE, ISAGANI A.","plate_number":"2528KL","make":"HONDA","contact_no":"9929540855","remarks":"RENEWED","business_permit_no":"4486","association":"GSMA-Global Single Motorist Association"},{"no":"6","name":"CABILOGAN, LIANEL C.","address":"MAMBATANGAN, MANOLO FORTICH","license_no":"K02-19-003558","license_expiry":"33/03/29","or_cr_name":"SAME","plate_number":"K7127D","make":"HONDA","contact_no":"9428870402","remarks":"RENEWED","business_permit_no":"4528","association":"GSMA-Global Single Motorist Association"},{"no":"7","name":"CONAHAN, JEFFREY A.","address":"MAMBATANGAN, MANOLO FORTICH","license_no":"K02-11-006271","license_expiry":"32/04/21","or_cr_name":"SAME","plate_number":"K10800","make":"HONDA","contact_no":"9056103249","remarks":"RENEWED","business_permit_no":"4521","association":"GSMA-Global Single Motorist Association"},{"no":"8","name":"JALINGON, ROQUE L.","address":"ALAE, MANOLO FORTICH","license_no":"K02-08-005317","license_expiry":"33/08/18","or_cr_name":"SAME","plate_number":"K104CC","make":"HONDA","contact_no":"9101833342","remarks":"RENEWED","business_permit_no":"4445","association":"GSMA-Global Single Motorist Association"},{"no":"9","name":"PADIGOS, RAY ANTHONY B.","address":"ALAE, MANOLO FORTICH","license_no":"M02-20-000423","license_expiry":"34/11/19","or_cr_name":"SAME","plate_number":"K8897D","make":"SKYGO","contact_no":"","remarks":"RENEWED","business_permit_no":"5095","association":"GSMA-Global Single Motorist Association"},{"no":"10","name":"PARAGUYA, ROLANDO C.","address":"DAMILAG, MANOLO FORTICH","license_no":"K02-15-011939","license_expiry":"33/08/08","or_cr_name":"SAME","plate_number":"184KJX","make":"KAWASAKI","contact_no":"9303954802","remarks":"RENEWED","business_permit_no":"5159","association":"GSMA-Global Single Motorist Association"},{"no":"1","name":"BAYANTONG, JEROME H.","address":"MANOLO FORTICH, BUK.","license_no":"K02-15-002310","license_expiry":"33/02/17","or_cr_name":"BAYANTONG, EMELYN H.","plate_number":"122KR1","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4545","association":"KIHARE Motorist"},{"no":"2","name":"COLINARES, JUBILEE BERT O.","address":"MANOLO FORTICH, BUK.","license_no":"M02-21-004712","license_expiry":"35/08/12","or_cr_name":"SAMBALON, BENJAMINE E.","plate_number":"128KCQ","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"5405","association":"KIHARE Motorist"},{"no":"3","name":"LORETIRO, MARVIN P.","address":"TAGOLOAN, MISAMIS ORIENTAL","license_no":"K02-19-002738","license_expiry":"33/05/19","or_cr_name":"LORETIRO, MARIA SOL MAE","plate_number":"K558CZ","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"5402","association":"KIHARE Motorist"},{"no":"4","name":"LUGMAY, RAMCES S.","address":"LINDABAN, MANOLO FORTICH, BUK","license_no":"M17-24-000341","license_expiry":"29/01/28","or_cr_name":"LUGMAY, RAMCES S.","plate_number":"K627FN","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4673","association":"KIHARE Motorist"},{"no":"5","name":"PARIAN, JOSEPH C.","address":"LINGION, MANOLO FORTICH, BUK","license_no":"K03-22-305070","license_expiry":"27/03/05","or_cr_name":"PARIAN, JOSEPH C.","plate_number":"K2830P","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4666","association":"KIHARE Motorist"},{"no":"6","name":"SUIZO, ALFREDO JR. J.","address":"LINDABAN, MANOLO FORTICH, BUK","license_no":"K03-20-003235","license_expiry":"34/09/15","or_cr_name":"LIGUTOM, CARLO P.","plate_number":"K781CT","make":"KAWASAKI","contact_no":"","remarks":"RENEWED","business_permit_no":"4671","association":"KIHARE Motorist"},{"no":"7","name":"USAGAN, ROMEL T.","address":"TANKULAN, MANOLO FORTICH, BUK","license_no":"K02-20-004550","license_expiry":"34/05/26","or_cr_name":"MADULA, EMILY S.","plate_number":"K18260","make":"KAWASAKI","contact_no":"","remarks":"","business_permit_no":"","association":"KIHARE Motorist"},{"no":"8","name":"","address":"","license_no":"","license_expiry":"","or_cr_name":"","plate_number":"","make":"","contact_no":"","remarks":"","business_permit_no":"","association":"KIHARE Motorist"},{"no":"9","name":"","address":"","license_no":"","license_expiry":"","or_cr_name":"","plate_number":"","make":"","contact_no":"","remarks":"","business_permit_no":"","association":"KIHARE Motorist"},{"no":"10","name":"","address":"","license_no":"","license_expiry":"","or_cr_name":"","plate_number":"","make":"","contact_no":"","remarks":"","business_permit_no":"","association":"KIHARE Motorist"},{"no":"1","name":"BAGARES, EDDIE C.","address":"LUNOCAN, MANOLO FORTICH","license_no":"K02-05-060202","license_expiry":"33/05/27","or_cr_name":"SAME","plate_number":"M1085A","make":"HONDA","contact_no":"9972834917","remarks":"RENEWED","business_permit_no":"4581","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"2","name":"BENARO, RENATO T.","address":"LUNOCAN, MANOLO FORTICH","license_no":"K03-21-000237","license_expiry":"35/03/10","or_cr_name":"BENARO, JOEMAR T.","plate_number":"611KQQ","make":"RUSI","contact_no":"9750478926","remarks":"RENEWED","business_permit_no":"4575","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"3","name":"BITOY, BRIAN M.","address":"LUNOCAN, MANOLO FORTICH","license_no":"M02-19-013678","license_expiry":"34/12/10","or_cr_name":"SAME","plate_number":"K9304G","make":"","contact_no":"","remarks":"RENEWED","business_permit_no":"4578","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"4","name":"CABATING, JOEL P.","address":"ALAE, MANOLO FORTICH","license_no":"K02-14-008202","license_expiry":"32/08/13","or_cr_name":"CABATING, JULIET L.","plate_number":"271KTA","make":"KAWASAKI","contact_no":"9973416824","remarks":"RENEWED","business_permit_no":"4582","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"5","name":"CABATIGAN, JOHN-MARVEN S.","address":"LUNOCAN, MANOLO FORTICH","license_no":"K03-17-300143","license_expiry":"38/03/27","or_cr_name":"SAME","plate_number":"K207FS","make":"SKYGO","contact_no":"9022927249","remarks":"RENEWED","business_permit_no":"4579","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"6","name":"SADURA, TRECITO M.","address":"LUNOCAN, MANOLO FORTICH","license_no":"M02-20-021818","license_expiry":"35/09/20","or_cr_name":"SAME","plate_number":"845KGR","make":"SKYGO","contact_no":"","remarks":"RENEWED","business_permit_no":"4577","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"7","name":"LADION, ROY R.","address":"ALAE, MANOLO FORTICH","license_no":"K03-11-001150","license_expiry":"29/05/03","or_cr_name":"SAME","plate_number":"","make":"","contact_no":"9756274391","remarks":"RENEWED","business_permit_no":"5974","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"8","name":"MEGAROS, DIOSDADO JR. L.","address":"LUNOCAN, MANOLO FORTICH","license_no":"K18-24-007469","license_expiry":"28/08/10","or_cr_name":"SAME","plate_number":"583KXE","make":"HONDA","contact_no":"","remarks":"RENEWED","business_permit_no":"4580","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"},{"no":"9","name":"PATINDOL, ERICSON O.","address":"LUNOCAN, MANOLO FORTICH","license_no":"M02-20-016431","license_expiry":"34/10/17","or_cr_name":"SAME","plate_number":"J7844S","make":"RUSI","contact_no":"","remarks":"RENEWED","business_permit_no":"457?","association":"LHODA- (Lunocan Habal-Habal Operators Drivers Association)"}];

function normalizeRole(role) {
  return ['commuter','rider','admin','responder'].includes(role) ? role : 'commuter';
}

function slug(v){return String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50);}
function deterministicMfrtaToken(s,idx=0){
  const raw=`MFRTA|${idx}|${s.no||''}|${s.name||''}|${s.plate_number||''}|${s.business_permit_no||''}|${s.association||''}`;
  let h=2166136261; for(let i=0;i<raw.length;i++){h^=raw.charCodeAt(i);h=Math.imul(h,16777619);} return `mfrta-${(h>>>0).toString(16).padStart(8,'0')}-${String(idx+1).padStart(4,'0')}`;
}
function riderRecordStatus(r){return String(r.record_status||'Active').toLowerCase()==='archived'?'Archived':'Active';}
function isRiderVisible(r){return riderRecordStatus(r)==='Active';}
function saveRiderOverride(r,patch){const all=read('geofare.rider.overrides',{});all[String(r.id)]={...(all[String(r.id)]||{}),...patch};write('geofare.rider.overrides',all);}
function ensureRiderPublicIdentity(r){
  if(r.qr_token&&r.public_id)return r;
  const identity={
    public_id:r.public_id||(r.source_index!=null?`GF-MFRTA-${String(Number(r.source_index)+1).padStart(4,'0')}`:`GF-RDR-${String((r.id||crypto.randomUUID()).replace(/[^a-z0-9]/gi,'').slice(-8)).toUpperCase()}`),
    qr_token:r.qr_token||(r.source_index!=null?deterministicMfrtaToken({no:r.source_no,name:mergedRiderName(r),plate_number:r.plate_number,business_permit_no:r.business_permit_reference,association:r.ally_group},Number(r.source_index)):crypto.randomUUID())
  };
  saveRiderOverride(r,identity);Object.assign(r,identity);return r;
}
function riderQrUrl(r){ensureRiderPublicIdentity(r);const u=new URL(window.location.href);u.searchParams.set('rider',r.qr_token);return u.toString();}
function findRider(id){return (state.riders||[]).find(r=>String(r.id)===String(id));}
function refreshRiderViews(){renderRegisteredRiders();renderRiders();renderRatings();renderAdmin();}

function riderSourceKey(r) {
  return [r.name,r.plate_number,r.business_permit_no,r.association].map(v=>String(v||'').trim().toLowerCase()).join('|');
}

function mergedRiderName(r) {
  return r.profile?.full_name || r.public_name || r.full_name || r.name || 'Unnamed Rider';
}

function riderField(r, source, key) {
  if (source) return r[key] ?? '';
  const map={association:'ally_group',business_permit_no:'business_permit_reference',plate_number:'plate_number',
    name:'full_name',address:'address',license_no:'license_no',license_expiry:'license_expiry',
    or_cr_name:'or_cr_name',make:'make',contact_no:'contact_no',remarks:'remarks'};
  return r[map[key]] ?? r[key] ?? '';
}

function fillSelect(id, values, firstLabel) {
  const el=$(id); if(!el)return;
  const current=el.value;
  el.innerHTML=`<option value="">${esc(firstLabel)}</option>`+
    [...new Set(values.filter(Boolean).map(v=>String(v)))].sort((a,b)=>a.localeCompare(b)).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  if([...el.options].some(o=>o.value===current))el.value=current;
}

function adminRiderRows() {
  const q=($('admin-rider-search')?.value||'').trim().toLowerCase(); const group=$('admin-rider-group')?.value||''; const status=$('admin-rider-status')?.value||''; const make=$('admin-rider-make')?.value||'';
  return (state.riders||[]).filter(r=>{
    const hay=[mergedRiderName(r),r.public_id,r.plate_number,r.business_permit_reference,r.ally_group,r.make].join(' ').toLowerCase();
    return (!q||hay.includes(q))&&(!group||String(r.ally_group||'')===group)&&(!status||String(r.verification_status||'Pending')===status)&&(!make||String(r.make||'')===make);
  }).sort((a,b)=>String(a.public_id||a.source_no||a.id).localeCompare(String(b.public_id||b.source_no||b.id),undefined,{numeric:true}));
}
function renderRegisteredRiders(){
  if(state.role!=='admin')return;
  const all=state.riders||[];
  const rows=adminRiderRows();
  fillSelect('admin-rider-group',all.map(r=>r.ally_group||''),'All associations');
  fillSelect('admin-rider-make',all.map(r=>r.make||''),'All makes');

  const target=$('registered-riders-content');
  if(!target)return;

  if(!rows.length){
    target.innerHTML='<div class="empty-state">No rider records match the current filters.</div>';
  }else{
    const stats=`<div class="qr-admin-bar">
      <span><strong>${all.length}</strong> registered records · <strong>${all.filter(r=>isRiderVisible(r)).length}</strong> active · <strong>${all.filter(r=>(r.verification_status||'')==='Verified').length}</strong> verified</span>
      <span class="small-note">Desktop: scroll horizontally for all fields. Mobile: use rider cards and visible actions below.</span>
    </div>`;

    const table=`<div class="table-scroll"><table class="rider-source-table">
      <thead><tr><th>No.</th><th>Rider ID</th><th>Name</th><th>Account</th><th>Association</th><th>Address</th><th>License</th><th>Expiry</th><th>OR/CR</th><th>Plate</th><th>Make</th><th>Contact</th><th>Permit</th><th>Verification</th><th>Record</th><th>Actions</th></tr></thead>
      <tbody>${rows.map((r,i)=>{
        ensureRiderPublicIdentity(r);
        const linked=!!r.profile_id||!!r.profile;
        return `<tr>
          <td>${esc(r.source_no||r.no||i+1)}</td>
          <td><strong>${esc(r.public_id)}</strong></td>
          <td>${esc(mergedRiderName(r))}</td>
          <td>${linked?'<span class="status-badge status-verified">Linked account</span>':'<span class="status-badge status-pending">No account</span>'}</td>
          <td>${esc(r.ally_group||'')}</td><td>${esc(r.address||'')}</td><td>${esc(r.license_no||'')}</td><td>${esc(r.license_expiry||'')}</td><td>${esc(r.or_cr_name||'')}</td><td>${esc(r.plate_number||'')}</td><td>${esc(r.make||'')}</td><td>${esc(r.contact_no||r.contact_number||'')}</td><td>${esc(r.business_permit_reference||r.business_permit_no||'')}</td>
          <td><span class="status-badge ${statusClass(r.verification_status||'Pending')}">${esc(r.verification_status||'Pending')}</span></td>
          <td><span class="status-badge ${riderRecordStatus(r)==='Active'?'status-active':'status-rejected'}">${riderRecordStatus(r)}</span></td>
          <td class="table-actions">
            <button class="btn btn-secondary btn-sm admin-view-rider" data-id="${esc(r.id)}">View</button>
            <button class="btn btn-primary btn-sm admin-qr-rider" data-id="${esc(r.id)}">QR</button>
            <button class="btn btn-secondary btn-sm admin-edit-rider" data-id="${esc(r.id)}">Edit</button>
            <button class="btn btn-primary btn-sm admin-verify-rider" data-id="${esc(r.id)}" ${r.verification_status==='Verified'?'disabled':''}>Verify</button>
            <button class="btn btn-danger btn-sm admin-reject-rider" data-id="${esc(r.id)}" ${r.verification_status==='Rejected'?'disabled':''}>Reject</button>
            <button class="btn ${riderRecordStatus(r)==='Active'?'btn-danger':'btn-primary'} btn-sm admin-archive-rider" data-id="${esc(r.id)}">${riderRecordStatus(r)==='Active'?'Archive':'Restore'}</button>
          </td>
        </tr>`;
      }).join('')}</tbody>
    </table></div>`;

    const mobile=`<div class="rider-mobile-list">${rows.map((r,i)=>{
      ensureRiderPublicIdentity(r);
      const linked=!!r.profile_id||!!r.profile;
      const verification=r.verification_status||'Pending';
      const record=riderRecordStatus(r);
      return `<article class="rider-mobile-card">
        <div class="rider-mobile-head">
          <div>
            <div class="rider-mobile-name">${esc(mergedRiderName(r))}</div>
            <div class="rider-mobile-id">${esc(r.public_id||'—')} · Record #${esc(r.source_no||r.no||i+1)}</div>
          </div>
          <span class="status-badge ${statusClass(verification)}">${esc(verification)}</span>
        </div>
        <div class="rider-mobile-meta">
          <div class="rider-mobile-field"><small>Plate</small><strong>${esc(r.plate_number||'—')}</strong></div>
          <div class="rider-mobile-field"><small>Association</small><strong>${esc(r.ally_group||'—')}</strong></div>
          <div class="rider-mobile-field"><small>Make</small><strong>${esc(r.make||'—')}</strong></div>
          <div class="rider-mobile-field"><small>Account</small><strong>${linked?'Linked account':'No account'}</strong></div>
          <div class="rider-mobile-field"><small>Permit</small><strong>${esc(r.business_permit_reference||r.business_permit_no||'—')}</strong></div>
          <div class="rider-mobile-field"><small>Record</small><strong>${esc(record)}</strong></div>
        </div>
        <div class="rider-mobile-actions">
          <button class="btn btn-secondary btn-sm admin-view-rider" data-id="${esc(r.id)}">View</button>
          <button class="btn btn-primary btn-sm admin-qr-rider" data-id="${esc(r.id)}">Generate QR</button>
          <button class="btn btn-secondary btn-sm admin-edit-rider" data-id="${esc(r.id)}">Edit</button>
          <button class="btn btn-primary btn-sm admin-verify-rider" data-id="${esc(r.id)}" ${verification==='Verified'?'disabled':''}>Verify</button>
          <button class="btn btn-danger btn-sm admin-reject-rider" data-id="${esc(r.id)}" ${verification==='Rejected'?'disabled':''}>Reject</button>
          <button class="btn ${record==='Active'?'btn-danger':'btn-primary'} btn-sm admin-archive-rider" data-id="${esc(r.id)}">${record==='Active'?'Archive':'Restore'}</button>
        </div>
      </article>`;
    }).join('')}</div>`;

    target.innerHTML=stats+table+mobile;
  }

  document.querySelectorAll('.admin-view-rider').forEach(b=>b.onclick=()=>openPublicRiderProfile(b.dataset.id));
  document.querySelectorAll('.admin-edit-rider').forEach(b=>b.onclick=()=>openRiderEdit(b.dataset.id));
  document.querySelectorAll('.admin-archive-rider').forEach(b=>b.onclick=()=>toggleRiderArchive(b.dataset.id));
  document.querySelectorAll('.admin-qr-rider').forEach(b=>b.onclick=()=>openAdminRiderQR(b.dataset.id));
  document.querySelectorAll('.admin-verify-rider').forEach(b=>b.onclick=()=>setRiderVerification(b.dataset.id,'Verified'));
  document.querySelectorAll('.admin-reject-rider').forEach(b=>b.onclick=()=>setRiderVerification(b.dataset.id,'Rejected'));
}

function openRiderEdit(id){if(state.role!=='admin')return;const r=findRider(id);if(!r)return;ensureRiderPublicIdentity(r);$('rider-edit-title').textContent='Edit Registered Rider';$('edit-rider-id').value=r.id;$('edit-rider-name').value=mergedRiderName(r);$('edit-rider-group').value=r.ally_group||'';$('edit-rider-address').value=r.address||'';$('edit-rider-license').value=r.license_no||'';$('edit-rider-expiry').value=r.license_expiry||'';$('edit-rider-orcr').value=r.or_cr_name||'';$('edit-rider-plate').value=r.plate_number||'';$('edit-rider-make').value=r.make||'';$('edit-rider-contact').value=r.contact_no||r.contact_number||'';$('edit-rider-permit').value=r.business_permit_reference||r.business_permit_no||'';$('edit-rider-status').value=r.verification_status||'Pending';$('edit-rider-record-status').value=riderRecordStatus(r);$('edit-rider-remarks').value=r.remarks||'';$('rider-edit-modal').classList.add('active');}
function closeRiderEdit(){$('rider-edit-modal')?.classList.remove('active');}
async function saveRiderRecord(e){
  e.preventDefault(); if(state.role!=='admin')return;
  const id=$('edit-rider-id').value.trim(); const existing=id?findRider(id):null; const now=new Date().toISOString();
  const patch={full_name:$('edit-rider-name').value.trim(),public_name:$('edit-rider-name').value.trim(),ally_group:$('edit-rider-group').value.trim(),address:$('edit-rider-address').value.trim(),license_no:$('edit-rider-license').value.trim(),license_expiry:$('edit-rider-expiry').value.trim(),or_cr_name:$('edit-rider-orcr').value.trim(),plate_number:$('edit-rider-plate').value.trim(),make:$('edit-rider-make').value.trim(),contact_no:$('edit-rider-contact').value.trim(),business_permit_reference:$('edit-rider-permit').value.trim(),verification_status:$('edit-rider-status').value,record_status:$('edit-rider-record-status').value,remarks:$('edit-rider-remarks').value.trim(),updated_at:now};
  if(!patch.full_name)return toast('Rider name is required.','error');
  setBusy(true,existing?'Saving rider record…':'Creating rider record…');
  try{
    if(existing){
      let persisted=false;
      if(usingSupabase()&&!existing.source_record&&!existing.account_only){
        const result=await supabaseClient.from('rider_profiles').update(patch).eq('id',existing.id);
        if(!result.error)persisted=true; else console.warn('Rider update fallback:',result.error.message);
      }
      saveRiderOverride(existing,patch);Object.assign(existing,patch);
      await addAudit('Admin updated registered rider',existing.id,{public_id:existing.public_id,persisted});
      await loadData();
      closeRiderEdit();refreshRiderViews();toast(persisted||!usingSupabase()?'Registered rider updated successfully.':'Rider updated locally; database policy/schema rejected the update.','success');
    }else{
      const newId='local-rider-'+crypto.randomUUID(); const r={id:newId,source_record:false,account_only:false,...patch,verification_status:patch.verification_status||'Pending',record_status:patch.record_status||'Active',profile:null}; ensureRiderPublicIdentity(r);
      let persisted=false;
      if(usingSupabase()){
        const result=await supabaseClient.from('rider_profiles').insert({...patch,public_id:r.public_id,qr_token:r.qr_token}).select('*').maybeSingle();
        if(!result.error&&result.data){Object.assign(r,result.data);persisted=true;}
        else if(result.error)console.warn('Rider create fallback:',result.error.message);
      }
      if(!persisted){const a=read(STORAGE.riders,[]);a.unshift(r);write(STORAGE.riders,a);}
      state.riders=[r,...(state.riders||[])];
      await addAudit('Admin created registered rider',r.id,{public_id:r.public_id,persisted});
      closeRiderEdit();refreshRiderViews();toast(persisted||!usingSupabase()?'Registered rider created successfully.':'Rider created locally; database policy/schema rejected the insert.','success');
    }
  }catch(err){console.error('Rider CRUD:',err);toast('The rider record could not be completed. Existing data was not deleted.','error');}
  finally{setBusy(false);}
}
async function toggleRiderArchive(id){
  const r=findRider(id); if(!r)return;
  const next=riderRecordStatus(r)==='Active'?'Archived':'Active';
  if(next==='Archived'&&!confirm(`Archive ${mergedRiderName(r)}? Historical ratings and reports will remain.`))return;
  const patch={record_status:next,updated_at:new Date().toISOString()};
  try{
    let persisted=false;
    if(usingSupabase()&&!r.source_record&&!r.account_only){const result=await supabaseClient.from('rider_profiles').update(patch).eq('id',r.id);if(!result.error)persisted=true;else console.warn('Archive fallback:',result.error.message);}
    saveRiderOverride(r,patch);Object.assign(r,patch);await addAudit(`Admin ${next==='Archived'?'archived':'restored'} rider`,r.id,{persisted});await loadData();refreshRiderViews();toast(persisted||!usingSupabase()?`Rider ${next==='Archived'?'archived':'restored'}.`:`Rider ${next==='Archived'?'archived':'restored'} locally; database policy rejected the update.`,'success');
  }catch(e){console.error(e);toast('Rider record could not be updated. Existing data was not deleted.','error');}
}
function openAdminRiderQR(id){const r=findRider(id);if(!r)return;ensureRiderPublicIdentity(r);$('admin-qr-modal').classList.add('active');$('admin-qr-search').value=mergedRiderName(r);renderAdminQRDirectory(id);}
function renderAdminQRDirectory(focusId=''){if(state.role!=='admin')return;const q=($('admin-qr-search')?.value||'').trim().toLowerCase();const rows=(state.riders||[]).filter(r=>isRiderVisible(r)).filter(r=>!q||[mergedRiderName(r),r.public_id,r.plate_number,r.ally_group].join(' ').toLowerCase().includes(q)).sort((a,b)=>String(a.public_id||'').localeCompare(String(b.public_id||''),undefined,{numeric:true}));const target=$('admin-qr-directory');if(!target)return;target.innerHTML=rows.length?rows.map(r=>{ensureRiderPublicIdentity(r);return `<article class="qr-directory-card" data-rider="${esc(r.id)}"><div class="qr-preview" id="qr-admin-${esc(r.id)}"></div><div class="qr-directory-meta"><strong>${esc(mergedRiderName(r))}</strong><br>${esc(r.public_id)} · Plate ${esc(r.plate_number||'—')}<br>${esc(r.ally_group||'')}</div><div class="qr-directory-actions"><button class="btn btn-primary btn-sm qr-save-one" data-id="${esc(r.id)}">Save</button><button class="btn btn-secondary btn-sm qr-copy-one" data-id="${esc(r.id)}">Copy Link</button></div></article>`;}).join(''):'<div class="empty-state" style="grid-column:1/-1">No active riders match this search.</div>';rows.forEach(r=>{const box=$(`qr-admin-${r.id}`);if(box&&window.QRCode)new QRCode(box,{text:riderQrUrl(r),width:150,height:150,correctLevel:QRCode.CorrectLevel.H});});document.querySelectorAll('.qr-save-one').forEach(b=>b.onclick=()=>saveAdminQR(b.dataset.id));document.querySelectorAll('.qr-copy-one').forEach(b=>b.onclick=()=>copyText(riderQrUrl(findRider(b.dataset.id))));if(focusId){const el=document.querySelector(`.qr-directory-card[data-rider="${CSS.escape(String(focusId))}"]`);el?.scrollIntoView({behavior:'smooth',block:'nearest'});}}
function saveAdminQR(id){const r=findRider(id);if(!r)return;const box=$(`qr-admin-${r.id}`),canvas=box?.querySelector('canvas'),img=box?.querySelector('img');const href=canvas?.toDataURL('image/png')||img?.src;if(!href){toast('QR is not ready yet.','error');return;}const a=document.createElement('a');a.href=href;a.download=`${r.public_id}-${slug(mergedRiderName(r))}-QR.png`;a.click();toast('QR image saved.','success');}
async function copyText(text){try{await navigator.clipboard.writeText(text);toast('QR profile link copied.','success');}catch{prompt('Copy this QR profile link:',text);}}
function printQRDirectory(){
  if(state.role!=='admin') return;
  const rows=(state.riders||[]).filter(isRiderVisible).sort((a,b)=>String(a.public_id||'').localeCompare(String(b.public_id||''),undefined,{numeric:true}));
  if(!rows.length){toast('No active registered riders are available for the QR directory.','info');return;}
  const cards=rows.map(r=>{
    ensureRiderPublicIdentity(r);
    const box=$(`qr-admin-${r.id}`);
    const canvas=box?.querySelector('canvas');
    const img=box?.querySelector('img');
    const src=canvas?.toDataURL('image/png')||img?.src||'';
    return {r,src};
  });
  const w=window.open('','_blank','width=1100,height=900');
  if(!w){toast('Please allow pop-ups to print the QR directory.','error');return;}
  const html=`<!doctype html><html><head><meta charset="utf-8"><title>GeoFare Rider QR Directory</title><style>
    *{box-sizing:border-box}body{font-family:Arial,sans-serif;margin:24px;color:#172033}h1{margin:0 0 4px;font-size:22px}p{margin:0 0 18px;color:#667085;font-size:12px}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.card{border:1px solid #d9e1ea;border-radius:12px;padding:14px;text-align:center;break-inside:avoid;min-height:255px}.card img{width:150px;height:150px;display:block;margin:8px auto}.id{font-weight:800;font-size:13px}.name{font-weight:700;font-size:12px;margin-top:5px}.meta{font-size:10px;color:#667085;margin-top:4px;line-height:1.4}@media print{body{margin:12mm}.grid{grid-template-columns:repeat(3,1fr)}.card{break-inside:avoid}}

html { min-height:100%; }
body { min-height:100%; }
.app { min-width:0; min-height:100dvh; }
.main { min-width:0; min-height:0; }
.panel { min-width:0; min-height:0; }
.panel.active { min-height:0; }
.panel-header { position:relative; }
.dashboard-wrap,
.management-content,
.matrix-content,
.logs-content,
.report-content,
.about-content {
  min-width:0;
  min-height:0;
  overflow-y:auto;
  overflow-x:hidden;
  -webkit-overflow-scrolling:touch;
  overscroll-behavior:contain;
}
.dashboard-wrap { width:100%; }
.management-content { flex:1; }
.matrix-content { flex:1; width:100%; margin:0 auto; }
.logs-content { flex:1; }
.report-content,.about-content { flex:1; }

.table-wrap,.table-scroll {
  width:100%;
  max-width:100%;
  overflow:auto;
  -webkit-overflow-scrolling:touch;
  overscroll-behavior:contain;
  scrollbar-gutter:stable;
}
.table-scroll { max-height:none; }
.data-table,.rider-source-table { width:max-content; min-width:100%; }
.table-wrap .data-table,.table-scroll .rider-source-table { margin:0; }
.table-actions { min-width:max-content; }
.table-actions .btn { white-space:nowrap; }

#registered-riders-content { min-width:0; }
.rider-mobile-list { display:none; }
.qr-admin-bar {
  display:flex; align-items:center; justify-content:space-between; gap:12px;
  flex-wrap:wrap; margin-bottom:12px; padding:10px 12px;
  background:var(--surface2); border:1px solid var(--border); border-radius:10px;
}
.qr-directory {
  display:grid;
  grid-template-columns:repeat(auto-fill,minmax(240px,1fr));
  gap:14px;
  max-height:calc(90vh - 150px);
  overflow:auto;
  padding:4px;
  -webkit-overflow-scrolling:touch;
}
.qr-directory-card {
  min-width:0; background:var(--surface); border:1px solid var(--border);
  border-radius:14px; padding:14px; display:flex; flex-direction:column;
  gap:10px; box-shadow:var(--shadow);
}
.qr-preview { width:170px; min-height:170px; margin:0 auto; display:flex; align-items:center; justify-content:center; }
.qr-preview canvas,.qr-preview img { max-width:100%; height:auto; }
.qr-directory-meta { min-width:0; overflow-wrap:anywhere; line-height:1.5; }
.qr-directory-actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; }

.profile-modal,.user-edit-modal,.scan-modal {
  overflow:auto;
  -webkit-overflow-scrolling:touch;
  align-items:flex-start;
  padding:clamp(12px,3vw,24px);
}
.profile-modal-card,.user-edit-card,.scan-card {
  width:min(760px,100%);
  max-height:calc(100dvh - 24px);
  overflow:auto;
  -webkit-overflow-scrolling:touch;
  margin:auto;
}

.toast-wrap {
  max-width:min(420px,calc(100vw - 28px));
  pointer-events:none;
}
.toast { max-width:100%; overflow-wrap:anywhere; }

.data-card,.form-card,.stat-card,.kpi,.hero-card,.hero-stat,
.monitor-row,.account-event,.log-card,.report-card { min-width:0; }
.card-title,.muted,.small-note,.monitor-main,.log-body,.rp-val { overflow-wrap:anywhere; }

@media (max-width:768px) {
  .panel-header { flex:none; }
  .dashboard-wrap,.management-content,.matrix-content,.logs-content,.report-content,.about-content {
    padding-left:16px; padding-right:16px;
    padding-bottom:max(20px,env(safe-area-inset-bottom));
  }
  .dashboard-wrap { overflow-y:auto; }
  .management-content { overflow-y:auto; }
  .toolbar-row { align-items:stretch; }
  .toolbar-row .form-input,.toolbar-row .form-select { min-width:0; width:100%; }
  .toolbar-row .btn { flex:1 1 100%; width:100%; }
  .card-grid,.dashboard-grid,.hero-grid { grid-template-columns:1fr; }
  .stats-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .admin-grid { grid-template-columns:1fr; }

  #registered-riders-content > .table-scroll { display:none; }
  .rider-mobile-list { display:grid; gap:12px; }
  .rider-mobile-card {
    background:var(--surface); border:1px solid var(--border); border-radius:14px;
    padding:14px; box-shadow:var(--shadow); min-width:0;
  }
  .rider-mobile-head { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
  .rider-mobile-head > div { min-width:0; }
  .rider-mobile-name { font-weight:800; font-size:14px; overflow-wrap:anywhere; }
  .rider-mobile-id { font-size:10.5px; color:var(--text3); margin-top:3px; overflow-wrap:anywhere; }
  .rider-mobile-meta { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; }
  .rider-mobile-field { min-width:0; padding:9px; border:1px solid var(--border); border-radius:9px; background:var(--surface2); }
  .rider-mobile-field small { display:block; font-size:9.5px; color:var(--text3); text-transform:uppercase; letter-spacing:.6px; }
  .rider-mobile-field strong { display:block; margin-top:3px; font-size:11.5px; overflow-wrap:anywhere; }
  .rider-mobile-actions { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; }
  .rider-mobile-actions .btn { width:100%; min-height:44px; white-space:normal; }

  .qr-directory { grid-template-columns:1fr; max-height:calc(100dvh - 150px); }
  .qr-directory-card { padding:12px; }
  .qr-directory-actions { grid-template-columns:1fr 1fr; }

  .profile-modal-card,.user-edit-card,.scan-card { max-height:calc(100dvh - 24px); }

  .toast-wrap {
    left:14px; right:14px; bottom:auto;
    top:74px; max-width:none; align-items:stretch;
    z-index:6000;
  }
  .toast { width:100%; text-align:center; }

  .map-sidebar { overflow:hidden; }
  .map-ctrl-body {
    min-height:0;
    overflow-y:auto;
    overflow-x:hidden;
    padding-bottom:calc(18px + env(safe-area-inset-bottom));
  }
  #fare-result,#fare-actions,#calculate-btn,#save-btn { position:relative; z-index:1; }
  #mobile-fare-float { z-index:25; bottom:268px; }
}

@media (max-width:520px) {
  .stats-grid { grid-template-columns:1fr 1fr; }
  .rider-mobile-meta { grid-template-columns:1fr; }
  .qr-directory-actions { grid-template-columns:1fr; }
  .hero-card,.hero-stat,.form-card,.data-card { padding:14px; }
  .topbar-title strong { font-size:15px; }
}

@media (max-width:380px) {
  .dashboard-wrap,.management-content,.matrix-content,.logs-content,.report-content,.about-content { padding-left:12px; padding-right:12px; }
  .stats-grid { grid-template-columns:1fr; }
  .rider-mobile-actions { grid-template-columns:1fr; }
  .toast-wrap { top:70px; left:10px; right:10px; }
}

button,.btn,input,select,textarea { touch-action:manipulation; }
button:disabled,.btn:disabled { cursor:not-allowed; opacity:.55; transform:none!important; }

@media (min-width:769px){
  .main{min-height:0;overflow:hidden;}
  .panel:not(#panel-map){overflow:auto!important;display:none;}
  .panel:not(#panel-map).active{display:flex;flex-direction:column;overflow-y:auto!important;overflow-x:hidden!important;}
  .panel:not(#panel-map).active > .panel-header{flex:0 0 auto;}
  .panel:not(#panel-map).active > .dashboard-wrap,
  .panel:not(#panel-map).active > .management-content,
  .panel:not(#panel-map).active > .matrix-content,
  .panel:not(#panel-map).active > .logs-content,
  .panel:not(#panel-map).active > .report-content,
  .panel:not(#panel-map).active > .about-content{flex:0 0 auto;min-height:0;overflow:visible!important;}
  .panel:not(#panel-map).active > .dashboard-wrap > *,
  .panel:not(#panel-map).active > .management-content > *{min-width:0;}
  .table-wrap,.table-scroll{overflow:auto!important;max-width:100%;}
}
@media (max-width:768px){
  .panel:not(#panel-map).active{overflow:hidden!important;}
  .panel:not(#panel-map).active > .dashboard-wrap,
  .panel:not(#panel-map).active > .management-content,
  .panel:not(#panel-map).active > .matrix-content,
  .panel:not(#panel-map).active > .logs-content,
  .panel:not(#panel-map).active > .report-content,
  .panel:not(#panel-map).active > .about-content{overflow-y:auto!important;overflow-x:hidden!important;flex:1 1 auto;}
}
</style></head><body><h1>GeoFare — Registered Rider QR Directory</h1><p>Registered rider QR directory · Generated ${esc(nowPH())}</p><div class="grid">${cards.map(({r,src})=>`<article class="card"><div class="id">${esc(r.public_id)}</div><div class="name">${esc(mergedRiderName(r))}</div><div class="meta">Plate: ${esc(r.plate_number||'Not provided')}<br>${esc(r.ally_group||'')}</div>${src?`<img src="${src}" alt="QR for ${esc(r.public_id)}">`:'<div style="padding:65px 0;color:#999;font-size:11px">QR unavailable</div>'}</article>`).join('')}</div>

</body>`;
  w.document.open();w.document.write(html);w.document.close();
  setTimeout(()=>{try{w.focus();w.print();}catch(_){}},500);
}

async function importMFRTARecords(){ toast('Manual import is disabled. MFRTA records are loaded automatically.','info'); }
async function generateRiderQR(rider){const host=$('rider-qr-content');if(!host)return;if(!rider||riderRecordStatus(rider)==='Archived'){host.innerHTML='<div class="muted">QR unavailable for archived rider records.</div>';return;}ensureRiderPublicIdentity(rider);const url=riderQrUrl(rider);host.innerHTML=`<div class="qr-card"><div class="qr-box" id="rider-qr-box"></div><div><div class="card-title">${esc(mergedRiderName(rider))}</div><div class="muted">${esc(rider.public_id)} · Unique rider QR</div><button class="btn btn-secondary btn-sm" id="download-rider-qr" type="button" style="margin-top:12px">Save QR Image</button></div></div>`;if(window.QRCode)new QRCode($('rider-qr-box'),{text:url,width:170,height:170,correctLevel:QRCode.CorrectLevel.H});$('download-rider-qr')?.addEventListener('click',()=>{const c=$('rider-qr-box')?.querySelector('canvas'),i=$('rider-qr-box')?.querySelector('img');const href=c?.toDataURL('image/png')||i?.src;if(href){const a=document.createElement('a');a.href=href;a.download=`${rider.public_id}-QR.png`;a.click();}});}
function publicRiderData(r){const rating=riderAverageRating(r.id)||'—';return [['Rider Name',mergedRiderName(r)],['Public Rider ID',r.public_id||''],['Association / Group',r.ally_group||''],['Plate Number',r.plate_number||''],['Make',r.make||''],['Business Permit No.',r.business_permit_reference||''],['Verification Status','Verified'],['Average Rating',rating]];}
function openPublicRiderProfile(idOrToken){const r=(state.riders||[]).find(x=>String(x.id)===String(idOrToken)||String(x.qr_token)===String(idOrToken)||String(x.public_id)===String(idOrToken));if(!r||(r.verification_status||r.status)!=='Verified'){toast('Verified rider profile not found.','error');return;}state.publicRider=r;$('public-rider-title').textContent=mergedRiderName(r);$('public-rider-subtitle').textContent=`${r.ally_group||'MFRTA registered rider'} · ${r.plate_number||'No plate recorded'}`;$('public-rider-details').innerHTML=`<div class="public-rider-grid">${publicRiderData(r).map(([k,v])=>`<div class="public-rider-field"><small>${esc(k)}</small><strong>${esc(v||'Not provided')}</strong></div>`).join('')}</div><div class="qr-status">This is the rider profile linked to this unique GeoFare QR code. Public profile does not expose the rider's password or account email.</div>`;$('rider-profile-modal').classList.add('active');$('public-rate-btn').onclick=()=>{$('rider-profile-modal').classList.remove('active');if(state.role!=='commuter'){toast('Sign in with a commuter account to rate this rider.','info');return;}showPanel('ratings');const sel=$('rating-rider');if(sel)sel.value=r.id;};$('public-report-btn').onclick=()=>{$('rider-profile-modal').classList.remove('active');if(state.role!=='commuter'){toast('Sign in with a commuter account to report this rider.','info');return;}showPanel('report');setTimeout(()=>{selectReportRider(r.id);const plate=$('rpt-plate');if(plate)plate.value=r.plate_number||'';},0);};}

async function loadQRFromURL(){const token=new URLSearchParams(window.location.search).get('rider');if(!token)return;const local=(state.riders||[]).find(r=>String(r.qr_token)===String(token));if(local&&isRiderVisible(local)&&(local.verification_status||'')==='Verified'){openPublicRiderProfile(local.id);return;}try{if(!usingSupabase())return;const {data,error}=await supabaseClient.from('rider_profiles').select('*').eq('qr_token',token).eq('verification_status','Verified').maybeSingle();if(error)throw error;if(data){state.riders=[...(state.riders||[]).filter(x=>String(x.id)!==String(data.id)),data];openPublicRiderProfile(data.id);}else toast('This QR code does not point to a verified GeoFare rider.','error');}catch(e){console.error(e);toast('The rider profile could not be loaded.','error');}}
function extractRiderToken(value){const raw=String(value||'').trim();if(!raw)return '';try{const u=new URL(raw,window.location.href);return u.searchParams.get('rider')||raw;}catch{return raw;}}
async function resolvePublicRider(token){const t=extractRiderToken(token);if(!t)return toast('No QR profile token was provided.','error');const local=(state.riders||[]).find(r=>String(r.qr_token)===String(t));if(local&&isRiderVisible(local)&&(local.verification_status||'')==='Verified'){openPublicRiderProfile(local.id);return;}try{if(usingSupabase()){const {data,error}=await supabaseClient.from('rider_profiles').select('*').eq('qr_token',t).eq('verification_status','Verified').maybeSingle();if(error)throw error;if(data){state.riders=[...(state.riders||[]).filter(x=>String(x.id)!==String(data.id)),data];openPublicRiderProfile(data.id);return;}}toast('This QR code does not point to a verified GeoFare rider.','error');}catch(e){console.error(e);toast('The rider profile could not be loaded.','error');}}
async function stopQRScanner(){if(qrScanner){try{await qrScanner.stop();}catch(_){}try{await qrScanner.clear();}catch(_){}qrScanner=null;}$('qr-scan-modal')?.classList.remove('active');}
async function startQRScanner(){if(state.role!=='commuter'){toast('Only commuter accounts can scan and rate/report riders.','error');return;}$('qr-scan-modal')?.classList.add('active');if(typeof Html5Qrcode==='undefined'){toast('Camera scanner library is unavailable. Paste the QR URL/token instead.','error');return;}try{qrScanner=new Html5Qrcode('qr-reader');await qrScanner.start({facingMode:'environment'},{fps:10,qrbox:{width:240,height:240}},async decoded=>{await stopQRScanner();await resolvePublicRider(decoded);},()=>{});}catch(e){console.warn('QR scanner:',e);toast('Camera scanning could not start. Check camera permission or use the manual QR field.','error');}}
function bindRiderEnhancements(){['rider-search','rider-search-plate','rider-search-permit','rider-search-group','rider-search-make','rider-search-qr'].forEach(id=>$(id)?.addEventListener('input',renderRiders));$('rider-search-btn')?.addEventListener('click',()=>{const q=$('rider-search-qr')?.value.trim();q?resolvePublicRider(q):renderRiders();});$('scan-rider-qr-btn')?.addEventListener('click',startQRScanner);$('close-qr-scanner')?.addEventListener('click',stopQRScanner);$('qr-manual-open')?.addEventListener('click',async()=>{const value=$('qr-manual-input')?.value.trim();if(value){await stopQRScanner();await resolvePublicRider(value);}});$('qr-scan-modal')?.addEventListener('click',e=>{if(e.target.id==='qr-scan-modal')stopQRScanner();});['admin-rider-search','admin-rider-group','admin-rider-status','admin-rider-make'].forEach(id=>$(id)?.addEventListener('input',renderRegisteredRiders));$('admin-rider-refresh')?.addEventListener('click',async()=>{await loadData();renderRegisteredRiders();});$('open-qr-directory')?.addEventListener('click',()=>{if(state.role==='admin'){$('admin-qr-modal').classList.add('active');$('admin-qr-search').value='';renderAdminQRDirectory();}});$('close-admin-qr')?.addEventListener('click',()=>$('admin-qr-modal').classList.remove('active'));$('admin-qr-modal')?.addEventListener('click',e=>{if(e.target.id==='admin-qr-modal')e.currentTarget.classList.remove('active')});$('admin-qr-search')?.addEventListener('input',()=>renderAdminQRDirectory());$('generate-all-qr')?.addEventListener('click',async()=>{const rows=(state.riders||[]).filter(isRiderVisible);setBusy(true,'Generating rider QR identities…');let saved=0;try{for(const r of rows){ensureRiderPublicIdentity(r);if(usingSupabase()&&!r.source_record&&!r.account_only){const result=await supabaseClient.from('rider_profiles').update({public_id:r.public_id,qr_token:r.qr_token,updated_at:new Date().toISOString()}).eq('id',r.id);if(!result.error)saved++;}}renderAdminQRDirectory();toast(`QR directory prepared for ${rows.length} active riders${usingSupabase()?` (${saved} saved to database)`:''}.`,'success');}finally{setBusy(false);}});
$('admin-add-rider')?.addEventListener('click',()=>{if(state.role!=='admin')return;$('rider-edit-form')?.reset();$('edit-rider-id').value='';$('edit-rider-status').value='Pending';$('edit-rider-record-status').value='Active';$('rider-edit-title').textContent='Add Registered Rider';$('rider-edit-modal').classList.add('active');});$('print-qr-directory')?.addEventListener('click',printQRDirectory);$('close-rider-profile')?.addEventListener('click',()=>$('rider-profile-modal').classList.remove('active'));$('rider-profile-modal')?.addEventListener('click',e=>{if(e.target.id==='rider-profile-modal')e.currentTarget.classList.remove('active')});$('close-rider-edit')?.addEventListener('click',closeRiderEdit);$('cancel-rider-edit')?.addEventListener('click',closeRiderEdit);$('rider-edit-modal')?.addEventListener('click',e=>{if(e.target.id==='rider-edit-modal')closeRiderEdit();});$('rider-edit-form')?.addEventListener('submit',saveRiderRecord);}

async function createMFRTAAdminAccount(){
  if(!usingSupabase()) throw new Error('Supabase is not configured.');
  const {data,error}=await supabaseClient.auth.signUp({
    email:MFRTA_ADMIN_EMAIL,password:MFRTA_ADMIN_PASSWORD,
    options:{data:{full_name:'MFRTA Administrator',role:'admin'}}
  });
  if(error && !/already registered|already exists/i.test(error.message||'')) throw error;
  return data?.user||null;
}

function startAdminRefresh(){clearInterval(adminRefreshTimer);if(state.role!=='admin')return;adminRefreshTimer=setInterval(async()=>{try{await loadData();renderAdmin();if(state.currentPanel==='users')renderUsers();if(state.currentPanel==='audit')renderAudit();}catch(e){console.warn('Admin refresh:',e);}},15000);}

function refreshVisiblePanel(){
  const p=state.currentPanel;
  try{
    if(p==='admin')renderAdmin();
    else if(p==='registered-riders')renderRegisteredRiders();
    else if(p==='riders')renderRiders();
    else if(p==='ratings')renderRatings();
    else if(p==='reports')renderReports();
    else if(p==='safety')renderSafety();
    else if(p==='responder')renderResponder();
    else if(p==='route-records')renderRouteRecords();
    else if(p==='users')renderUsers();
    else if(p==='audit')renderAudit();
    else if(p==='logs')renderLogs();
    else if(p==='matrix')renderMatrix();
    else if(p==='profile')renderProfile();
    else if(p==='commuter-dashboard')renderCommuterDashboard();
    else if(p==='rider-dashboard')renderRiderDashboard();
  }catch(err){console.error('GeoFare panel refresh:',err);}
}
function enforcePanelScroll(){
  document.querySelectorAll('.panel').forEach(panel=>{
    if(panel.id==='panel-map')return;
    panel.style.minHeight='0';
    panel.style.overflowY='auto';
    panel.style.overflowX='hidden';
  });
}
function showCurrentPanelScroll(){
  enforcePanelScroll();
  requestAnimationFrame(()=>enforcePanelScroll());
}
window.addEventListener('resize',()=>{
  showCurrentPanelScroll();
  if(state.currentPanel==='map' && typeof map!=='undefined')setTimeout(()=>map.invalidateSize(),100);
});
window.addEventListener('load',showCurrentPanelScroll);

document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return;
  ['admin-qr-modal','rider-profile-modal','rider-edit-modal','user-edit-modal','qr-scan-modal'].forEach(id=>$(id)?.classList.remove('active'));
  if(typeof stopQRScanner==='function' && qrScanner)stopQRScanner();
});

setupAuthUI();bindMisc();bindRiderEnhancements();bindReportForm();setMode('pickup');renderMatrix();
restoreSession().then(()=>loadQRFromURL()).catch(err=>{
  console.error(err);
  $('auth-screen').classList.remove('hidden');
  authMessage('Unable to initialize GeoFare.');
});
