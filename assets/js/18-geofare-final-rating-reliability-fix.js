(()=>{
  const $gf=id=>document.getElementById(id);
  const gfName=r=>(typeof mergedRiderName==='function'?(mergedRiderName(r)||r?.full_name||r?.name):'')||r?.public_name||r?.full_name||r?.name||'Rider';
  const gfVerified=r=>String(r?.verification_status??r?.verificationStatus??'').trim().toLowerCase()==='verified';
  const gfRatingRiders=()=>{
    const rows=Array.isArray(state?.riders)?state.riders:[];
    return rows.filter(r=>r&&!r.source_record&&!r.account_only&&r.id&&typeof isRiderVisible==='function'&&isRiderVisible(r)&&gfVerified(r));
  };
  function gfFillRatingRiders(){
    const sel=$gf('rating-rider');
    if(!sel)return;
    const prior=String(sel.value||'');
    const rows=gfRatingRiders().sort((a,b)=>gfName(a).localeCompare(gfName(b)));
    sel.innerHTML='<option value="">'+(rows.length?'Select a verified rider':'No verified riders available')+'</option>'+rows.map(r=>'<option value="'+String(r.id).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;')+'">'+String(gfName(r)).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+(r.plate_number?' · '+String(r.plate_number).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'):'')+'</option>').join('');
    if(rows.some(r=>String(r.id)===prior))sel.value=prior;
    sel.disabled=!rows.length||state?.role!=='commuter';
  }
  const gfPreviousRenderRatings=window.renderRatings;
  window.renderRatings=function(){
    if(typeof gfPreviousRenderRatings==='function')gfPreviousRenderRatings.apply(this,arguments);
    gfFillRatingRiders();
    const host=$gf('ratings-content');
    if(host){
      host.querySelectorAll('.rating-record-card .card-title').forEach((el,i)=>{
        const rows=state?.role==='rider'?(state.ratings||[]).filter(r=>String(r.rider_id)===String((typeof getCurrentRider==='function'?getCurrentRider()?.id:null)||state.profile?.rider_id||state.user?.id)):(state.ratings||[]);
        const row=rows[i];
        if(row){const rider=(state.riders||[]).find(r=>String(r.id)===String(row.rider_id));el.textContent=row.rider_name||(rider?gfName(rider):'Rider');}
      });
    }
  };
  const form=$gf('rating-form');
  if(form)form.onsubmit=async function(e){
    e.preventDefault();
    if(state?.role!=='commuter'||!state?.user?.id){toast('Please sign in with a commuter account to rate a rider.','error');return;}
    gfFillRatingRiders();
    const riderId=$gf('rating-rider')?.value;
    const rider=gfRatingRiders().find(r=>String(r.id)===String(riderId));
    if(!rider){toast('Choose a verified rider linked to the GeoFare database. If the list is empty, refresh the page or ask the MFRTA administrator to verify and link rider records.','error');return;}
    const vals={professionalism:Number($gf('rate-prof')?.value),safety:Number($gf('rate-safe')?.value),punctuality:Number($gf('rate-punct')?.value),service_quality:Number($gf('rate-service')?.value),comment:($gf('rate-comment')?.value||'').trim()};
    if([vals.professionalism,vals.safety,vals.punctuality,vals.service_quality].some(v=>!Number.isInteger(v)||v<1||v>5)){toast('Please provide a 1–5 star rating for every criterion.','error');return;}
    const commuterId=String(state.user.id),now=Date.now(),cooldown=12*60*60*1000;
    const cached=(state.ratings||[]).filter(x=>String(x.rider_id)===String(rider.id)&&String(x.commuter_id)===commuterId).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0))[0];
    if(cached){const t=new Date(cached.created_at||0).getTime();if(Number.isFinite(t)&&now-t<cooldown){toast('You can rate this rider again in '+Math.max(1,Math.ceil((cooldown-(now-t))/3600000))+' hour(s).','info');return;}}
    const timestamp=new Date().toISOString();
    const payload={...vals,rider_id:rider.id,commuter_id:state.user.id,created_at:timestamp};
    const localPayload={...payload,rider_name:gfName(rider)};
    setBusy(true,'Submitting rating…');
    try{
      if(typeof usingSupabase==='function'&&usingSupabase()){
        let {data:existing,error:lookupError}=await supabaseClient.from('ratings').select('id,commuter_id,rider_id,created_at').eq('commuter_id',state.user.id).eq('rider_id',rider.id).maybeSingle();
        if(lookupError)throw lookupError;
        if(existing){
          const oldTime=new Date(existing.created_at||0).getTime();
          if(Number.isFinite(oldTime)&&now-oldTime<cooldown){toast('You can rate this rider again in '+Math.max(1,Math.ceil((cooldown-(now-oldTime))/3600000))+' hour(s).','info');return;}
          const result=await supabaseClient.from('ratings').update(payload).eq('commuter_id',state.user.id).eq('rider_id',rider.id);
          if(result.error)throw result.error;
        }else{
          const result=await supabaseClient.from('ratings').insert(payload);
          if(result.error){
            if(result.error.code==='23505'||String(result.error.message||'').includes('ratings_one_per_commuter_rider')){
              const retry=await supabaseClient.from('ratings').select('id,created_at').eq('commuter_id',state.user.id).eq('rider_id',rider.id).maybeSingle();
              if(retry.error)throw retry.error;
              if(!retry.data)throw result.error;
              const oldTime=new Date(retry.data.created_at||0).getTime();
              if(Number.isFinite(oldTime)&&now-oldTime<cooldown){toast('You can rate this rider again in '+Math.max(1,Math.ceil((cooldown-(now-oldTime))/3600000))+' hour(s).','info');return;}
              const update=await supabaseClient.from('ratings').update(payload).eq('commuter_id',state.user.id).eq('rider_id',rider.id);
              if(update.error)throw update.error;
            }else throw result.error;
          }
        }
        await loadData();
        if(typeof addAudit==='function')try{await addAudit(existing?'Rider rating updated':'Rider rating submitted',existing?.id||rider.id,{rider_id:rider.id,rider_name:gfName(rider)});}catch(auditError){console.warn('Rating saved; audit entry unavailable:',auditError);}
      }else{
        const all=typeof read==='function'?read(STORAGE.ratings,[]):[];
        const idx=all.findIndex(x=>String(x.rider_id)===String(rider.id)&&String(x.commuter_id)===commuterId);
        if(idx>=0)all[idx]={...all[idx],...localPayload};else all.unshift({...localPayload,id:globalThis.crypto?.randomUUID?.()||'rating-'+Date.now()});
        write(STORAGE.ratings,all);state.ratings=all;
      }
      form.reset();
      if(typeof refreshRiderViews==='function')refreshRiderViews();
      window.renderRatings();
      if(typeof renderAdmin==='function')renderAdmin();
      toast('Rating submitted successfully. You may rate this rider again after 12 hours.','success');
    }catch(error){
      console.error('Rating submission failed:',error);
      const msg=String(error?.message||'');
      if(error?.code==='42501'||/row-level security|permission denied/i.test(msg))toast('Supabase blocked this rating update. Apply the ratings UPDATE policy provided with this fix, then try again.','error');
      else if(error?.code==='PGRST116'||/coerce.*single json object/i.test(msg))toast('The rating response was empty or ambiguous. Refresh the page and try again; no success was assumed.','error');
      else toast(msg||'The rating could not be completed.','error');
    }finally{setBusy(false);}
  };
  const gfOldShowPanel=window.showPanel;
  if(typeof gfOldShowPanel==='function')window.showPanel=function(panel){const result=gfOldShowPanel.apply(this,arguments);if(panel==='ratings')setTimeout(()=>{gfFillRatingRiders();window.renderRatings();},0);return result;};
  if(typeof window.loadData==='function'){
    const gfOldLoadData=window.loadData;
    window.loadData=async function(){const result=await gfOldLoadData.apply(this,arguments);gfFillRatingRiders();return result;};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(gfFillRatingRiders,0));else setTimeout(gfFillRatingRiders,0);
})();
