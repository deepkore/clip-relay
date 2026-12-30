import {createPublisher} from './publishing.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={Overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',Channels:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M7 3h10m-6 8 5 3-5 3z"/>','API keys':'<circle cx="8" cy="9" r="5"/><path d="m12 12 8 8 2-2-2-2 1-2-2-1"/>',Activity:'<path d="M2 12h4l3-7 5 14 3-7h5"/>',guide:'<path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v14"/>',route:'<circle cx="4" cy="12" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="20" cy="19" r="2"/><path d="M6 12h4q3 0 3-4t5-3M10 12q3 0 3 4t5 3"/>',wave:'<path d="M2 10v4m4-8v12m4-15v18m4-16v14m4-11v8m4-6v4"/>',clap:'<path d="m3 8 17-5 1 5-17 5zM4 13h17v8H4zM7 7l3 3m3-5 3 3"/>',youtube:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.1"/>',send:'<path d="m2 11 19-8-6 18-4-7-9-3zm9 3 10-11"/>',box:'<path d="m3 7 9-5 9 5-9 5zM3 7v10l9 5 9-5V7m-9 5v10"/>'};
const icon=(k,cl='')=>'<svg aria-hidden="true" class="icon '+cl+'" viewBox="0 0 24 24">'+paths[k]+'</svg>';
const pages={overview:'Overview',channels:'Channels',rewards:'Reward accounts',activity:'Activity',schedules:'Schedules',keys:'API keys',guide:'API guide'};
$('#nav').innerHTML=Object.entries(pages).map(([k,v])=>'<a href="#'+k+'">'+icon(k==='guide'?'guide':k==='rewards'?'box':k==='schedules'?'route':v)+v+'</a>').join('');
let demo=false,admin=false,channels=[],jobs=[],rewardAccounts=[],schedules=[],rewardFilter='',platformFilter='',page='overview',activityPage=1,activityPageSize=25,onSubmit,youtubeWindow,instagramWindow;
const publisher=createPublisher({
 step:(id,platform)=>api('videos/'+id+'/publish/'+platform,{}),
 onUpdate:job=>{jobs=jobs.map(existing=>existing.id===job.id?job:existing);render();},
 onState:()=>render()
});
let toastTimer;
const msg=(s,duration=3500)=>{clearTimeout(toastTimer);$('#toast').textContent=s;toastTimer=setTimeout(()=>{$('#toast').textContent='';},duration);};
const errorMsg=s=>msg(s,12000);
async function api(path,body){
 const res=await fetch('/api/v1/'+path,{method:body?'POST':'GET',credentials:'same-origin',headers:{'X-ClipRelay-Request':'1',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const data=await res.json();if(!res.ok){if(res.status===401){admin=false;render();}throw Error(data.error);}return data;
}
function example(){
 channels=[{name:'PodPulse',slug:'podpulse'},{name:'EntertainmentClips',slug:'entertainmentclips'}];
 jobs=[];
}
function modal(title,html,button,fn){
 $('#dialogTitle').textContent=title;$('#fields').innerHTML=html;$('#err').textContent='';$('#submit').textContent=button;onSubmit=fn;$('#modal').showModal();
}
$('#close').onclick=()=>$('#modal').close();
$('#form').onsubmit=async e=>{e.preventDefault();$('#submit').disabled=true;try{const keep=await onSubmit(Object.fromEntries(new FormData(e.target)));if(!keep)$('#modal').close();}catch(err){$('#err').textContent=err.message;}finally{$('#submit').disabled=false;}};
function field(label,name,value='',attrs=''){return '<label>'+label+'<input name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>';}
function connect(){modal('Unlock workspace',field('Workspace admin token','token','','type="password" required autocomplete="current-password"')+'<label class="policy-consent"><input type="checkbox" required name="policyConsent"> <span>I agree to the <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="/terms.html" target="_blank" rel="noopener">Terms of Service</a>, including the YouTube Terms of Service.</span></label>','Unlock',async d=>{await api('auth/login',{token:d.token});admin=true;await reload();});}
async function reload(){if(!demo){const r=await api('overview');channels=r.channels;jobs=r.jobs;rewardAccounts=r.rewardAccounts || [];schedules=r.schedules || [];}render();if(!demo && admin)loadChannelLogos();}
async function loadChannelLogos(){
 const current=channels;
 await Promise.all(current.filter(c=>c.youtube || c.instagram).map(async c=>{try{const result=await api('channels/'+c.slug+'/logo',{});c.logo=result.logo;}catch{/* Keep the default icon if the provider is unavailable. */}}));
 if(channels===current && admin)render();
}
function rewardOptions(selected='',empty='No reward account',platform='contentrewards'){
 return '<option value="">'+esc(empty)+'</option>'+rewardAccounts.filter(a=>!platform || a.platform===platform).map(a=>'<option value="'+esc(a.id)+'"'+(a.id===selected?' selected':'')+'>'+esc(a.name)+'</option>').join('');
}
function rewardName(id){return rewardAccounts.find(a=>a.id===id)?.name || 'Unassigned';}
function rewardKind(platform){return platform==='contentrewards'?'Content Rewards':platform==='vyro'?'Vyro':platform || 'Unknown';}
function rewardProfileStatus(account){
 const saved=account.worker?.hasBrowserProfile;
 const label=saved===true?'Browser profile saved':saved===false?'No browser profile':'Not checked yet';
 const detail=saved===true?'Saved browser user data is available. Website login may need renewal.':saved===false?'Sign in on the worker to save browser user data.':'Start or update the home worker to report browser profile status.';
 return '<p><span class="profile-status '+(saved===true?'saved':saved===false?'missing':'unknown')+'">'+label+'</span></p><p>'+detail+(typeof saved==='boolean' && !account.worker.online?' Last reported by the offline worker.':'')+'</p>';
}
function rewardAccountsTable(){
 if(!rewardAccounts.length)return '<div class="box empty">Add a reward account, sign in on the worker, then assign channels to it.</div>';
 return '<div class="box"><table class="table"><thead><tr><th scope="col">Account</th><th scope="col">Kind</th><th scope="col">Channels</th><th scope="col">Browser profile</th><th scope="col">Home worker</th><th scope="col">Actions</th></tr></thead><tbody>'+rewardAccounts.map(a=>'<tr><td>'+esc(a.name)+'<small class="sub">'+esc(a.id)+'</small></td><td>'+esc(rewardKind(a.platform))+'</td><td>'+channels.filter(c=>(c.rewardAccountIds?.[a.platform] || (a.platform==='contentrewards' && c.rewardAccountId))===a.id).length+'</td><td>'+(a.platform==='vyro'?'—':rewardProfileStatus(a))+'</td><td>'+(a.platform==='vyro'?'—':(a.worker?.online?'Online · '+esc(a.worker.state):'Offline')+(a.worker?.lastSeen?'<small class="sub">Last seen '+esc(new Date(a.worker.lastSeen).toLocaleString())+'</small>':''))+'</td><td>'+(a.platform==='vyro'?'':'<button type="button" class="secondary" data-copy-reward-login="'+esc(a.id)+'" aria-label="Copy login command for '+esc(a.name)+'">Copy command</button> ')+'<button type="button" class="textbtn" data-edit-reward="'+esc(a.id)+'">Edit name</button></td></tr>').join('')+'</tbody></table></div>';
}
function rewardFilterControl(){return '<label>Reward account <select id="rewardFilter">'+rewardOptions(rewardFilter,'All reward accounts',null)+'</select></label>';}
function editReward(id){
 const account=rewardAccounts.find(a=>a.id===id) || {};
 modal(id?'Edit reward account':'Add reward account',field('Account name','name',account.name,'required maxlength="100"')+field('Account ID','id',account.id,id?'readonly':'required pattern="[a-z0-9](?:[a-z0-9]|-){0,47}"')+'<label>Kind<select name="platform"'+(id?' disabled':'')+'><option value="contentrewards"'+(account.platform==='vyro'?'':' selected')+'>Content Rewards</option><option value="vyro"'+(account.platform==='vyro'?' selected':'')+'>Vyro</option></select></label><p>Once assigned, a channel cannot switch accounts of the same kind.</p>','Save',async d=>{
   if(demo){if(!id && rewardAccounts.some(a=>a.id===d.id))throw Error('Account ID is already in use.');if(id)Object.assign(account,d);else rewardAccounts.push(d);}
   else await api('reward-accounts'+(id?'/'+id:''),d);
   await reload();
 });
}
let copyTimers=new WeakMap(),campaignRowSeq=0;
function campaignRow(c={}){
 const inputId='campaign-name-'+(++campaignRowSeq);
 return '<div class="campaign-row" data-campaign-id="'+esc(c.id || '')+'"><div class="copy-field"><label for="'+inputId+'" class="copy-label">Campaign name</label><div class="copy-group"><input id="'+inputId+'" class="copy-input" data-campaign-name value="'+esc(c.name)+'" maxlength="150" placeholder="Summer campaign" required><button type="button" class="copy-btn" data-copy-campaign-name aria-label="Copy campaign name"><svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span class="btn-text">Copy</span></button></div><span class="sr-only" data-copy-status aria-live="polite"></span></div><label>Campaign URL<input data-campaign-url value="'+esc(c.url)+'" type="url" placeholder="https://contentrewards.com/c/campaigns/..." required></label><button type="button" class="textbtn" data-remove-campaign>Remove campaign</button></div>';
}
function logoImage(logo){return typeof logo==='string' && /^data:image\/(png|jpeg|webp);base64,/.test(logo)?'<img src="'+esc(logo)+'" alt="" width="43" height="43" decoding="async">':icon('wave');}
function edit(slug){
 if(!demo&&!admin)return connect();
 const c=channels.find(x=>x.slug===slug)||{};
 const secret=(label,key)=>field(label,key,'','type="password" autocomplete="new-password" '+(c[key]?'placeholder="Saved · leave blank to keep"':''));
 const vyroId=c.rewardAccountIds?.vyro;
 const fields=field('Channel name','name',c.name,'required maxlength="100"')+field('R2 folder','slug',c.slug,slug?'readonly':'required pattern="[a-z0-9](?:[a-z0-9]|-){0,47}" placeholder="podpulse"')+'<label>Content Rewards account<select name="rewardAccountId"'+(c.rewardAccountId?' disabled':'')+'>'+rewardOptions(c.rewardAccountId)+'</select></label><label>Vyro account<select name="vyroRewardAccountId"'+(vyroId?' disabled':'')+'>'+rewardOptions(vyroId,'No Vyro account','vyro')+'</select></label><p>One account of each kind can be assigned to a channel. Save Content Rewards before connecting YouTube.</p><section><h3>Content Rewards campaigns</h3><div id="campaignRows">'+(c.campaigns ?? (c.campaignUrls || []).map(url=>({name:url.split('/').filter(Boolean).pop(),url}))).map(campaignRow).join('')+'</div><button type="button" class="secondary" data-add-campaign>Add campaign</button><p>Give each campaign a unique name and URL. Send that campaignName when uploading a video.</p></section>'+
 ('<section class="account"><h3>YouTube</h3><p>'+esc(c.youtubeTitle || (c.youtube?'Connected':'Connect your YouTube channel to publish videos.'))+'</p>'+(slug?'<button type="button" class="secondary" data-youtube="'+esc(slug)+'">'+(c.youtube?'Reconnect YouTube':'Connect YouTube')+'</button>':'<p>Save this channel to connect YouTube.</p>')+'</section>'+
 '<section class="account"><h3>Instagram</h3><p>'+esc(c.instagramTitle || (c.instagram?'Connected':'Connect your Instagram account to publish Reels.'))+'</p>'+(slug?'<button type="button" class="secondary" data-instagram="'+esc(slug)+'">'+(c.instagram?'Reconnect Instagram':'Connect Instagram')+'</button>':'<p>Save this channel to connect Instagram.</p>')+'</section><p>Each YouTube or Instagram account can be connected to only one channel.</p><details><summary>Alternative webhook delivery</summary>'+field('Campaign ID','campaign',c.campaign)+field('Submission webhook URL','webhook',c.webhook,'type="url"')+secret('Webhook bearer token','webhookToken')+'</details>');
 modal(slug?'Edit channel':'Add channel',fields,slug?'Save changes':'Create channel',async d=>{
  if(d.vyroRewardAccountId)d.rewardAccountIds={vyro:d.vyroRewardAccountId};
  delete d.vyroRewardAccountId;
  d.campaigns=[...document.querySelectorAll('#campaignRows .campaign-row')].map(row=>({...(row.dataset.campaignId?{id:row.dataset.campaignId}:{}),name:row.querySelector('[data-campaign-name]').value.trim(),url:row.querySelector('[data-campaign-url]').value.trim()}));
  if(demo){if(!slug&&channels.some(x=>x.slug===d.slug))throw Error('That folder is already in use.');if(slug)Object.assign(c,d);else channels.push(d);}
  else{for(const k of ['youtube','instagram','webhookToken'])if(!d[k])delete d[k];await api('channels'+(slug?'/'+slug:''),d);}
  await reload();msg(slug?'Channel updated':'Channel created');});
}
const flow='<section class="flow"><div class="panelHead"><h2>'+icon('route')+' Publishing pipeline</h2><span class="micro">ROUTE MAP</span></div><svg class="route" viewBox="0 0 750 162" role="img" aria-label="Agent sends video to R2, which distributes to YouTube and Instagram and delivers links to campaigns"><defs><linearGradient id="lid" x2="1" y2="1"><stop stop-color="#d8cdff"/><stop offset="1" stop-color="#8c6bff"/></linearGradient><linearGradient id="side"><stop stop-color="#795bd1"/><stop offset="1" stop-color="#b099ff"/></linearGradient></defs><g fill="none" stroke="#9884c8" stroke-width="1.5" stroke-dasharray="4 5"><path d="M84 70H315M385 70h33q14 0 14-14v-9q0-12 13-12h36m-96 35h33q14 0 14 14v9q0 12 13 12h36M596 35h15q12 0 12 12v10q0 13 14 13h20m-61 35h15q12 0 12-12V83q0-13 14-13"/></g><g fill="#b49bff"><circle cx="207" cy="70" r="3"/><circle cx="429" cy="61" r="3"/><circle cx="621" cy="91" r="3"/></g><g transform="translate(39 47)"><rect width="48" height="45" rx="11" fill="#373246" stroke="#77668c"/><path d="m13 15 7 7-7 7m11 0h10" fill="none" stroke="#d1bbff" stroke-width="3"/></g><text x="63" y="116" text-anchor="middle">LLM agent</text><text class="mini" x="63" y="131" text-anchor="middle">Upload API</text><g transform="translate(351 62)"><ellipse cy="33" rx="54" ry="14" fill="#a282ff" opacity=".12"/><path d="m-43 3 43-22 43 22v12L0 37l-43-22z" fill="url(#side)"/><path d="m-43 3 43-22 43 22L0 25z" fill="#ba9fff"/><path d="m-43 -10 43-22 43 22V2L0 24-43 2z" fill="url(#side)"/><path d="m-43-10 43-22 43 22L0 12z" fill="url(#lid)"/><path d="m-12-10 12-6 12 6-12 6z" fill="#7858ce"/></g><text x="351" y="121" text-anchor="middle">Cloudflare R2</text><text class="mini" x="351" y="137" text-anchor="middle">Channel folders</text><g fill="#393445" stroke="#71657e"><rect x="479" y="19" width="118" height="32" rx="8"/><rect x="479" y="89" width="118" height="32" rx="8"/><rect x="655" y="47" width="46" height="45" rx="11"/></g><rect x="490" y="28" width="20" height="14" rx="4" fill="#fb656f"/><path d="m498 31 6 4-6 4" fill="white"/><g stroke="#ef8fc0" fill="none" stroke-width="2"><rect x="491" y="97" width="16" height="16" rx="4"/><circle cx="499" cy="105" r="3"/></g><text x="517" y="40">YouTube</text><text x="517" y="110">Instagram</text><path d="m667 70 8 7 15-17" fill="none" stroke="#a0e8c0" stroke-width="3"/><text x="678" y="116" text-anchor="middle">Campaign</text><text class="mini" x="678" y="131" text-anchor="middle">Post link</text></svg></section>';
function heading(title,desc,btn=''){return '<div class="heading"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+btn+'</div>';}
const add='<button class="primary" data-add>＋ Add channel</button>';
function cards(items){return items.length?'<div class="cards">'+items.map((c,i)=>'<button class="card" data-edit="'+esc(c.slug)+'"><div class="cardtop"><span class="logo '+(i%2?'b':'')+'">'+(c.logo?logoImage(c.logo):icon(i%2?'clap':'wave'))+'</span><div><h3>'+esc(c.name)+'</h3><span class="mono">/'+esc(c.slug)+'/</span></div><span class="arrow">↗</span></div><div class="cardbottom">'+(c.youtube?'<span class="pill">'+icon('youtube','yt')+' '+(c.youtubeTitle?esc(c.youtubeTitle):'YouTube')+'</span>':'')+(c.instagram?'<span class="pill">'+icon('instagram','ig')+' '+(c.instagramTitle?esc(c.instagramTitle):'Instagram')+'</span>':'')+(!c.youtube&&!c.instagram?'<span class="pill">No publishing accounts</span>':'')+(c.rewardAccountId?'<span class="pill">Content Rewards: '+esc(rewardName(c.rewardAccountId))+'</span>':'')+(c.rewardAccountIds?.vyro?'<span class="pill">Vyro: '+esc(rewardName(c.rewardAccountIds.vyro))+'</span>':'')+((c.campaigns || c.campaignUrls)?.length?'<span class="pill">'+(c.campaigns || c.campaignUrls).length+' campaign'+((c.campaigns || c.campaignUrls).length===1?'':'s')+'</span>':'')+'</div></button>').join('')+'</div>':'<div class="box empty">Add a channel to set up its R2 folder and publishing accounts.</div>';}
function statusBadge(status){
 const tones={Delivered:'success',Published:'success',Uploaded:'success','Awaiting submission':'pending','Awaiting publication':'pending','Awaiting publish':'pending','Awaiting upload':'pending',Publishing:'progress',Submitting:'progress','Processing on YouTube':'progress','Check submission':'warning','Needs attention':'error','Submission failed':'error'};
 const tone=Object.hasOwn(tones,status)?tones[status]:'neutral';
 return '<span class="tag status-'+tone+'">'+esc(status)+'</span>';
}
function publishDate(value){
 const date=value?new Date(value):null;
 if(!date || !Number.isFinite(date.getTime()))return '<span class="sub">—</span>';
 return '<time datetime="'+date.toISOString()+'">'+esc(date.toLocaleString(undefined,{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+'</time>';
}
function activityChannel(slug){
 const channel=channels.find(c=>c.slug===slug);
 return '<span class="activity-channel"><span class="logo">'+logoImage(channel?.logo)+'</span><span>'+esc(channel?.name || slug)+'</span></span>';
}
function platformFilterControl(){return '<label>Platform <select id="platformFilter">'+[['','All platforms'],['youtube','YouTube'],['instagram','Instagram']].map(([value,label])=>'<option value="'+value+'"'+(platformFilter===value?' selected':'')+'>'+label+'</option>').join('')+'</select></label>';}
function scheduleTable(){
 return '<div class="box">'+(schedules.length?'<table class="table"><thead><tr><th>Schedule</th><th>When</th><th>Action</th><th>Last run</th><th>Result</th></tr></thead><tbody>'+schedules.map(s=>'<tr><td>'+esc(s.id)+'</td><td><code>'+esc(s.expression)+'</code><small class="sub">'+esc(s.timezone)+'</small></td><td>'+esc(s.path)+'</td><td>'+publishDate(s.lastStartedAt)+'</td><td>'+esc(s.lastStatus || 'Never run')+(s.lastResult?.publishedCount!==undefined?'<small class="sub">'+esc(s.lastResult.publishedCount)+' posts, '+esc(s.lastResult.errors?.length || 0)+' errors</small>':'')+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">Run the database setup to load schedules.</p>')+'</div>';
}
function publishablePlatforms(job,channel){return ['youtube','instagram'].filter(p=>channel?.[p] && job.targets[p] && !job.targets[p].publishedAt && !job.targets[p].needsPermalink && !['Published','Delivered','Awaiting submission','Check submission','Submission failed'].includes(job.targets[p].status));}
function table(items,platform=''){
 const rows=items.flatMap(j=>{
  const visible=platform?[platform]:['youtube','instagram'];
  const channel=channels.find(c=>c.slug===j.channel);
  const publishing=publisher.isActive(j.id,'youtube') || publisher.isActive(j.id,'instagram');
  const popoverId='publish-'+j.id;
  const available=publishablePlatforms(j,channel);
  const publishChoice=(p,label)=>'<button type="button" class="textbtn" data-publish-choice="'+esc(j.id+'/'+p)+'" popovertarget="'+popoverId+'" popovertargetaction="hide">'+label+'</button>';
  const choices=(available.length===2?publishChoice('both','Both'):'')+available.map(p=>publishChoice(p,p==='youtube'?'YouTube':'Instagram')).join('');
  const publishBtn=!demo && (available.length || publishing)?'<button type="button" class="primary publish-button"'+(available.length?' popovertarget="'+popoverId+'"':'')+(publishing?' disabled':'')+'>'+(publishing?'Publishing… keep this page open':'Publish <span aria-hidden="true">▾</span>')+'</button>'+(available.length?'<div id="'+popoverId+'" class="publish-popover" popover><strong>Publish '+esc(j.title)+'</strong><div class="publish-options">'+choices+'</div></div>':''):'';
  const campaignLabel=esc(j.campaignName || 'Campaign');
  const campaignUrls=j.campaignUrls?.length?j.campaignUrls:(j.campaignUrl?[j.campaignUrl]:[]);
  const campaignCell=campaignUrls.length?campaignUrls.map(url=>'<a target="_blank" rel="noreferrer" href="'+esc(url)+'">'+campaignLabel+'</a>').join('<br>'):campaignLabel;
  return visible.map((p,index)=>{
   const d=j.targets[p];
   const status=d?.status || (channel?.[p]?'Not added':'Not connected');
   const showProgress=d && !d.error && ['Publishing','Processing on YouTube','Uploaded'].includes(status);
   const uploadPct=showProgress && Number.isFinite(d.uploadedBytes) && d.totalBytes && d.uploadedBytes<d.totalBytes?Math.floor(d.uploadedBytes/d.totalBytes*100):100;
   const uploadSub=showProgress?(uploadPct<100?'<small class="sub">Publishing '+uploadPct+'%</small>':'<small class="sub">Publish 100%</small>'):'';
   const submissionErrors=(d?.submissions || []).filter(s=>s.error && s.status!=='Delivered').map(s=>'<small class="sub">'+esc(s.error)+'</small>').join('');
   const reviewActions=(d?.submissions || []).filter(s=>s.status==='Check submission').map(s=>'<small class="sub"><button class="textbtn" data-review="'+esc(j.id+'/'+p)+'" data-campaign="'+esc(s.campaignUrl)+'">Resolve</button></small>').join('');
   const dispatchAction=(d?.submissions || []).some(s=>s.status==='Awaiting submission')?'<small class="sub">'+(d.homeDelivery?.accepted?'Home PC queued':esc(d.homeDelivery?.error || 'Ready to send to home PC'))+' <button class="textbtn" data-dispatch="'+esc(j.id+'/'+p)+'">Send to home PC</button></small>':'';
   const details=d?uploadSub+(d.publishedAt?'<small class="sub">Published '+publishDate(d.publishedAt)+'</small>':'')+(d.error?'<small class="sub">'+esc(d.error)+'</small>':'')+submissionErrors+reviewActions+dispatchAction:'<small class="sub">'+(channel?.[p]?'This video has no target for this connected platform. Add it here before publishing.':'Connect this platform in Channels before publishing.')+'</small>';
   const infoId='status-'+j.id+'-'+p;
   const addId='add-target-'+j.id+'-'+p;
   const addTarget=!demo && !d && channel?.[p]?'<button type="button" class="secondary add-target-button" popovertarget="'+addId+'">Add target</button><div id="'+addId+'" class="publish-popover" popover><strong>Add '+(p==='youtube'?'YouTube':'Instagram')+' target</strong><label>'+(p==='youtube'?'YouTube description':'Instagram Reel caption')+'<textarea name="description" maxlength="'+(p==='youtube'?5000:2200)+'" required>'+esc(j[p+'Description'] || j.title)+'</textarea></label><button type="button" class="primary" data-add-target="'+esc(j.id+'/'+p)+'">Add target</button></div>':'';
   const statusCell='<div class="status-summary">'+statusBadge(status)+(details?'<button type="button" class="status-info" popovertarget="'+infoId+'" aria-label="More '+(p==='youtube'?'YouTube':'Instagram')+' status details" title="Status details">ⓘ</button><div id="'+infoId+'" class="status-popover" popover>'+details+'</div>':'')+addTarget+'</div>';
   const deliveredCell=d?.deliveredAt?publishDate(d.deliveredAt):'<span class="sub">—</span>';
   const postLinkCell=d?.url?'<a target="_blank" rel="noreferrer" href="'+esc(d.url)+'">View post ↗</a>':(!demo && d?.needsPermalink?'<button class="textbtn" data-link="'+esc(j.id)+'">Attach link</button>':'<span class="sub">—</span>');
   const shared=index===0?'<td class="video-shared" rowspan="'+visible.length+'">'+esc(j.title)+'</td><td class="video-shared" rowspan="'+visible.length+'">'+activityChannel(j.channel)+'</td><td class="video-shared" rowspan="'+visible.length+'">'+campaignCell+'</td><td class="video-shared" rowspan="'+visible.length+'">'+publishBtn+'</td>':'';
   return '<tr class="video-platform-row '+(index===0?'video-group-start':'video-group-end')+'">'+shared+'<td class="platform-icon-cell"><span class="activity-platform" aria-label="'+(p==='youtube'?'YouTube':'Instagram')+'" title="'+(p==='youtube'?'YouTube':'Instagram')+'">'+icon(p,p==='youtube'?'yt':'ig')+'</span></td><td>'+statusCell+'</td><td>'+deliveredCell+'</td><td>'+postLinkCell+'</td></tr>';
  });
 });
 return '<div class="box">'+(rows.length?'<table class="table activity-table"><thead><tr><th>Video</th><th>Channel</th><th>Campaign</th><th>Action</th><th class="platform-icon-cell">Platform</th><th>Status</th><th>Delivered</th><th>Post link</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>':'<p class="empty">Videos appear here when your agent requests an upload.</p>')+'</div>';
}
function section(name,link,label){return '<div class="sectionhead"><h2>'+name+'</h2>'+(link?'<a class="textbtn" href="#'+link+'">'+label+' →</a>':'')+'</div>';}
const stat=(label,value,k,cl)=>'<div class="stat"><span>'+label+'</span><strong>'+value+'</strong><i class="swatch '+cl+'">'+icon(k)+'</i></div>';
function render(){
 page=location.hash.slice(1);if(!pages[page])page='overview';$('#crumb').textContent=pages[page];document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page));
 $('#mode').textContent=demo?'Preview mode':admin?'Administrator':'Locked';$('#modeTop').textContent=demo?'Demo workspace':'Live workspace';
 const signout=$('#signout');if(signout)signout.hidden=!admin;
 let html='';
 if(!demo&&!admin)html=heading('Publishing workspace','Unlock this workspace to manage channels and agent uploads.','<button class="primary" data-login>Unlock workspace</button>')+flow;
 else if(page==='overview')html=heading('Publishing overview','Monitor your channels, video uploads, and campaign deliveries.',add)+flow+'<div class="stats">'+stat('Channels',channels.length,'Channels','')+stat('Video uploads',jobs.length,'box','teal')+stat('Campaign deliveries',jobs.flatMap(j=>Object.values(j.targets)).flatMap(d=>d.submissions?.length?d.submissions:[d]).filter(s=>s.status==='Delivered').length,'send','amber')+'</div>'+section('Your channels','channels','View channels')+cards(channels.slice(0,4))+section('Recent activity','activity','View activity')+table(jobs.slice(0,4));
 else if(page==='channels')html=heading('Channels','Manage channel folders, publishing accounts, and rewards campaigns.',add)+rewardFilterControl()+section('Channel directory')+cards(channels.filter(c=>!rewardFilter || c.rewardAccountId===rewardFilter || Object.values(c.rewardAccountIds || {}).includes(rewardFilter)));
 else if(page==='activity'){
  const filtered=jobs.filter(j=>(!rewardFilter || j.rewardAccountId===rewardFilter) && (!platformFilter || Object.hasOwn(j.targets,platformFilter)));
  const pageSize=activityPageSize;
  const totalPages=Math.max(1,Math.ceil(filtered.length/pageSize));
  if(activityPage>totalPages)activityPage=totalPages;
  if(activityPage<1)activityPage=1;
  const start=(activityPage-1)*pageSize;
  const paged=filtered.slice(start,start+pageSize);
  const pageBtns=totalPages<=6
    ? Array.from({length:totalPages},(_,i)=>i+1).map(p=>'<button type="button" class="'+(p===activityPage?'primary':'secondary')+'" data-page-num="'+p+'">'+p+'</button>').join('')
    : '<span>Page '+activityPage+' of '+totalPages+'</span>';
  const pager='<div class="pagination"><span>Showing '+(filtered.length?start+1:0)+'–'+Math.min(start+pageSize,filtered.length)+' of '+filtered.length+' videos</span><div class="pages"><label class="pagesize">Per page: <select id="activityPageSize"><option value="10"'+(pageSize===10?' selected':'')+'>10</option><option value="25"'+(pageSize===25?' selected':'')+'>25</option><option value="50"'+(pageSize===50?' selected':'')+'>50</option><option value="100"'+(pageSize===100?' selected':'')+'>100</option></select></label><button type="button" class="secondary" data-page="prev"'+(activityPage<=1?' disabled':'')+'>Previous</button>'+pageBtns+'<button type="button" class="secondary" data-page="next"'+(activityPage>=totalPages?' disabled':'')+'>Next</button></div></div>';
  html=heading('Publishing activity','Track each video from agent upload to campaign delivery.','<button class="secondary" data-refresh>Refresh</button>')+'<div class="activity-filters">'+rewardFilterControl()+platformFilterControl()+'</div>'+section('Video history')+table(paged,platformFilter)+pager;
 }
 else if(page==='rewards')html=heading('Reward accounts','Manage the reward accounts connected to your channels.','<button class="primary" data-add-reward>＋ Add reward account</button>')+'<div class="box docs"><p>For Content Rewards, sign in on the worker with <code>npm run login -- &lt;account-id&gt;</code> (for example, <code>npm run login -- podpulse</code>). Copy the command from the account’s row below. Use each browser profile only for its matching reward account.</p></div>'+rewardAccountsTable();
 else if(page==='schedules')html=heading('Schedules','Stored in PostgreSQL with the latest run result.','<button class="secondary" data-refresh>Refresh</button>')+scheduleTable();
 else if(page==='keys')html=heading('Agent API keys','Issue a separate upload and publishing key for each channel.')+section('Channel access')+'<div class="box">'+(channels.length?'<table class="table"><thead><tr><th>Channel</th><th>Key status</th><th>Actions</th></tr></thead><tbody>'+channels.map(c=>'<tr><td>'+esc(c.name)+'</td><td>'+ (c.agentKey?'Active':'No key')+'</td><td><button class="secondary" data-key="'+esc(c.slug)+'">'+(c.agentKey?'Rotate key':'Create key')+'</button> '+(c.agentKey?'<button class="textbtn" data-revoke="'+esc(c.slug)+'">Revoke</button>':'')+'</td></tr>').join('')+'</tbody></table>':'<p class="empty">Create a channel first.</p>')+'</div>';
 else html=heading('Agent API guide','Use the channel API key as a Bearer token for every API call.')+'<div class="box docs"><h3>1. Request an upload (POST /api/v1/videos)</h3><pre>POST /api/v1/videos\nIdempotency-Key: &lt;UUID&gt;\nAuthorization: Bearer &lt;channel key&gt;\nContent-Type: application/json\n\n{\n  "channel": "podpulse",\n  "title": "Episode highlight",\n  "campaignName": "summer-campaign",\n  "videoFileName": "clip-001.mp4",\n  "thumbnailFileName": "clip-001-thumb.jpg",\n  "youtubeDescription": "YouTube specific description",\n  "instagramDescription": "Instagram Reel specific caption"\n}</pre><p><strong>Required fields (all 7 mandatory):</strong> <code>channel</code>, <code>title</code>, <code>campaignName</code>, <code>videoFileName</code> (ending in <code>.mp4</code>), <code>thumbnailFileName</code> (ending in <code>.jpg</code>), <code>youtubeDescription</code>, and <code>instagramDescription</code>. Every connected platform becomes a publishing target.</p><h3>2. Upload video and thumbnail to R2</h3><p>The creation response returns presigned <code>uploadUrl</code> and <code>headers</code>. PUT the raw MP4 bytes to <code>uploadUrl</code> and JPG to <code>thumbnail.uploadUrl</code> with the exact returned headers (no Bearer token).</p><h3>3. Verify and log the upload</h3><pre>POST /api/v1/videos/{id}/upload-complete\nGET /api/v1/uploads/{uploadId}</pre><p>Call with an empty JSON body <code>{}</code> to verify both files in R2. Status becomes <code>uploaded</code> when ready.</p><h3>4. Publish and collect links</h3><pre>POST /api/v1/videos/{id}/publish/{platform}\nGET  /api/v1/videos/{id}</pre><p>Call with <code>{}</code> to advance publishing or let the daily Vercel cron publish automatically.</p></div>';
 $('#content').innerHTML=html;
}
async function publishVideo(id,choice){
 const job=jobs.find(j=>j.id===id);
 const channel=channels.find(c=>c.slug===job?.channel);
 if(!job || !channel)throw Error('Refresh Activity and try again.');
 const available=publishablePlatforms(job,channel);
  const selected=choice==='both'?['youtube','instagram']:[choice];
  if(selected.some(p=>!available.includes(p)))throw Error('This platform is already published or needs attention. Refresh Activity.');
  let current=job;
  for(const p of selected){
   current=await publisher.run(id,p);
  }
  await reload();msg('Publishing steps completed.');
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;const a=b.dataset;
 try{
 if(a.copyRewardLogin){
  const command='npm run login -- '+a.copyRewardLogin;
  try{await navigator.clipboard.writeText(command);msg('Login command copied');}
  catch{
   modal('Copy login command','<p>Copy this command and run it on the worker.</p><label>Login command<input id="rewardLoginCommand" readonly value="'+esc(command)+'"></label>','Done',()=>false);
   const input=$('#rewardLoginCommand');input.focus();input.select();
  }
  return;
 }
 if('copyReviewLink'in a){
  const input=$('#reviewClipLink');
  try{await navigator.clipboard.writeText(input.value);msg('Clip link copied');}
  catch{input.focus();input.select();msg('Link selected. Press Ctrl+C to copy.');}
  return;
 }
 if('copyCampaignName'in a){
  const fieldEl=b.closest('.copy-field');
  const input=fieldEl?.querySelector('[data-campaign-name]');
  const btnText=b.querySelector('.btn-text');
  const statusRegion=fieldEl?.querySelector('[data-copy-status]');
  if(!input)return;
  try{await navigator.clipboard.writeText(input.value);}
  catch{input.focus();input.select();document.execCommand('copy');}
  input.focus();
  input.select();
  b.classList.add('copied');
  if(btnText)btnText.textContent='Copied!';
  if(statusRegion)statusRegion.textContent='Campaign name copied to clipboard';
  clearTimeout(copyTimers.get(b));
  copyTimers.set(b,setTimeout(()=>{
   b.classList.remove('copied');
   if(btnText)btnText.textContent='Copy';
   if(statusRegion)statusRegion.textContent='';
  },2000));
  return;
 }
 if('addCampaign'in a){$('#campaignRows').insertAdjacentHTML('beforeend',campaignRow());return;}
 if('removeCampaign'in a){b.closest('.campaign-row').remove();return;}
 if('addReward'in a)editReward();if(a.editReward)editReward(a.editReward);
 if(a.page==='prev'){activityPage=Math.max(1,activityPage-1);render();return;}
 if(a.page==='next'){activityPage++;render();return;}
 if(a.pageNum){activityPage=Number(a.pageNum)||1;render();return;}
 if('logout'in a){await api('auth/logout',{});admin=false;channels=[];jobs=[];rewardAccounts=[];schedules=[];rewardFilter='';platformFilter='';render();}
 if(a.youtube){
  if(demo){
    const setup=await api('status');
    const missing=(setup.missing || []).map(name=>'<li><code>'+esc(name)+'</code></li>').join('');
    const invalid=(setup.invalid || []).map(message=>'<li>'+esc(message)+'</li>').join('');
    $('#modal').close();
    modal('Complete workspace setup','<p>Add the missing settings to your local .env file or Vercel environment variables.</p><ul>'+missing+invalid+'</ul><p>Restart the local server or redeploy, then reload this page. Configure storage before connecting YouTube.</p>','Close',()=>false);
    return;
  }
  youtubeWindow=window.open('about:blank','cliprelay-youtube','width=600,height=760');
  if(!youtubeWindow)throw Error('Allow popups to connect YouTube.');
  try{const result=await api('channels/'+a.youtube+'/youtube-connect',{});youtubeWindow.location=result.url;}
  catch(error){youtubeWindow.close();throw error;}
 }
 if(a.instagram){
  if(demo){
    const setup=await api('status');
    const missing=(setup.missing || []).map(name=>'<li><code>'+esc(name)+'</code></li>').join('');
    const invalid=(setup.invalid || []).map(message=>'<li>'+esc(message)+'</li>').join('');
    $('#modal').close();
    modal('Complete workspace setup','<p>Add the missing settings to your local .env file or Vercel environment variables.</p><ul>'+missing+invalid+'</ul><p>Restart the local server or redeploy, then reload this page. Configure storage before connecting Instagram.</p>','Close',()=>false);
    return;
  }
  instagramWindow=window.open('about:blank','cliprelay-instagram','width=600,height=760');
  if(!instagramWindow)throw Error('Allow popups to connect Instagram.');
  try{const result=await api('channels/'+a.instagram+'/instagram-connect',{});instagramWindow.location=result.url;}
  catch(error){instagramWindow.close();throw error;}
 }
 if('add'in a)edit();if(a.edit)edit(a.edit);if('login'in a)connect();if('refresh'in a){await reload();msg('Activity refreshed');}
 if(a.key||a.revoke){const slug=a.key||a.revoke;const c=channels.find(x=>x.slug===slug);
 if(demo){msg('Configure the live workspace to issue agent keys.');return;}
 modal(a.revoke?'Revoke agent key':c.agentKey?'Rotate agent key':'Create agent key','<p>'+esc(c.name)+(c.agentKey?' agents using the current key will lose access.':' will receive a channel-scoped agent key.')+'</p>',a.revoke?'Revoke':'Generate key',async()=>{
 const result=await api('channels/'+slug+'/'+(a.revoke?'revoke':'key'),{});await reload();
 if(result.key){$('#fields').innerHTML='<p>Copy this key now. It is shown once.</p><pre>'+esc(result.key)+'</pre>';$('#submit').textContent='Done';onSubmit=()=>false;return true;}
 });}
 if(a.dispatch){b.disabled=true;const [id,p]=a.dispatch.split('/');try{await api('videos/'+id+'/dispatch/'+p,{});}finally{await reload();}}
 if(a.publishChoice){
  const [id,choice]=a.publishChoice.split('/');
  await publishVideo(id,choice);
 }
 if(a.addTarget){
  const [id,p]=a.addTarget.split('/');
  const caption=b.closest('.publish-popover')?.querySelector('[name="description"]')?.value.trim();
  if(!caption)throw Error('Enter a description before adding the target.');
  await api('videos/'+id+'/targets/'+p,{[p+'Description']:caption});
  await reload();msg((p==='youtube'?'YouTube':'Instagram')+' target added. Use Publish when ready.');
 }
 if(a.review){
  b.closest('.status-popover')?.hidePopover();
  const [id,p]=a.review.split('/');
  const job=jobs.find(j=>j.id===id),clipUrl=job?.targets[p]?.url;
  const clip=clipUrl?'<label>Published clip link<input id="reviewClipLink" readonly value="'+esc(clipUrl)+'"></label><p><a target="_blank" rel="noopener noreferrer" href="'+esc(clipUrl)+'">Open clip ↗</a> <button type="button" class="textbtn" data-copy-review-link>Copy link</button></p>':'<p>The published clip link is unavailable. Refresh Activity before resolving.</p>';
  const campaign=a.campaign?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(a.campaign)+'">Open Content Rewards campaign ↗</a></p>':'';
  modal('Reconcile browser submission','<p>Stop the worker and check this exact post in the campaign’s Submissions list.</p>'+clip+campaign+'<label>What did you find?<select required name="outcome"><option value="">Choose an outcome</option><option value="received">The campaign received this post</option><option value="absent">The post is absent — allow retry</option></select></label>','Save outcome',async d=>{await api('videos/'+id+'/submission/'+p,{step:'resolve',outcome:d.outcome,campaignUrl:a.campaign});await reload();});
 }
 if(a.link)modal('Attach published Reel',field('Instagram permalink','url','','required type="url"'),'Attach link',async d=>{await api('videos/'+a.link+'/permalink/instagram',d);await reload();});
 }catch(err){errorMsg(err.message);}
});
window.addEventListener('message',async event=>{
 if(event.origin!==location.origin)return;
 if(event.source===youtubeWindow && event.data?.type==='youtube-connection'){
  youtubeWindow.close();
  youtubeWindow=null;
  if(event.data.connected){
   $('#modal').close();
   try{await reload();msg('YouTube connected');}catch(error){errorMsg(error.message);}
  }else{errorMsg(event.data.error || 'YouTube connection cancelled.');}
 }
 if(event.source===instagramWindow && event.data?.type==='instagram-connection'){
  instagramWindow.close();
  instagramWindow=null;
  if(event.data.connected){
   $('#modal').close();
   try{await reload();msg('Instagram connected');}catch(error){errorMsg(error.message);}
  }else{errorMsg(event.data.error || 'Instagram connection cancelled.');}
 }
});
document.addEventListener('change',e=>{
 if(e.target.id==='rewardFilter'){rewardFilter=e.target.value;activityPage=1;render();}
 if(e.target.id==='platformFilter'){platformFilter=e.target.value;activityPage=1;render();}
 if(e.target.id==='activityPageSize'){activityPageSize=Number(e.target.value)||25;activityPage=1;render();}
});
setInterval(()=>{if(admin && page==='rewards' && !$('#modal').open)reload().catch(()=>{});},30000);
window.addEventListener('hashchange',render);
window.addEventListener('beforeunload',e=>{
 if(publisher.hasActive()){
  e.preventDefault();
  e.returnValue='';
 }
});
try{const s=await api('status');demo=!s.configured;if(demo){example();}else{admin=(await api('auth/session')).authenticated;if(admin)await reload();}render();}catch{ $('#content').innerHTML='<h1>Workspace unavailable</h1><p>Check the server connection and reload.</p>'; }
