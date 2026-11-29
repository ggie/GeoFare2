(function(){
'use strict';
function initPasswordToggles(){
 document.querySelectorAll('.password-toggle[data-password-target]').forEach(function(btn){
  if(btn.dataset.bound==='1')return;
  btn.dataset.bound='1';
  btn.addEventListener('click',function(){
   var input=document.getElementById(btn.dataset.passwordTarget); if(!input)return;
   var visible=input.type==='text'; input.type=visible?'password':'text';
   btn.classList.toggle('is-visible',!visible);
   btn.setAttribute('aria-label',visible?'Show password':'Hide password');
   btn.title=visible?'Show password':'Hide password';
  });
 });
}
function ensureAdminStatsIcons(){
 if(window.state&&state.role==='admin'){
  var icons=['👥','🧑‍💼','🛵','🛺','✓','⏳','💵','⚠️','🔎','✓','🆘'];
  document.querySelectorAll('#admin-stats .stat-card').forEach(function(card,i){
   var icon=card.querySelector('.stat-icon');
   if(!icon){icon=document.createElement('div');icon.className='stat-icon';card.insertBefore(icon,card.firstChild)}
   if(!icon.textContent.trim())icon.textContent=icons[i]||'📊';
   icon.style.display='flex'; icon.style.visibility='visible'; icon.style.opacity='1';
  });
 }
}
function enforceAdminDesktop(){try{document.documentElement.dataset.role=window.state&&window.state.role?window.state.role:''}catch(e){}}
initPasswordToggles(); enforceAdminDesktop();
setInterval(function(){initPasswordToggles();enforceAdminDesktop();ensureAdminStatsIcons()},500);
window.addEventListener('load',function(){initPasswordToggles();ensureAdminStatsIcons()});
})();
