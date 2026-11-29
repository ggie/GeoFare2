(function(){
  'use strict';
  const syncRole=()=>{try{document.documentElement.dataset.role=window.state?.role||'';}catch(_){}};
  syncRole();setInterval(syncRole,1000);
  const panels=['commuter-dashboard','rider-dashboard','map','matrix','riders','ratings','safety','report','reports','logs','profile','about','responder','route-records','admin','registered-riders','fare-admin','users','audit'];
  window.GeoFarePanelRegistry=new Set(panels);
  const oldShow=window.showPanel;
  if(typeof oldShow==='function')window.showPanel=function(panel){if(!window.GeoFarePanelRegistry.has(panel)){console.warn('Invalid panel:',panel);return;}return oldShow(panel);};
  document.addEventListener('click',e=>{const b=e.target.closest('[data-panel]');if(!b)return;const p=b.dataset.panel;if(p&&!window.GeoFarePanelRegistry.has(p)){e.preventDefault();e.stopPropagation();}},true);
})();
