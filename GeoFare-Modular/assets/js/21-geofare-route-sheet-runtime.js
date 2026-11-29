(function(){
  var mq=window.matchMedia('(max-width:768px)');
  var panel,sheet,head,body,fab,startY=0,dy=0,t0=0,armed=false,drag=false,justDragged=false;
  function setHidden(h){
    sheet.classList.remove('dragging');
    sheet.style.removeProperty('--sheet-y');
    sheet.classList.toggle('sheet-hidden',h);
    panel.classList.toggle('sheet-is-hidden',h);
    sheet.setAttribute('aria-hidden',String(h));
    fab.setAttribute('aria-hidden',String(!h));
  }
  function begin(y,t){
    if(!mq.matches||sheet.classList.contains('sheet-hidden')||t.closest('input,textarea,select'))return;
    armed=!(body.contains(t)&&body.scrollTop>0);
    startY=y;t0=Date.now();dy=0;drag=false;
  }
  function move(y,e){
    if(!armed)return;
    var d=y-startY;
    if(!drag){
      if(d>8){drag=true;sheet.classList.add('dragging');}
      else{if(d<-8)armed=false;return;}
    }
    dy=Math.max(0,d);
    sheet.style.setProperty('--sheet-y',dy+'px');
    if(e.cancelable)e.preventDefault();
  }
  function end(){
    var was=drag;
    armed=false;drag=false;
    if(!was)return;
    justDragged=true;
    setTimeout(function(){justDragged=false;},350);
    setHidden(dy>Math.min(90,sheet.offsetHeight*0.25)||dy/Math.max(1,Date.now()-t0)>0.5);
  }
  function init(){
    panel=document.getElementById('panel-map');
    sheet=document.getElementById('map-sidebar');
    if(!panel||!sheet)return;
    head=sheet.querySelector('.map-ctrl-head');
    body=sheet.querySelector('.map-ctrl-body');
    fab=document.createElement('button');
    fab.type='button';
    fab.id='route-sheet-open';
    fab.className='route-sheet-open';
    fab.title='Show route controls';
    fab.setAttribute('aria-label','Show route controls');
    fab.setAttribute('aria-hidden','true');
    fab.innerHTML='<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg>';
    panel.appendChild(fab);
    fab.addEventListener('click',function(){setHidden(false);});
    sheet.addEventListener('touchstart',function(e){begin(e.touches[0].clientY,e.target);},{passive:true});
    sheet.addEventListener('touchmove',function(e){move(e.touches[0].clientY,e);},{passive:false});
    sheet.addEventListener('touchend',end);
    sheet.addEventListener('touchcancel',end);
    sheet.addEventListener('mousedown',function(e){if(e.button===0)begin(e.clientY,e.target);});
    document.addEventListener('mousemove',function(e){if(armed||drag)move(e.clientY,e);});
    document.addEventListener('mouseup',end);
    sheet.addEventListener('click',function(e){if(justDragged){e.preventDefault();e.stopPropagation();}},true);
    var onChange=function(){if(!mq.matches)setHidden(false);};
    if(mq.addEventListener)mq.addEventListener('change',onChange);else mq.addListener(onChange);
  }
  function syncLogos(){
    var dark=document.documentElement.getAttribute('data-theme')==='dark';
    document.querySelectorAll('#sidebar img[data-light-logo]').forEach(function(img){
      var want=img.dataset.darkLogo;
      if(want&&img.getAttribute('src')!==want)img.setAttribute('src',want);
    });
  }
  function boot(){
    init();
    syncLogos();
    new MutationObserver(syncLogos).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    document.querySelectorAll('#sidebar img[data-light-logo]').forEach(function(img){
      new MutationObserver(syncLogos).observe(img,{attributes:true,attributeFilter:['src']});
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
