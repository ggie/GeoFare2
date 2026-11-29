(function(){
'use strict';
function syncAdminViewport(){
 var admin=window.state&&window.state.role==='admin';
 document.documentElement.dataset.role=admin?'admin':(window.state&&window.state.role?window.state.role:'');
 if(admin){
  var mobile=window.innerWidth<=1024;
  document.documentElement.classList.toggle('admin-mobile-blocked',mobile);
 }
}
function syncThemeIcon(){
 var b=document.getElementById('theme-toggle');
 if(!b)return;
 var dark=document.documentElement.getAttribute('data-theme')==='dark';
 b.classList.toggle('theme-is-dark',dark);
 b.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
 b.title=dark?'Switch to light mode':'Switch to dark mode';
}
function boostIcons(){
 document.querySelectorAll('.nav-icon').forEach(function(x){x.style.visibility='visible';x.style.opacity='1';});
 document.querySelectorAll('#admin-stats .stat-icon').forEach(function(x){x.style.visibility='visible';x.style.opacity='1';});
}
syncAdminViewport();syncThemeIcon();boostIcons();
window.addEventListener('resize',syncAdminViewport);
setInterval(function(){syncAdminViewport();syncThemeIcon();boostIcons();},500);
})();
