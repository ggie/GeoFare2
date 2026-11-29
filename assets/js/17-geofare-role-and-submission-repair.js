(function(){
  'use strict';
  const byId=id=>document.getElementById(id);
  const norm=value=>{
    const v=String(value==null?'':value).trim().toLowerCase().replace(/[_\s]+/g,'-');
    if(['commuter','passenger'].includes(v)||v.includes('commuter'))return 'commuter';
    if(['rider','driver'].includes(v)||v.includes('rider')||v.includes('driver'))return 'rider';
    if(['admin','administrator','mfrta'].includes(v)||v.includes('admin')||v.includes('mfrta'))return 'admin';
    if(v.includes('responder'))return 'responder';
    return '';
  };
  function getAppState(){
    if(typeof state!=='undefined' && state && typeof state==='object')return state;
    return window.state && typeof window.state==='object' ? window.state : null;
  }
  function resolveRole(){
    const st=getAppState();
    if(!st)return '';
    const uid=String(st.user?.id||'');
    const profileLists=[st.profiles,st.users,st.accounts,st.userProfiles];
    let matching=null;
    for(const list of profileLists){
      if(Array.isArray(list)){
        matching=list.find(p=>String(p?.id||p?.user_id||p?.auth_user_id||'')===uid);
        if(matching)break;
      }
    }
    const candidates=[
      matching?.role,
      st.profile?.role,
      st.user?.app_metadata?.role,
      st.user?.user_metadata?.role,
      st.role
    ];
    for(const candidate of candidates){const role=norm(candidate);if(role)return role;}
    return '';
  }
  window.resolveGeoFareRoleForAction=resolveRole;
  function syncRole(){
    const st=getAppState();
    if(!st?.user)return '';
    const role=resolveRole();
    if(role)st.role=role;
    return role;
  }
  function deny(message){
    if(typeof window.toast==='function')window.toast(message,'error');
  }
  function requireCommuter(){
    const st=getAppState();
    const role=syncRole();
    if(!st?.user){deny('Your GeoFare session could not be detected. Please refresh the page, sign in again, and retry.');return false;}
    if(role!=='commuter'){deny('This action is available to commuter accounts. Please sign in with the commuter account you intend to use.');return false;}
    return true;
  }
  const oldGenerate=window.generateReport;
  if(typeof oldGenerate==='function'){
    window.generateReport=function(){
      if(!requireCommuter())return false;
      return oldGenerate.apply(this,arguments);
    };
  }
  const oldSubmit=window.submitReport;
  if(typeof oldSubmit==='function'){
    window.submitReport=async function(report){
      if(!requireCommuter())return false;
      return oldSubmit.apply(this,arguments);
    };
  }
  const ratingForm=byId('rating-form');
  if(ratingForm){
    ratingForm.addEventListener('submit',function(e){
      if(!requireCommuter()){e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }
  document.addEventListener('click',function(e){
    const target=e.target?.closest?.('#panel-report button.report-generate, #panel-report button[onclick*="generateReport"]');
    if(!target)return;
    if(!requireCommuter()){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  function refreshRole(){
    const role=syncRole();
    if(role==='commuter'){
      if(typeof window.renderNav==='function')window.renderNav();
      if(typeof window.renderRatings==='function')window.renderRatings();
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',refreshRole);
  else refreshRole();
  const authClient=(typeof supabaseClient!=='undefined' && supabaseClient) ? supabaseClient : window.supabaseClient;
  if(authClient?.auth?.onAuthStateChange){
    authClient.auth.onAuthStateChange(()=>setTimeout(refreshRole,0));
  }
  if(typeof window.loadData==='function'){
    const oldLoad=window.loadData;
    window.loadData=async function(){const result=await oldLoad.apply(this,arguments);refreshRole();return result;};
  }
})();
