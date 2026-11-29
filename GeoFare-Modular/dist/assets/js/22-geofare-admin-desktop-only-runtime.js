(function(){
  'use strict';
  var root=document.documentElement;
  var mq=window.matchMedia('(max-width:1024px)');
  function isAdmin(){
    try{return typeof state!=='undefined'&&!!state&&state.role==='admin';}catch(e){return false;}
  }
  function sync(){
    var admin=isAdmin();
    if(root.classList.contains('gf-admin-desktop-guard')!==admin)root.classList.toggle('gf-admin-desktop-guard',admin);
    if(admin&&mq.matches&&typeof closeSidebar==='function'){
      var sb=document.getElementById('sidebar');
      if(sb&&sb.classList.contains('active')){try{closeSidebar();}catch(e){}}
    }
  }
  var btn=document.getElementById('gf-admin-desktop-only-logout');
  if(btn)btn.addEventListener('click',function(){if(typeof logout==='function')logout();});
  var appEl=document.getElementById('app');
  if(appEl&&window.MutationObserver)new MutationObserver(sync).observe(appEl,{attributes:true,attributeFilter:['style','class']});
  if(mq.addEventListener)mq.addEventListener('change',sync);else if(mq.addListener)mq.addListener(sync);
  window.addEventListener('resize',sync,{passive:true});
  window.addEventListener('orientationchange',sync);
  setInterval(sync,300);
  sync();
})();
