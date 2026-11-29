function gfEnsureRatingStarsFinal(){
  document.querySelectorAll('#rating-form .star-field').forEach(field=>{
    const box=field.querySelector('.star-input');
    const input=field.querySelector('input[type="hidden"]');
    if(!box||!input)return;
    if(box.dataset.gfFinalReady!=='1'){
      box.dataset.gfFinalReady='1';
      box.innerHTML='';
      for(let i=1;i<=5;i++){
        const button=document.createElement('button');
        button.type='button';
        button.className='star';
        button.textContent='★';
        button.setAttribute('aria-label',i+' star'+(i===1?'':'s'));
        button.addEventListener('click',function(ev){
          ev.preventDefault();
          ev.stopPropagation();
          input.value=String(i);
          box.querySelectorAll('.star').forEach((item,index)=>item.classList.toggle('active',index<i));
          box.setAttribute('aria-valuenow',String(i));
          input.dispatchEvent(new Event('input',{bubbles:true}));
          input.dispatchEvent(new Event('change',{bubbles:true}));
        });
        button.addEventListener('mouseenter',()=>box.querySelectorAll('.star').forEach((item,index)=>item.classList.toggle('active',index<i)));
        button.addEventListener('mouseleave',()=>{
          const value=Number(input.value||0);
          box.querySelectorAll('.star').forEach((item,index)=>item.classList.toggle('active',index<value));
        });
        box.appendChild(button);
      }
      box.setAttribute('role','radiogroup');
      box.setAttribute('aria-valuemin','1');
      box.setAttribute('aria-valuemax','5');
    }
    const value=Number(input.value||0);
    box.querySelectorAll('.star').forEach((item,index)=>item.classList.toggle('active',index<value));
  });
}
function gfRefreshRatingUIFinal(){
  const form=document.getElementById('rating-form');
  if(!form)return;
  gfEnsureRatingStarsFinal();
  const rider=document.getElementById('rating-rider');
  if(rider && window.state && window.state.role==='commuter' && rider.options.length<=1 && typeof window.renderRiders==='function'){
    try{window.renderRiders();}catch(_){}
  }
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',()=>setTimeout(gfRefreshRatingUIFinal,50));}else{setTimeout(gfRefreshRatingUIFinal,50);}
const gfRatingFinalPanel=document.getElementById('panel-ratings');
if(gfRatingFinalPanel)new MutationObserver(()=>setTimeout(gfRefreshRatingUIFinal,0)).observe(gfRatingFinalPanel,{childList:true,subtree:true});
