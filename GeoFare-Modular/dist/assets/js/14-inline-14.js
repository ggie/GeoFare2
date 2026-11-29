(function(){
  const input=document.getElementById('sos-photo'),openBtn=document.getElementById('sos-camera-open'),modal=document.getElementById('gf-camera-modal'),video=document.getElementById('gf-camera-video'),status=document.getElementById('gf-camera-status'),capture=document.getElementById('gf-camera-capture'),cancel=document.getElementById('gf-camera-cancel');
  if(!input||!openBtn||!modal||!video||!status||!capture||!cancel)return;
  let stream=null;
  const stop=()=>{if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}video.srcObject=null;capture.disabled=true;modal.classList.remove('active');};
  const open=async()=>{modal.classList.add('active');status.textContent='Starting camera…';capture.disabled=true;try{if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access is not supported by this browser. Use HTTPS or localhost and a device with a camera.');stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});video.srcObject=stream;await video.play();status.textContent='Camera ready. Frame the emergency evidence and tap Capture Photo.';capture.disabled=false;}catch(error){status.textContent=error?.name==='NotAllowedError'?'Camera permission was denied. Allow camera access in your browser settings and try again.':(error?.message||'Unable to access the camera.');capture.disabled=true;}};
  openBtn.addEventListener('click',open);
  capture.addEventListener('click',()=>{if(!stream||!video.videoWidth||!video.videoHeight)return;const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const context=canvas.getContext('2d');context.drawImage(video,0,0,canvas.width,canvas.height);canvas.toBlob(blob=>{if(!blob){status.textContent='Could not capture the photo. Please try again.';return;}const file=new File([blob],'geofare-sos-'+Date.now()+'.jpg',{type:'image/jpeg'});const data=new DataTransfer();data.items.add(file);input.files=data.files;input.dispatchEvent(new Event('change',{bubbles:true}));openBtn.textContent='📷 Retake Photo';stop();},'image/jpeg',0.9);});
  cancel.addEventListener('click',stop);
  modal.addEventListener('click',event=>{if(event.target===modal)stop();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&modal.classList.contains('active'))stop();});
})();
