import {createPublisher} from './publishing.js';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={Overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',Channels:'<rect x="3" y="7" width="18" height="14" rx="3"/><path d="M7 3h10m-6 8 5 3-5 3z"/>','API keys':'<circle cx="8" cy="9" r="5"/><path d="m12 12 8 8 2-2-2-2 1-2-2-1"/>',Activity:'<path d="M2 12h4l3-7 5 14 3-7h5"/>',guide:'<path d="M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v14"/>',route:'<circle cx="4" cy="12" r="2"/><circle cx="20" cy="5" r="2"/><circle cx="20" cy="19" r="2"/><path d="M6 12h4q3 0 3-4t5-3M10 12q3 0 3 4t5 3"/>',wave:'<path d="M2 10v4m4-8v12m4-15v18m4-16v14m4-11v8m4-6v4"/>',clap:'<path d="m3 8 17-5 1 5-17 5zM4 13h17v8H4zM7 7l3 3m3-5 3 3"/>',youtube:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',instagram:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.1"/>',send:'<path d="m2 11 19-8-6 18-4-7-9-3zm9 3 10-11"/>',box:'<path d="m3 7 9-5 9 5-9 5zM3 7v10l9 5 9-5V7m-9 5v10"/>'};
const icon=(k,cl='')=>'<svg aria-hidden="true" class="icon '+cl+'" viewBox="0 0 24 24">'+paths[k]+'</svg>';
const pages={overview:'Overview',rewards:'Clipping accounts',activity:'Activity',schedules:'Schedules',guide:'API guide'};
$('#nav').innerHTML=Object.entries(pages).map(([k,v])=>'<a href="#'+k+'">'+icon(k==='guide'?'guide':k==='rewards'?'box':k==='schedules'?'route':v)+v+'</a>').join('');
let demo=false,admin=false,channels=[],jobs=[],rewardAccounts=[],schedules=[],rewardFilter='',platformFilter='',page='overview',activityPage=1,activityPageSize=25,onSubmit,youtubeWindow,instagramWindow;
const publisher=createPublisher({
 step:(id,platform)=>api('videos/'+id+'/publish/'+platform,{}),
 onUpdate:job=>{jobs=jobs.map(existing=>existing.id===job.id?job:existing);render();},
 onState:()=>render()
});
let toastTimer;
const msg=(s,duration=3500)=>{clearTimeout(toastTimer);const toast=$('#toast');toast.setAttribute('popover','manual');toast.textContent=s;if(toast.matches(':popover-open'))toast.hidePopover();toast.showPopover();toastTimer=setTimeout(()=>{toast.hidePopover();toast.textContent='';},duration);};
const errorMsg=s=>msg(s,12000);
async function api(path,body,method=body?'POST':'GET'){
 const res=await fetch('/api/v1/'+path,{method,credentials:'same-origin',headers:{'X-ClipRelay-Request':'1',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
 const data=await res.json();if(!res.ok){if(res.status===401){admin=false;render();}throw Error(data.error);}return data;
}
function example(){
 channels=[{name:'PodPulse',slug:'podpulse'},{name:'EntertainmentClips',slug:'entertainmentclips'}];
 jobs=[];
}
let suspendedChannels=false;
function modal(title,html,button,fn,opts={}){
 const panel=$('#accountChannels');
 if(panel?.open){suspendedChannels=true;panel.close();}
 $('#modal').classList.remove('offcanvas');
 $('#dialogTitle').textContent=title;$('#fields').innerHTML=html;$('#err').textContent='';
 $('#submit').textContent=button;$('#submit').classList.toggle('danger',Boolean(opts.danger));$('#submit').disabled=Boolean(opts.submitDisabled);
 $('#cancel').hidden=!opts.showCancel;
 onSubmit=fn;$('#modal').showModal();
}
function confirmModal(title,html,button,fn,opts={}){
 modal(title,html,button,fn,{danger:true,showCancel:true,...opts});
}
$('#close').onclick=()=>$('#modal').close();
$('#cancel').onclick=()=>$('#modal').close();
$('#modal').addEventListener('close',()=>{
 if(suspendedChannels){suspendedChannels=false;showAccountChannels($('#accountChannels').dataset.account);}
 const toast=$('#toast');
 if(toast.matches(':popover-open')){toast.hidePopover();toast.showPopover();}
});
$('#form').onsubmit=async e=>{e.preventDefault();$('#submit').disabled=true;try{const keep=await onSubmit(Object.fromEntries(new FormData(e.target)));if(!keep)$('#modal').close();}catch(err){$('#err').textContent=err.message;}finally{$('#submit').disabled=false;}};
function field(label,name,value='',attrs=''){return '<label>'+label+'<input name="'+name+'" value="'+esc(value)+'" '+attrs+'></label>';}
function connect(){modal('Unlock workspace',field('Workspace admin token','token','','type="password" required autocomplete="current-password"')+'<label class="policy-consent"><input type="checkbox" required name="policyConsent"> <span>I agree to the <a href="/privacy.html" target="_blank" rel="noopener">Privacy Policy</a> and <a href="/terms.html" target="_blank" rel="noopener">Terms of Service</a>, including the YouTube Terms of Service.</span></label>','Unlock',async d=>{await api('auth/login',{token:d.token});admin=true;await reload();});}
async function reload(){
 if(!demo){
  const prevLogos=new Map(channels.filter(c=>c.logo).map(c=>[c.slug,c.logo]));
  const r=await api('overview');
  channels=r.channels.map(c=>prevLogos.has(c.slug)?{...c,logo:prevLogos.get(c.slug)}:c);
  jobs=r.jobs;rewardAccounts=r.rewardAccounts || [];schedules=r.schedules || [];
 }
 render();
 if(!demo && admin)loadChannelLogos();
}
function logoHtml(c,index=0){
 return '<span class="logo '+(index%2?'b':'')+'" data-channel-logo="'+esc(c?.slug || '')+'">'+(c?.logo?logoImage(c.logo):icon(index%2?'clap':'wave'))+'</span>';
}
function syncChannelLogos(){
 for(const c of channels){
  if(!c.logo)continue;
  document.querySelectorAll('[data-channel-logo]').forEach(el=>{
   if(el.dataset.channelLogo===c.slug)el.innerHTML=logoImage(c.logo);
  });
 }
}
async function loadChannelLogos(){
 const current=channels;
 await Promise.all(current.filter(c=>c.youtube || c.instagram).map(async c=>{try{const result=await api('channels/'+c.slug+'/logo',{});c.logo=result.logo;}catch{/* Keep the default icon if the provider is unavailable. */}}));
 if(channels===current && admin){render();syncChannelLogos();}
}
function rewardOptions(selected='',empty='No clipping account',platform='contentrewards'){
 return '<option value="">'+esc(empty)+'</option>'+rewardAccounts.filter(a=>!platform || a.platform===platform).map(a=>'<option value="'+esc(a.id)+'"'+(a.id===selected?' selected':'')+'>'+esc(a.name)+'</option>').join('');
}
function rewardName(id){return rewardAccounts.find(a=>a.id===id)?.name || 'Unassigned';}
function rewardKind(platform){return platform==='contentrewards'?'Content Rewards':platform==='vyro'?'Vyro':platform || 'Unknown';}
function clippingPlatforms(account){return account.platforms?.length?account.platforms:[account.platform || 'contentrewards'];}
function clippingPlatformTags(account){return '<div class="clipping-tags">'+clippingPlatforms(account).map(platform=>'<span class="pill">'+esc(rewardKind(platform))+'</span>').join('')+'</div>';}
function workerLastSeen(value){
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return 'Unknown';
 const month=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][date.getMonth()];
 const pad=value=>String(value).padStart(2,'0');
 return month+' '+pad(date.getDate())+' '+date.getFullYear()+'  '+pad(date.getHours())+':'+pad(date.getMinutes())+':'+pad(date.getSeconds());
}
function rewardProfileStatus(account){
 const saved=account.worker?.hasBrowserProfile;
 const label=saved===true?'Profile saved · login not verified':saved===false?'No saved profile':'Not checked yet';
 return '<div class="clipping-tags">'+clippingPlatforms(account).map(platform=>'<span class="profile-status '+(saved===true?'saved':saved===false?'missing':'unknown')+'">'+esc(rewardKind(platform))+' · '+label+'</span>').join('')+'</div><small class="sub">One shared browser profile. Website logins may need renewal.</small>';
}
function linkedChannelsForAccount(accountId){return channels.filter(c=>c.rewardAccountId===accountId || Object.values(c.rewardAccountIds || {}).includes(accountId));}
function actionIcon(name){
 const shapes={copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',edit:'<path d="m15 4 5 5M4 20l4-1L20 7a2 2 0 0 0-5-5L3 14l-1 6z"/>',channels:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',arrow:'<path d="m9 5 7 7-7 7"/>',platform:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a18 18 0 0 1 0 18 18 18 0 0 1 0-18"/>',trash:'<path d="M3 6h18M8 6V4h8v2m-9 0 1 14h8l1-14M10 11v6m4-6v6"/>'};
 return '<svg class="action-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+shapes[name]+'</svg>';
}
function clippingAccountActions(account){
 const id='clipping-actions-'+account.id,sub=id+'-copy';
 return '<button type="button" class="account-actions-trigger" popovertarget="'+esc(id)+'" aria-label="Actions for '+esc(account.name)+'" data-account-actions="'+esc(id)+'"><span aria-hidden="true">⋮</span></button><div id="'+esc(id)+'" class="account-actions-menu" popover="auto" aria-label="Actions for '+esc(account.name)+'"><button type="button" data-edit-reward="'+esc(account.id)+'">'+actionIcon('edit')+'Edit name</button><button type="button" data-view-channels="'+esc(account.id)+'">'+actionIcon('channels')+'View channels</button><button type="button" popovertarget="'+esc(sub)+'" data-copy-submenu="'+esc(sub)+'">'+actionIcon('copy')+'<span>Copy command</span><span class="submenu-arrow">'+actionIcon('arrow')+'</span></button><div id="'+esc(sub)+'" class="account-actions-menu account-copy-submenu" popover="auto" aria-label="Copy platform login command">'+clippingPlatforms(account).map(p=>'<button type="button" data-copy-reward-login="'+esc(account.id)+'" data-login-platform="'+esc(p)+'">'+actionIcon('platform')+esc(rewardKind(p))+'</button>').join('')+'</div><button type="button" class="danger-item" data-delete-reward="'+esc(account.id)+'">'+actionIcon('trash')+'Delete account</button></div>';
}
function rewardAccountsTable(){
 if(!rewardAccounts.length)return '<div class="box empty">Add a clipping account, sign in on the worker, then assign channels to it.</div>';
 return '<div class="box"><table class="table"><thead><tr><th scope="col">Account</th><th scope="col">Clipping platforms</th><th scope="col">Channels</th><th scope="col">Browser profile</th><th scope="col">Home worker</th><th scope="col">Actions</th></tr></thead><tbody>'+rewardAccounts.map(a=>'<tr><td>'+esc(a.name)+'<small class="sub">'+esc(a.id)+'</small></td><td>'+clippingPlatformTags(a)+'</td><td>'+linkedChannelsForAccount(a.id).length+'</td><td>'+rewardProfileStatus(a)+'</td><td>'+(a.platform==='vyro'?'—':(a.worker?.online?'Online · '+esc(a.worker.state):'Offline')+(a.worker?.lastSeen?'<small class="sub">Last seen '+esc(workerLastSeen(a.worker.lastSeen))+'</small>':''))+'</td><td>'+clippingAccountActions(a)+'</td></tr>').join('')+'</tbody></table></div>';
}
function rewardFilterControl(){return '<label>Clipping account <select id="rewardFilter">'+rewardOptions(rewardFilter,'All clipping accounts',null)+'</select></label>';}
function platformFields(account){
 const selected=clippingPlatforms(account);
 return '<fieldset><legend>Clipping platforms</legend>'+['contentrewards','vyro'].map(p=>'<label class="platform-choice"><input type="checkbox" data-clipping-platform="'+p+'"'+(selected.includes(p)?' checked':'')+(account.id && selected.includes(p)?' disabled':'')+'>'+rewardKind(p)+'</label>').join('')+'</fieldset><p>Platform logins share this clipping account’s browser profile.</p>';
}
function editReward(id){
 const account=rewardAccounts.find(a=>a.id===id) || {};
 modal(id?'Edit clipping account':'Add clipping account',field('Account name','name',account.name,'required maxlength="100"')+field('Account ID (Gmail)','id',account.id,id?'readonly':'required type="email" maxlength="74" placeholder="creator@gmail.com"')+platformFields(account),'Save',async d=>{
   d.id=(id || d.id).trim().toLowerCase();
   if(!/^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/.test(d.id) || d.id.includes('..'))throw Error('Clipping account ID must be a valid email address ending with @gmail.com.');
   d.platforms=[...document.querySelectorAll('[data-clipping-platform]:checked')].map(input=>input.dataset.clippingPlatform);
   if(!d.platforms.length)throw Error('Select at least one clipping platform.');
   d.platform=account.platform || d.platforms[0];
   if(demo){if(!id && rewardAccounts.some(a=>a.id===d.id))throw Error('Account ID is already in use.');if(id)Object.assign(account,d);else rewardAccounts.push(d);}
   else await api('reward-accounts'+(id?'/'+encodeURIComponent(id):''),d);
   await reload();
 });
}
let copyTimers=new WeakMap(),campaignRowSeq=0;
function confirmDeleteReward(id){
 const account=rewardAccounts.find(a=>a.id===id);if(!account)return;
 const linked=linkedChannelsForAccount(id);
 const linkedSlugs=new Set(linked.map(c=>c.slug));
 const uploadCount=jobs.filter(j=>linkedSlugs.has(j.channel)).length;
 const parts=[];
 if(linked.length)parts.push('Its <strong>'+linked.length+'</strong> linked channel'+(linked.length===1?'':'s')+' will be unlinked (not deleted)');
 if(uploadCount)parts.push('<strong>'+uploadCount+'</strong> linked upload'+(uploadCount===1?'':'s')+' (including stored video and thumbnail files) will be permanently deleted');
 const detail=parts.length?parts.join(' and ')+'.':'This clears its saved worker status.';
 const html='<p>Are you sure you want to permanently delete clipping account <strong>'+esc(account.name)+'</strong> (<code>'+esc(account.id)+'</code>)? '+detail+' This cannot be undone.</p>';
 confirmModal('Delete clipping account',html,'Delete account',async()=>{
  if(demo){
   rewardAccounts=rewardAccounts.filter(a=>a.id!==id);
   jobs=jobs.filter(j=>!linkedSlugs.has(j.channel));
   for(const c of channels){
    if(c.rewardAccountId===id)delete c.rewardAccountId;
    if(c.rewardAccountIds)c.rewardAccountIds=Object.fromEntries(Object.entries(c.rewardAccountIds).filter(([,v])=>v!==id));
   }
  }
  else await api('reward-accounts/'+encodeURIComponent(id),undefined,'DELETE');
  if($('#accountChannels').dataset.account===id){suspendedChannels=false;delete $('#accountChannels').dataset.account;}
  await reload();msg('Clipping account deleted');
 });
}
function confirmDeleteChannel(slug){
 const c=channels.find(x=>x.slug===slug);if(!c)return;
 const videoCount=jobs.filter(j=>j.channel===slug).length;
 const html='<p>Are you sure you want to permanently remove channel <strong>'+esc(c.name)+'</strong> (<code>/'+esc(c.slug)+'/</code>)'+(videoCount?' and delete its <strong>'+videoCount+'</strong> upload'+(videoCount===1?'':'s')+' (including stored video and thumbnail files)':' and its campaign settings')+'? This cannot be undone.</p>';
 confirmModal('Remove channel',html,'Remove channel',async()=>{
  if(demo){channels=channels.filter(x=>x.slug!==slug);jobs=jobs.filter(j=>j.channel!==slug);}
  else await api('channels/'+encodeURIComponent(slug),undefined,'DELETE');
  await reload();msg('Channel removed');
 });
}
function detectCampaignPlatform(url){
 if(typeof url!=='string')return null;
 try{
  const parsed=new URL(url.trim());
  if(parsed.protocol!=='https:' || parsed.username || parsed.password)return null;
  const host=parsed.hostname.toLowerCase();
  if(host==='contentrewards.com' && /^\/c\/campaigns\//i.test(parsed.pathname))return 'contentrewards';
  if(host==='vyro.com' || host.endsWith('.vyro.com'))return 'vyro';
 }catch{}
 return null;
}
function updateCampaignRowPlatform(row){
 const badge=row?.querySelector('[data-campaign-platform-pill]');
 if(!badge)return;
 const url=row.querySelector('[data-campaign-url]')?.value || '';
 const platform=detectCampaignPlatform(url);
 badge.hidden=!platform;
 badge.textContent=platform?rewardKind(platform):'';
 badge.dataset.platform=platform || '';
}
function campaignRow(c={}){
 const inputId='campaign-name-'+(++campaignRowSeq);
 const platform=detectCampaignPlatform(c.url) || c.platform || '';
 return '<div class="campaign-row" data-campaign-id="'+esc(c.id || '')+'"><div class="campaign-row-head"><span class="pill campaign-platform-pill" data-campaign-platform-pill data-platform="'+esc(platform)+'"'+(platform?'':' hidden')+'>'+esc(platform?rewardKind(platform):'')+'</span><button type="button" class="textbtn" data-remove-campaign>Remove campaign</button></div><div class="copy-field"><label for="'+inputId+'" class="copy-label">Campaign name</label><div class="copy-group"><input id="'+inputId+'" class="copy-input" data-campaign-name value="'+esc(c.name)+'" maxlength="150" placeholder="Summer campaign" required><button type="button" class="copy-btn" data-copy-campaign-name aria-label="Copy campaign name"><svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span class="btn-text">Copy</span></button></div><span class="sr-only" data-copy-status aria-live="polite"></span></div><label>Campaign URL<input data-campaign-url value="'+esc(c.url)+'" type="url" placeholder="https://contentrewards.com/c/campaigns/... or https://app.vyro.com/campaigns/..." required></label></div>';
}
function keyStatusBadge(active){
 return '<span class="tag '+(active?'status-success':'status-neutral')+'">'+(active?'Active':'No key')+'</span>';
}
function agentKeyButtons(c){
 return '<div class="key-actions"><button type="button" class="secondary btn-sm" data-key="'+esc(c.slug)+'">'+icon('API keys')+(c.agentKey?'Rotate key':'Create key')+'</button>'+(c.agentKey?'<button type="button" class="danger-outline btn-sm" data-revoke="'+esc(c.slug)+'">Revoke</button>':'')+'</div>';
}
function agentKeySectionHtml(c){
 return '<div class="account-head"><h3>'+icon('API keys')+'Agent API key</h3>'+keyStatusBadge(c.agentKey)+'</div><p>Issue a channel-scoped Bearer token for uploading and publishing videos.</p>'+agentKeyButtons(c);
}
function syncChannelKeyUI(slug){
 const c=channels.find(x=>x.slug===slug);if(!c)return;
 document.querySelectorAll('[data-channel-key-row]').forEach(el=>{
  if(el.dataset.channelKeyRow===slug)el.innerHTML='<div class="channel-key-label">'+icon('API keys')+'<span>Agent API key</span>'+keyStatusBadge(c.agentKey)+'</div>'+agentKeyButtons(c);
 });
 document.querySelectorAll('[data-drawer-key-section]').forEach(el=>{
  if(el.dataset.drawerKeySection===slug)el.innerHTML=agentKeySectionHtml(c);
 });
}
function logoImage(logo){return typeof logo==='string' && /^data:image\/(png|jpeg|webp);base64,/.test(logo)?'<img src="'+esc(logo)+'" alt="" width="43" height="43" decoding="async">':icon('wave');}
function edit(slug,accountId){
 if(!demo&&!admin)return connect();
 const c=channels.find(x=>x.slug===slug)||{};
 const secret=(label,key)=>field(label,key,'','type="password" autocomplete="new-password" '+(c[key]?'placeholder="Saved · leave blank to keep"':''));
 const parent=rewardAccounts.find(a=>a.id===accountId);
 if(!slug && !parent){location.hash='rewards';return;}
 const existingCampaigns=c.campaigns ?? (c.campaignUrls || []).map(url=>({name:url.split('/').filter(Boolean).pop(),url}));
 const accountBanner=!slug && parent?'<div class="assigned-account-banner"><div><span class="assigned-account-label">Clipping account</span><strong>'+esc(parent.name)+'</strong><small class="sub">'+esc(parent.id)+'</small></div>'+clippingPlatformTags(parent)+'</div>':'';
 const channelIdentity=slug?'<div class="channel-drawer-identity">'+logoHtml(c,channels.indexOf(c))+'<div><strong>'+esc(c.name)+'</strong><span class="mono">/'+esc(c.slug)+'/</span></div></div>':'';
 const apiKeySection=slug?'<section class="account api-key-section" data-drawer-key-section="'+esc(slug)+'">'+agentKeySectionHtml(c)+'</section>':'';
 const fields=channelIdentity+accountBanner+field('Channel name','name',c.name,'required maxlength="100"')+field('R2 folder','slug',c.slug,slug?'readonly':'required pattern="[a-z0-9](?:[a-z0-9]|-){0,47}" placeholder="podpulse"')+'<section class="campaigns-section"><h3>Campaigns</h3><div id="campaignRows">'+existingCampaigns.map(campaignRow).join('')+'</div><button type="button" class="secondary" data-add-campaign>Add campaign</button><p>Give each campaign a unique name and URL (Content Rewards or Vyro). The platform is detected automatically from the URL.</p></section>'+
 ('<section class="account"><h3>YouTube</h3><p>'+esc(c.youtubeTitle || (c.youtube?'Connected':'Connect your YouTube channel to publish videos.'))+'</p>'+(slug?'<button type="button" class="secondary" data-youtube="'+esc(slug)+'">'+(c.youtube?'Reconnect YouTube':'Connect YouTube')+'</button>':'<p>Save this channel to connect YouTube.</p>')+'</section>'+
 '<section class="account"><h3>Instagram</h3><p>'+esc(c.instagramTitle || (c.instagram?'Connected':'Connect your Instagram account to publish Reels.'))+'</p>'+(slug?'<button type="button" class="secondary" data-instagram="'+esc(slug)+'">'+(c.instagram?'Reconnect Instagram':'Connect Instagram')+'</button>':'<p>Save this channel to connect Instagram.</p>')+'</section><p>Each YouTube or Instagram account can be connected to only one channel.</p>'+apiKeySection+'<details><summary>Alternative webhook delivery</summary>'+field('Campaign ID','campaign',c.campaign)+field('Submission webhook URL','webhook',c.webhook,'type="url"')+secret('Webhook bearer token','webhookToken')+'</details>'+(slug?'<section class="account danger-zone"><h3>Remove channel</h3><p>Permanently remove this channel and all uploads linked to it.</p><button type="button" class="danger-outline" data-delete-channel="'+esc(slug)+'">'+actionIcon('trash')+'Remove channel</button></section>':''));
 modal(slug?'Edit channel':'Add channel',fields,slug?'Save changes':'Create channel',async d=>{
  if(!slug && parent){d.rewardAccountIds=Object.fromEntries(clippingPlatforms(parent).map(p=>[p,parent.id]));if(clippingPlatforms(parent).includes('contentrewards'))d.rewardAccountId=parent.id;}
  d.campaigns=[...document.querySelectorAll('#campaignRows .campaign-row')].map(row=>({...(row.dataset.campaignId?{id:row.dataset.campaignId}:{}),name:row.querySelector('[data-campaign-name]').value.trim(),url:row.querySelector('[data-campaign-url]').value.trim()}));
  if(demo){if(!slug&&channels.some(x=>x.slug===d.slug))throw Error('That folder is already in use.');if(slug)Object.assign(c,d);else channels.push(d);}
  else{for(const k of ['youtube','instagram','webhookToken'])if(!d[k])delete d[k];await api('channels'+(slug?'/'+slug:''),d);}
  await reload();if(accountId)showAccountChannels(accountId);msg(slug?'Channel updated':'Channel created');});
 $('#modal').classList.add('offcanvas');
}
const flow='<section class="flow"><div class="panelHead"><h2>'+icon('route')+' Publishing pipeline</h2><span class="micro">ROUTE MAP</span></div><svg class="route" viewBox="0 0 750 162" role="img" aria-label="Agent sends video to R2, which distributes to YouTube and Instagram and delivers links to campaigns"><defs><linearGradient id="lid" x2="1" y2="1"><stop stop-color="#d8cdff"/><stop offset="1" stop-color="#8c6bff"/></linearGradient><linearGradient id="side"><stop stop-color="#795bd1"/><stop offset="1" stop-color="#b099ff"/></linearGradient></defs><g fill="none" stroke="#9884c8" stroke-width="1.5" stroke-dasharray="4 5"><path d="M84 70H315M385 70h33q14 0 14-14v-9q0-12 13-12h36m-96 35h33q14 0 14 14v9q0 12 13 12h36M596 35h15q12 0 12 12v10q0 13 14 13h20m-61 35h15q12 0 12-12V83q0-13 14-13"/></g><g fill="#b49bff"><circle cx="207" cy="70" r="3"/><circle cx="429" cy="61" r="3"/><circle cx="621" cy="91" r="3"/></g><g transform="translate(39 47)"><rect width="48" height="45" rx="11" fill="#373246" stroke="#77668c"/><path d="m13 15 7 7-7 7m11 0h10" fill="none" stroke="#d1bbff" stroke-width="3"/></g><text x="63" y="116" text-anchor="middle">LLM agent</text><text class="mini" x="63" y="131" text-anchor="middle">Upload API</text><g transform="translate(351 62)"><ellipse cy="33" rx="54" ry="14" fill="#a282ff" opacity=".12"/><path d="m-43 3 43-22 43 22v12L0 37l-43-22z" fill="url(#side)"/><path d="m-43 3 43-22 43 22L0 25z" fill="#ba9fff"/><path d="m-43 -10 43-22 43 22V2L0 24-43 2z" fill="url(#side)"/><path d="m-43-10 43-22 43 22L0 12z" fill="url(#lid)"/><path d="m-12-10 12-6 12 6-12 6z" fill="#7858ce"/></g><text x="351" y="121" text-anchor="middle">Cloudflare R2</text><text class="mini" x="351" y="137" text-anchor="middle">Channel folders</text><g fill="#393445" stroke="#71657e"><rect x="479" y="19" width="118" height="32" rx="8"/><rect x="479" y="89" width="118" height="32" rx="8"/><rect x="655" y="47" width="46" height="45" rx="11"/></g><rect x="490" y="28" width="20" height="14" rx="4" fill="#fb656f"/><path d="m498 31 6 4-6 4" fill="white"/><g stroke="#ef8fc0" fill="none" stroke-width="2"><rect x="491" y="97" width="16" height="16" rx="4"/><circle cx="499" cy="105" r="3"/></g><text x="517" y="40">YouTube</text><text x="517" y="110">Instagram</text><path d="m667 70 8 7 15-17" fill="none" stroke="#a0e8c0" stroke-width="3"/><text x="678" y="116" text-anchor="middle">Campaign</text><text class="mini" x="678" y="131" text-anchor="middle">Post link</text></svg></section>';
function heading(title,desc,btn=''){return '<div class="heading"><div><h1>'+title+'</h1><p>'+desc+'</p></div>'+btn+'</div>';}
const add='<button class="primary" data-manage-accounts>Manage clipping accounts</button>';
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
 page=location.hash.slice(1);if(page==='channels'){location.hash='rewards';page='rewards';}if(!pages[page])page='overview';$('#crumb').textContent=pages[page];document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+page));
 $('#mode').textContent=demo?'Preview mode':admin?'Administrator':'Locked';$('#modeTop').textContent=demo?'Demo workspace':'Live workspace';
 const signout=$('#signout');if(signout)signout.hidden=!admin;
 let html='';
 if(!demo&&!admin)html=heading('Publishing workspace','Unlock this workspace to manage channels and agent uploads.','<button class="primary" data-login>Unlock workspace</button>')+flow;
 else if(page==='overview')html=heading('Publishing overview','Monitor your channels, video uploads, and campaign deliveries.',add)+flow+'<div class="stats">'+stat('Channels',channels.length,'Channels','')+stat('Video uploads',jobs.length,'box','teal')+stat('Campaign deliveries',jobs.flatMap(j=>Object.values(j.targets)).flatMap(d=>d.submissions?.length?d.submissions:[d]).filter(s=>s.status==='Delivered').length,'send','amber')+'</div>'+section('Your channels','rewards','Manage clipping accounts')+cards(channels.slice(0,4))+section('Recent activity','activity','View activity')+table(jobs.slice(0,4));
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
 else if(page==='rewards')html=heading('Clipping accounts','Manage the clipping accounts connected to your channels.','<button class="primary" data-add-reward>＋ Add clipping account</button>')+'<div class="box docs"><p>Sign in on the worker with <code>npm run login -- &lt;account-id&gt; --platform &lt;platform&gt;</code>. Copy the command from the account’s row below. Use each browser profile only for its matching clipping account.</p></div>'+rewardAccountsTable();
 else if(page==='schedules')html=heading('Schedules','Stored in PostgreSQL with the latest run result.','<button class="secondary" data-refresh>Refresh</button>')+scheduleTable();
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
 if(a.accountActions){const menu=document.getElementById(a.accountActions);const rect=b.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(rect.right-180,window.innerWidth-188))+'px';menu.style.top=Math.max(8,Math.min(rect.bottom+6,window.innerHeight-185))+'px';}
 if(a.copySubmenu){const menu=document.getElementById(a.copySubmenu);const rect=b.getBoundingClientRect();const width=Math.min(210,window.innerWidth-16);menu.style.width=width+'px';menu.style.left=Math.max(8,rect.right+width+8<window.innerWidth?rect.right+6:rect.left-width-6)+'px';menu.style.top=Math.max(8,Math.min(rect.top,window.innerHeight-menu.querySelectorAll('button').length*40-24))+'px';return;}
 if(b.closest('.account-actions-menu'))document.querySelectorAll('.account-actions-menu:popover-open').forEach(menu=>menu.hidePopover());
 try{
 if('manageAccounts'in a){location.hash='rewards';return;}
 if(a.viewChannels){showAccountChannels(a.viewChannels);return;}
 if('closeChannels'in a){$('#accountChannels').close();return;}
 if(a.addAccountChannel){edit(undefined,a.addAccountChannel);return;}
 if(a.accountChannel){edit(a.accountChannel,$('#accountChannels').dataset.account);return;}
 if(a.copyRewardLogin){
  const account=rewardAccounts.find(item=>item.id===a.copyRewardLogin);
  if(!account || !clippingPlatforms(account).includes(a.loginPlatform))return;
  const command='npm run login -- '+account.id+' --platform '+a.loginPlatform;
  try{await navigator.clipboard.writeText(command);}
  catch{
   const input=document.createElement('textarea');input.value=command;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
   const copied=document.execCommand('copy');input.remove();
   if(!copied)throw Error('Could not copy the command. Allow clipboard access and try again.');
  }
  msg(rewardKind(a.loginPlatform)+' login command copied');return;
 }
 if(a.copySlug){
  const slug=a.copySlug;
  try{await navigator.clipboard.writeText(slug);}
  catch{
   const input=document.createElement('textarea');input.value=slug;input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select();
   const copied=document.execCommand('copy');input.remove();
   if(!copied)throw Error('Could not copy the channel slug. Allow clipboard access and try again.');
  }
  const statusRegion=b.parentElement?.querySelector('[data-copy-status]');
  b.classList.add('copied');
  if(statusRegion)statusRegion.textContent='Channel slug copied to clipboard';
  clearTimeout(copyTimers.get(b));
  copyTimers.set(b,setTimeout(()=>{
   b.classList.remove('copied');
   if(statusRegion)statusRegion.textContent='';
  },2000));
  msg('Channel slug copied');
  return;
 }
 if('copyReviewLink'in a){
  const input=$('#reviewClipLink');
  try{await navigator.clipboard.writeText(input.value);msg('Clip link copied');}
  catch{input.focus();input.select();msg('Link selected. Press Ctrl+C to copy.');}
  return;
 }
 if('copyCampaignName'in a || 'copyApiKey'in a){
  const isKey='copyApiKey'in a;
  const fieldEl=b.closest('.copy-field');
  const input=fieldEl?.querySelector(isKey?'#generatedApiKey':'[data-campaign-name]');
  const btnText=b.querySelector('.btn-text');
  const statusRegion=fieldEl?.querySelector('[data-copy-status]');
  if(!input)return;
  try{await navigator.clipboard.writeText(input.value);}
  catch{input.focus();input.select();document.execCommand('copy');}
  input.focus();
  input.select();
  b.classList.add('copied');
  if(btnText)btnText.textContent='Copied!';
  if(statusRegion)statusRegion.textContent=isKey?'API key copied to clipboard':'Campaign name copied to clipboard';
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
 if('addReward'in a)editReward();if(a.editReward)editReward(a.editReward);if(a.deleteReward){confirmDeleteReward(a.deleteReward);return;}if(a.deleteChannel){confirmDeleteChannel(a.deleteChannel);return;}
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
 if(a.key||a.revoke){const slug=a.key||a.revoke;const c=channels.find(x=>x.slug===slug);if(!c)return;
 if(demo){msg('Configure the live workspace to issue agent keys.');return;}
 const isRevoke=Boolean(a.revoke);
 const preview='<div class="key-channel-preview">'+logoHtml(c,channels.indexOf(c))+'<div><strong>'+esc(c.name)+'</strong><span class="mono">/'+esc(c.slug)+'/</span></div>'+keyStatusBadge(c.agentKey)+'</div>';
 const body=preview+'<p>'+(isRevoke?'Agents using the current key for this channel will lose access immediately.':c.agentKey?'Rotating creates a new key. Agents using the current key will lose access immediately.':'Generate a channel-scoped Bearer token for uploading and publishing videos on this channel.')+'</p>';
 openKeyModal(isRevoke?'Revoke agent key':c.agentKey?'Rotate agent key':'Create agent key',body,isRevoke?'Revoke key':c.agentKey?'Rotate key':'Generate key',async()=>{
  const result=await api('channels/'+encodeURIComponent(slug)+'/'+(isRevoke?'revoke':'key'),{});
  await reload();syncChannelKeyUI(slug);
  if(result.key){
   $('#keyFields').innerHTML=preview+'<div class="key-once-banner"><strong>Save this key now</strong><span>For security, this key is shown only once.</span></div><div class="copy-field"><label for="generatedApiKey" class="copy-label">Agent API key</label><div class="copy-group"><input id="generatedApiKey" class="copy-input mono" readonly value="'+esc(result.key)+'"><button type="button" class="copy-btn" data-copy-api-key aria-label="Copy API key"><svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg><span class="btn-text">Copy</span></button></div><span class="sr-only" data-copy-status aria-live="polite"></span></div>';
   $('#keyCancel').hidden=true;
   $('#keySubmit').classList.remove('danger');
   $('#keySubmit').textContent='Done';
   keyOnSubmit=()=>false;
   return true;
  }
  msg('Agent key revoked');
 },{danger:isRevoke});}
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
document.addEventListener('input',e=>{
 if(e.target.matches('[data-campaign-url]'))updateCampaignRowPlatform(e.target.closest('.campaign-row'));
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

const keyDialog=document.createElement('dialog');
keyDialog.id='keyModal';keyDialog.className='key-dialog';
keyDialog.setAttribute('aria-labelledby','keyModalTitle');
keyDialog.innerHTML='<form id="keyForm"><div class="dialoghead"><h2 id="keyModalTitle"></h2><button type="button" class="iconbutton" id="keyClose" aria-label="Close">×</button></div><div id="keyFields"></div><p id="keyErr" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" id="keyCancel">Cancel</button><button type="submit" class="primary" id="keySubmit">Generate key</button></div></form>';
document.body.append(keyDialog);
let keyOnSubmit;
function openKeyModal(title,html,button,fn,opts={}){
 $('#keyModalTitle').textContent=title;$('#keyFields').innerHTML=html;$('#keyErr').textContent='';
 $('#keySubmit').textContent=button;$('#keySubmit').classList.toggle('danger',Boolean(opts.danger));$('#keySubmit').disabled=false;
 $('#keyCancel').hidden=false;
 keyOnSubmit=fn;
 if(!keyDialog.open)keyDialog.showModal();
}
$('#keyClose').onclick=()=>keyDialog.close();
$('#keyCancel').onclick=()=>keyDialog.close();
keyDialog.addEventListener('close',()=>{
 const toast=$('#toast');
 if(toast.matches(':popover-open')){toast.hidePopover();toast.showPopover();}
});
$('#keyForm').onsubmit=async e=>{
 e.preventDefault();
 $('#keySubmit').disabled=true;$('#keyErr').textContent='';
 try{const keep=await keyOnSubmit();if(!keep)keyDialog.close();}
 catch(err){$('#keyErr').textContent=err.message;}
 finally{$('#keySubmit').disabled=false;}
};

const channelsPanel=document.createElement('dialog');
channelsPanel.id='accountChannels';channelsPanel.className='offcanvas';
channelsPanel.setAttribute('aria-labelledby','accountChannelsTitle');document.body.append(channelsPanel);
function channelEntryCard(c,i){
 const ytLabel=c.youtubeTitle || (c.youtube?'Connected':'Not connected');
 const igLabel=c.instagramTitle || (c.instagram?'Connected':'Not connected');
 const campaignCount=(c.campaigns || c.campaignUrls)?.length || 0;
 return '<div class="channel-entry-card" data-channel-card="'+esc(c.slug)+'">'+
  '<div class="channel-entry">'+
   '<button type="button" class="channel-entry-open" data-account-channel="'+esc(c.slug)+'" aria-label="Open '+esc(c.name)+'"></button>'+
   '<div class="channel-entry-top">'+
    logoHtml(c,i)+
    '<div class="channel-entry-title"><strong>'+esc(c.name)+'</strong><div class="channel-slug-row"><span class="mono">/'+esc(c.slug)+'/</span><button type="button" class="slug-copy-btn" data-copy-slug="'+esc(c.slug)+'" aria-label="Copy channel slug '+esc(c.slug)+'" title="Copy slug"><svg class="icon-copy" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><svg class="icon-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg></button><span class="sr-only" data-copy-status aria-live="polite"></span></div></div>'+
    '<span class="arrow" aria-hidden="true">↗</span>'+
   '</div>'+
   '<div class="channel-entry-meta">'+
    '<span class="pill'+(c.youtube?'':' pill-muted')+'">'+icon('youtube','yt')+' '+esc(ytLabel)+'</span>'+
    '<span class="pill'+(c.instagram?'':' pill-muted')+'">'+icon('instagram','ig')+' '+esc(igLabel)+'</span>'+
    (campaignCount?'<span class="pill">'+campaignCount+' campaign'+(campaignCount===1?'':'s')+'</span>':'')+
   '</div>'+
  '</div>'+
  '<div class="channel-entry-key" data-channel-key-row="'+esc(c.slug)+'">'+
   '<div class="channel-key-label">'+icon('API keys')+'<span>Agent API key</span>'+keyStatusBadge(c.agentKey)+'</div>'+
   agentKeyButtons(c)+
  '</div>'+
  '<div class="channel-entry-footer">'+
   '<button type="button" class="textbtn" data-account-channel="'+esc(c.slug)+'">View details →</button>'+
   '<button type="button" class="danger-outline btn-sm" data-delete-channel="'+esc(c.slug)+'">'+actionIcon('trash')+'Remove channel</button>'+
  '</div>'+
 '</div>';
}
function showAccountChannels(accountId){
 const account=rewardAccounts.find(a=>a.id===accountId);if(!account)return;
 const linked=linkedChannelsForAccount(accountId);
 channelsPanel.dataset.account=accountId;
 channelsPanel.innerHTML='<div class="dialoghead"><div><h2 id="accountChannelsTitle">'+esc(account.name)+' · Channels</h2><small class="sub">'+esc(account.id)+' · '+linked.length+' channel'+(linked.length===1?'':'s')+'</small></div><button type="button" class="iconbutton" data-close-channels aria-label="Close channels">×</button></div><button type="button" class="primary" data-add-account-channel="'+esc(accountId)+'">＋ Add channel</button><div class="account-channel-list">'+(linked.length?linked.map((c,i)=>channelEntryCard(c,i)).join(''):'<p class="empty">No channels connected yet. Add a channel to get started.</p>')+'</div>';
 if(!channelsPanel.open && !$('#modal').open)channelsPanel.showModal();
}
