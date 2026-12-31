import {webhookSignature,workerPayload} from '../lib/worker-protocol.js';
import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
const records=new Map();
const uploadLogs=new Map(),objects=new Map();
const channelKeys=new Map();
const fail=(status,message)=>Object.assign(Error(message),{status});
mock.module('../lib/shorts.js',{namedExports:{inspectShorts:async()=>({width:1080,height:1920,duration:30,format:'shorts'})}});
mock.module('../lib/google-client.js',{namedExports:{youtubeClient:()=>{
 const request=async options=>{
  const res=await fetch(options.url,{method:options.method,headers:options.headers,body:options.data});
  if(res.status!==308 && !res.ok)throw Object.assign(Error('Google error'),{response:{status:res.status}});
  return {status:res.status,headers:res.headers,data:res.status===308?null:await res.json().catch(()=>null)};
 };
 return {auth:{request},youtube:{thumbnails:{set:async()=>({status:200,data:{}})},videos:{
  insert:async(params,options)=>{
   const res=await fetch(options.url+'?uploadType=resumable',{method:'POST',headers:options.headers,body:JSON.stringify(params.requestBody)});
   return {status:res.status,headers:res.headers,data:null};
  },
  list:async()=>({data:{items:[{status:{uploadStatus:'processed',privacyStatus:'public'},processingDetails:{processingStatus:'succeeded'}}]}})
 }}};
}}});
mock.module('../lib/storage.js',{namedExports:{
  createUploadLog:async input=>{let log=uploadLogs.get(input.requestId);if(!log){if([...uploadLogs.values()].some(l=>l.videoKey===input.videoKey || (input.thumbnailKey && l.thumbnailKey===input.thumbnailKey)))throw fail(409,'Filename used');log={...input,id:randomUUID(),status:'pending',assets:{}};uploadLogs.set(input.requestId,log);}return log.id;},
  readUploadLog:async id=>structuredClone([...uploadLogs.values()].find(l=>l.id===id)),
  updateUploadLog:async(id,status,assets)=>Object.assign([...uploadLogs.values()].find(l=>l.id===id),{status,assets}),
  objectInfo:async key=>objects.has(key)?objects.get(key):({bytes:3,contentType:key.endsWith('.jpg')?'image/jpeg':'video/mp4'}),
  listObjects:async prefix=>[...objects.entries()].filter(([k,v])=>v && (!prefix || k.startsWith(prefix))).map(([key,v])=>({key,lastModified:v.lastModified || new Date(),bytes:v.bytes || 0})),
  deleteObjects:async keys=>{const deleted=[];for(const key of keys){if(objects.has(key)){objects.delete(key);deleted.push(key);}}return {deleted,errors:[]};},
  listSchedules:async()=>[],startScheduleRun:async()=>randomUUID(),finishScheduleRun:async()=>{},
  fail,ready:()=>true,uploadURL:async key=>'https://storage.example/'+key,downloadURL:async()=>'https://storage.example/video',
  read:async name=>{if(!records.has(name))throw fail(404,'missing');return structuredClone(records.get(name));},
  save:async(name,value,tag)=>{const prev=records.get(name);if(prev?.tag!==tag)throw fail(409,'conflict');const next=randomUUID();records.set(name,{tag:next,value:structuredClone(value)});return next;},
  remove:async name=>{
   if(!records.delete(name))throw fail(404,'missing');
   const objectKeys=[];let deletedJobs=0,deletedUploads=0;
   const deleteUploadsForChannel=slug=>{
    for(const [k,r] of [...records.entries()]){
     if(k.startsWith('jobs/') && r.value.channel===slug){
      if(r.value.key)objectKeys.push(r.value.key);
      if(r.value.thumbnailKey)objectKeys.push(r.value.thumbnailKey);
      records.delete(k);deletedJobs++;
     }
    }
    for(const [k,r] of [...uploadLogs.entries()]){
     if(r.channel===slug){
      if(r.videoKey)objectKeys.push(r.videoKey);
      if(r.thumbnailKey)objectKeys.push(r.thumbnailKey);
      uploadLogs.delete(k);deletedUploads++;
     }
    }
   };
   if(name.startsWith('rewardAccounts/')){
    const id=name.slice('rewardAccounts/'.length);
    for(const [k,r] of records.entries()){
     if(!k.startsWith('channels/'))continue;
     const linked=r.value.rewardAccountId===id || Object.values(r.value.rewardAccountIds || {}).includes(id);
     if(!linked)continue;
     deleteUploadsForChannel(r.value.slug);
     if(r.value.rewardAccountId===id)r.value.rewardAccountId=null;
     if(r.value.rewardAccountIds)r.value.rewardAccountIds=Object.fromEntries(Object.entries(r.value.rewardAccountIds).filter(([,v])=>v!==id));
    }
   }else if(name.startsWith('channels/')){
    deleteUploadsForChannel(name.slice('channels/'.length));
   }
   return {deleted:true,deletedJobs,deletedUploads,objectKeys:[...new Set(objectKeys)]};
  },
  list:async type=>[...records.entries()].filter(([k])=>k.startsWith(type+'/')).map(([,r])=>structuredClone(r.value))
}});
const {default:handler}=await import('../api/relay.js');
process.env.ADMIN_TOKEN='admin-test';
process.env.CAMPAIGN_WEBHOOK_HOSTS='rewards.example';
async function call(path,token,body,id,headers={},method=body?'POST':'GET'){
  if((path==='videos'||path.startsWith('videos/'))&&token===process.env.ADMIN_TOKEN&&headers['x-test-expect-admin']!=='1'){
    let channel=body?.channel;
    if(!channel){
      const match=path.match(/^videos\/([^/]+)/);
      if(match)channel=records.get('jobs/'+match[1])?.value?.channel;
    }
    let key=channel&&channelKeys.get(channel);
    if(!key&&channel){
      for(let attempt=0;attempt<20&&!key;attempt++){
        if(records.has('channels/'+channel)){
          const keyResponse=await call('channels/'+channel+'/key',process.env.ADMIN_TOKEN,{});
          key=keyResponse.data?.key;
        }
        if(!key)await new Promise(resolve=>setTimeout(resolve,5));
      }
    }
    key ||= [...channelKeys.values()][0];
    if(key)token=key;
  }
  const req={url:'/api/v1/'+path,method,body,headers:{authorization:'Bearer '+token,'idempotency-key':id,...headers}};
  if(token?.account){
  const timestamp=String(Date.now()),instance=headers['x-worker-instance'] || body?.instance || '';
  const payload=workerPayload(req.method,'/api/v1/'+path,token.account,instance,body?JSON.stringify(body):'');
  req.headers={'x-worker-account':token.account,'x-worker-instance':instance,'x-cliprelay-timestamp':timestamp,'x-cliprelay-signature':webhookSignature(process.env.CLIPRELAY_SECRET,timestamp,payload),...headers};
 }
 const res={setHeader(){},status(n){this.code=n;return this;},json(data){this.data=data;}};
  await handler(req,res);
  const keyMatch=path.match(/^channels\/([^/]+)\/key$/);
  if(keyMatch&&res.data?.key)channelKeys.set(keyMatch[1],res.data.key);
  return res;
}
function browserAdminHeaders(){
 const token=randomBytes(32).toString('hex');
 const digest=value=>createHash('sha256').update(value).digest('hex');
 records.set('sessions/'+digest(token),{tag:'session',value:{expires:Date.now()+60000,adminVersion:digest(process.env.ADMIN_TOKEN)}});
 return {cookie:'cliprelay_session='+token,'x-cliprelay-request':'1'};
}
test('channel isolation, idempotent uploads, Reel processing and campaign retry',async t=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel={slug:'podpulse',name:'PodPulse',instagram:'test',instagramId:'123',campaign:'camp-1',webhook:'https://rewards.example/submit'};
 assert.equal((await call('channels',admin,channel)).code,200);
 assert.equal((await call('channels/podpulse',admin,{name:'PodPulse'})).code,200);
 const duplicateInstagram=await call('channels',admin,{slug:'manual-duplicate',name:'Duplicate',instagram:'token',instagramId:'123'});
 assert.equal(duplicateInstagram.code,409);
 assert.match(duplicateInstagram.data.error,/already connected to channel podpulse/);
 const key=(await call('channels/podpulse/key',admin,{})).data.key;
 assert.equal((await call('overview',key)).code,403);
 const id=randomUUID();
 const payload={channel:'podpulse',title:'Hello',caption:'PodPulse caption',hookText:'Hook teaser',description:'Full description',instagramDescription:'Instagram reel description',youtubeDescription:'YouTube shorts description',campaignName:'camp-1',videoFileName:'clip.mp4',thumbnailFileName:'cover.jpg',platforms:['instagram']};
 assert.equal((await call('videos',key,{...payload,channel:'other'},id)).code,403);
 const job=await call('videos',key,payload,id);
 assert.equal(job.data.objectKey,'podpulse/camp-1/clip.mp4');
 const unconfigured=await call('videos',key,{...payload,campaignName:'other'},randomUUID());
 assert.equal(unconfigured.code,400);
 assert.equal(unconfigured.data.error,'No named campaigns are configured on this channel.');
 assert.equal((await call('videos',key,payload,id)).data.id,id);
 assert.equal((await call('videos',key,{...payload,title:'Different'},id)).code,409);
 let published=0,deliveries=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   const address=String(url);
   if(address.endsWith('/media'))return Response.json({id:'container'});
   if(address.includes('?fields=status_code'))return Response.json({status_code:'FINISHED'});
   if(address.endsWith('/media_publish')){published++;return Response.json({id:'reel'});}
   if(address.includes('?fields=permalink'))return Response.json({permalink:'https://www.instagram.com/reel/abc/'});
   if(address.startsWith('https://rewards.example')){
     assert.equal(JSON.parse(opts.body).campaign_id,'camp-1');
     assert.equal(opts.headers['Idempotency-Key'],id+'-instagram');
     return new Response('',{status:++deliveries===1?503:200});
   }
   throw Error(address);
 });
 const step=()=>call('videos/'+id+'/publish/instagram',key,{});
 assert.equal((await step()).code,200);assert.equal((await step()).code,200);
 assert.equal((await step()).code,502);
 assert.equal((await step()).data.targets.instagram.status,'Delivered');
 assert.ok((await call('videos/'+id,key)).data.targets.instagram.deliveredAt);
 assert.equal((await step()).code,409);assert.equal(published,1);assert.equal(deliveries,2);
});
test('YouTube resumes from confirmed range and preserves final link',async t=>{
 const {advance}=await import('../lib/publish.js');
 let uploads=0;
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   if(url.includes('oauth2'))return Response.json({access_token:'access'});
   if(url.includes('uploadType'))return new Response(null,{headers:{location:'https://google.example/session'}});
   if(opts.headers.Range){assert.equal(opts.headers.Range,'bytes=2-4');return new Response('abc',{status:206});}
   if(opts.headers['Content-Range']==='bytes */5')return new Response(null,{status:308,headers:{range:'bytes=0-1'}});
   assert.equal(opts.headers['Content-Range'],'bytes 2-4/5');uploads++;return Response.json({id:'published'});
 });
 const d={},j={title:'Clip',key:'test.mp4',bytes:5};
 for(let i=0;i<3;i++)await advance('youtube',{youtube:'refresh'},j,d,async()=>{});
 assert.equal(uploads,1);assert.equal(d.url,'https://www.youtube.com/shorts/published');assert.equal(d.done,true);
});

test('browser submission claims prevent duplicate clicks and support reconciliation',async()=>{
 const id=randomUUID();
 const path='jobs/'+id;
 const target={url:'https://www.youtube.com/watch?v=test',done:true};
 records.set('rewardAccounts/test-account@gmail.com',{tag:'account',value:{id:'test-account@gmail.com',name:'Test',platform:'contentrewards'}});
 records.get('channels/podpulse').value.rewardAccountId='test-account@gmail.com';
 records.get('channels/podpulse').value.youtubeChannelId='UCpodpulse';
 records.set(path,{tag:'initial',value:{rewardAccountId:'test-account@gmail.com',id,created:new Date().toISOString(),channel:'podpulse',campaignUrl:'https://contentrewards.com/c/campaigns/test',targets:{youtube:target}}});
 const action=body=>call('videos/'+id+'/submission/youtube',process.env.ADMIN_TOKEN,body);
 const reason='Posts have to be submitted within 30 minutes of going live.';
 const failed=await action({step:'fail',error:reason});
 assert.equal(failed.data.targets.youtube.status,'Submission failed');
 assert.equal(failed.data.targets.youtube.submissions[0].error,reason);
 assert.equal((await action({rewardAccountId:'test-account@gmail.com',step:'claim'})).code,409);
 delete records.get(path).value.targets.youtube.submissions['https://contentrewards.com/c/campaigns/test'].error;
 const claim=await action({rewardAccountId:'test-account@gmail.com',step:'claim'});
 assert.equal(claim.code,200);
 assert.equal((await action({rewardAccountId:'test-account@gmail.com',step:'claim'})).code,409);
 assert.equal((await action({step:'confirm',attempt:'wrong'})).code,409);
 assert.equal((await action({step:'fail',error:'Receipt not found'})).data.targets.youtube.status,'Check submission');
 assert.equal((await call('videos/'+id+'/submission/youtube','',{step:'resolve',outcome:'absent'},undefined,browserAdminHeaders())).data.targets.youtube.status,'Awaiting submission');
 const retry=await action({rewardAccountId:'test-account@gmail.com',step:'claim'});
 assert.notEqual(retry.data.attempt,claim.data.attempt);
 assert.equal((await action({step:'fail',error:reason,rejected:true,attempt:claim.data.attempt})).code,409);
 const rejected=await action({step:'fail',error:reason,rejected:true,attempt:retry.data.attempt});
 assert.equal(rejected.data.targets.youtube.status,'Submission failed');
 assert.equal(rejected.data.targets.youtube.submissions[0].error,reason);
 assert.equal((await action({step:'fail',error:reason,rejected:true,attempt:retry.data.attempt})).data.targets.youtube.status,'Submission failed');
 delete records.get(path).value.targets.youtube.submissions['https://contentrewards.com/c/campaigns/test'].error;
 const finalClaim=await action({rewardAccountId:'test-account@gmail.com',step:'claim'});
 assert.equal((await action({step:'confirm',attempt:finalClaim.data.attempt})).data.targets.youtube.status,'Delivered');
 assert.equal((await action({rewardAccountId:'test-account@gmail.com',step:'claim'})).code,409);
 assert.equal((await action({step:'fail',error:reason})).data.targets.youtube.status,'Delivered');
});

test('new videos select one campaign while legacy multi-campaign jobs retain their state',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const urls=['music','clips','events'].map(id=>'https://contentrewards.com/c/campaigns/'+id);
 const channel='variety';
 const created=await call('channels',admin,{slug:channel,name:'Variety',rewardAccountId:'test-account@gmail.com',youtube:'refresh',campaignUrls:[...urls,urls[0]+'/']});
 assert.deepEqual(created.data.campaignUrls,urls);
 records.get('channels/'+channel).value.youtubeChannelId='UCvariety';
 const id=randomUUID();
 const payload={channel,title:'Selected clip',caption:'Caption',hookText:'Hook',description:'Desc',instagramDescription:'Insta',youtubeDescription:'YT',videoFileName:'clip.mp4',thumbnailFileName:'cover.jpg'};
 assert.equal((await call('videos',admin,payload,id)).code,400);
 const selected=urls.slice(0,2);
 const upload={...payload,campaignName:'music'};
 for(const urlField of [{campaignUrl:urls[0]},{campaignUrls:[urls[0]]}]){
   const rejected=await call('videos',admin,{...upload,...urlField},id);
   assert.equal(rejected.code,400);
   assert.match(rejected.data.error,/not accepted for video creation/);
 }
 assert.equal((await call('videos',admin,upload,id)).code,200);
 await call('channels/'+channel,admin,{campaignUrls:[urls[2]]});
 assert.equal((await call('videos',admin,upload,id)).code,200);
 assert.equal((await call('videos',admin,{...upload,campaignUrl:urls[2]},id)).code,400);
 assert.equal((await call('videos/'+id,admin)).data.campaignUrl,urls[0]);
 // Existing multi-campaign records remain readable and resumable.
 records.get('jobs/'+id).value.campaignUrls=selected;
 const dest=records.get('jobs/'+id).value.targets.youtube;
 Object.assign(dest,{done:true,url:'https://www.youtube.com/watch?v=clip'});
 const submit=body=>call('videos/'+id+'/submission/youtube',admin,body);
 assert.equal((await submit({rewardAccountId:'test-account@gmail.com',step:'claim'})).code,400);
 assert.equal((await submit({rewardAccountId:'test-account@gmail.com',step:'claim',campaignUrl:urls[2]})).code,400);
 const claimA=await submit({rewardAccountId:'test-account@gmail.com',step:'claim',campaignUrl:urls[0]});
 const claimB=await submit({rewardAccountId:'test-account@gmail.com',step:'claim',campaignUrl:urls[1]});
 assert.equal((await submit({step:'confirm',campaignUrl:urls[1],attempt:claimA.data.attempt})).code,409);
 const partial=await submit({step:'confirm',campaignUrl:urls[1],attempt:claimB.data.attempt});
 assert.deepEqual(partial.data.targets.youtube.submissions.map(s=>s.status),['Check submission','Delivered']);
 assert.equal((await submit({rewardAccountId:'test-account@gmail.com',step:'claim',campaignUrl:urls[1]})).code,409);
 const result=await call('videos/'+id+'/submission/youtube','',{step:'resolve',campaignUrl:urls[0],outcome:'received'},undefined,browserAdminHeaders());
 assert.equal(result.data.targets.youtube.status,'Delivered');
});

test('YouTube OAuth binds browser and channel, consumes state and hides credentials',async t=>{
 process.env.APP_URL='http://127.0.0.1:3000';
 process.env.GOOGLE_CLIENT_ID='client';
 process.env.GOOGLE_CLIENT_SECRET='secret';
 const {startYouTube,finishYouTube}=await import('../lib/youtube-oauth.js');
 const admin=process.env.ADMIN_TOKEN;
 await call('channels',admin,{slug:'oauth-channel',name:'OAuth channel'});
 const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},end(){this.writableEnded=true;}});
 const start=response();
 const {url}=await startYouTube('oauth-channel',start);
 const auth=new URL(url);
 assert.equal(auth.origin,'https://accounts.google.com');
 assert.equal(auth.searchParams.get('access_type'),'offline');
 assert.equal(auth.searchParams.get('redirect_uri'),process.env.APP_URL+'/api/v1/oauth/youtube/callback');
 const state=auth.searchParams.get('state');
 const callback=new URL(process.env.APP_URL+'/api/v1/oauth/youtube/callback?state='+state+'&code=code');
 const wrong=response();
 await finishYouTube({headers:{}},wrong,callback);
 assert.match(wrong.headers.Location,/error=/);
 assert.equal(records.get('oauth/'+state).value.used,undefined);
 let exchanges=0;
 t.mock.method(globalThis,'fetch',async(address,options)=>{
  if(address.includes('/token')){
   exchanges++;
   assert.ok(options.body.get('code_verifier'));
   return Response.json({access_token:'access',refresh_token:'private-refresh',scope:auth.searchParams.get('scope')});
  }
  return Response.json({items:[{id:'UC123',snippet:{title:'My YouTube'}}]});
 });
 const browser={headers:{cookie:start.headers['Set-Cookie'].split(';')[0]}};
 const result=response();
 await finishYouTube(browser,result,callback);
 assert.match(result.headers.Location,/result=connected/);
 const channel=records.get('channels/oauth-channel').value;
 assert.equal(channel.youtube,'private-refresh');
 assert.equal(channel.youtubeChannelId,'UC123');
 const overview=await call('overview',admin);
 assert.equal(overview.data.channels.find(c=>c.slug==='oauth-channel').youtubeTitle,'My YouTube');
 assert.ok(!JSON.stringify(overview.data).includes('private-refresh'));
 await call('channels',admin,{slug:'youtube-duplicate',name:'YouTube duplicate'});
 const duplicateStart=response();
 const duplicateUrl=await startYouTube('youtube-duplicate',duplicateStart);
 const duplicateState=new URL(duplicateUrl.url).searchParams.get('state');
 const duplicateResult=response();
 await finishYouTube({headers:{cookie:duplicateStart.headers['Set-Cookie'].split(';')[0]}},duplicateResult,new URL(process.env.APP_URL+'/api/v1/oauth/youtube/callback?state='+duplicateState+'&code=code'));
 assert.match(decodeURIComponent(duplicateResult.headers.Location),/already connected to channel oauth-channel/);
 assert.equal(records.get('channels/youtube-duplicate').value.youtubeChannelId,undefined);
 await finishYouTube(browser,response(),callback);
 assert.equal(exchanges,2);
 const again=response();
 const next=await startYouTube('oauth-channel',again);
 const nextState=new URL(next.url).searchParams.get('state');
 records.get('oauth/'+nextState).value.expires=0;
 const expired=response();
 await finishYouTube({headers:{cookie:again.headers['Set-Cookie'].split(';')[0]}},expired,new URL(process.env.APP_URL+'/api/v1/oauth/youtube/callback?state='+nextState+'&code=code'));
 assert.match(expired.headers.Location,/error=/);
 assert.equal(exchanges,2);
});

test('Instagram Unified Login exchanges the code and stores the assigned account',async t=>{
 const {startInstagram,finishInstagram}=await import('../lib/instagram-oauth.js');
  process.env.APP_URL='http://127.0.0.1:3000';
  process.env.META_CLIENT_ID='test-meta-client-id';
  process.env.META_CONFIG_ID='test-meta-config-id';
  process.env.META_APP_SECRET='test-meta-secret';
  t.after(()=>{delete process.env.META_CLIENT_ID;delete process.env.META_CONFIG_ID;delete process.env.META_APP_SECRET;});
  for(const key of ['META_CLIENT_ID','META_CONFIG_ID','META_APP_SECRET']){
    const value=process.env[key];
    delete process.env[key];
    await assert.rejects(startInstagram('oauth-channel',{}),error=>error.status===503 && error.message.includes(key));
    process.env[key]=value;
  }
  await call('channels',process.env.ADMIN_TOKEN,{slug:'oauth-channel',name:'OAuth channel'});
 const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},end(){this.writableEnded=true;}});
 const start=response();
 const {url}=await startInstagram('oauth-channel',start);
 const auth=new URL(url);
 assert.equal(auth.origin,'https://www.facebook.com');
 assert.equal(auth.pathname,'/dialog/oauth');
 assert.equal(auth.searchParams.get('client_id'),'test-meta-client-id');
 assert.equal(auth.searchParams.get('config_id'),'test-meta-config-id');
 assert.equal(auth.searchParams.get('display'),'popup');
 assert.equal(auth.searchParams.get('override_default_response_type'),'true');
 assert.equal(auth.searchParams.get('prompt'),'login');
 assert.equal(auth.searchParams.get('response_type'),'code');
 assert.equal(auth.searchParams.get('redirect_uri'),process.env.APP_URL+'/api/v1/oauth/instagram/callback');
 const state=auth.searchParams.get('state');
  assert.equal(records.get('oauth/'+state).value.redirect,auth.searchParams.get('redirect_uri'));
 const callback=new URL(process.env.APP_URL+'/api/v1/oauth/instagram/callback?state='+state+'&code=meta_auth_code');

  const calls=[];
  t.mock.method(globalThis,'fetch',async(address,options)=>{
   const request=new URL(address);
   calls.push(request.pathname);
   if(request.pathname.endsWith('/oauth/access_token')){
    assert.equal(request.searchParams.get('client_secret'),'test-meta-secret');
     assert.equal(request.searchParams.get('redirect_uri'),auth.searchParams.get('redirect_uri'));
    assert.equal(request.searchParams.get('grant_type'),null);
    return Response.json({access_token:'meta-business-token'});
  }
   assert.equal(options.headers.Authorization,'Bearer meta-business-token');
   if(request.pathname.endsWith('/me')){
    assert.equal(request.searchParams.get('fields'),'client_business_id');
    return Response.json({client_business_id:'business123'});
  }
   if(request.pathname.endsWith('/me/assigned_instagram_accounts')){
    assert.equal(request.searchParams.get('fields'),'id,username');
    return Response.json({data:[{id:'178414999999999',username:'my_ig_creator'}]});
   }
   throw Error('Unexpected Meta request: '+request.pathname);
 });

 const browser={headers:{cookie:start.headers['Set-Cookie'].split(';')[0]}};
 const result=response();
  const appUrl=process.env.APP_URL;
  process.env.APP_URL='http://localhost:3001';
  try{await finishInstagram(browser,result,callback);}
  finally{process.env.APP_URL=appUrl;}
 assert.match(result.headers.Location,/result=connected/);
 assert.match(result.headers.Location,/platform=instagram/);

 const channel=records.get('channels/oauth-channel').value;
  assert.equal(channel.instagram,'meta-business-token');
 assert.equal(channel.instagramId,'178414999999999');
 assert.equal(channel.instagramTitle,'@my_ig_creator');
  assert.equal(channel.instagramClientBusinessId,'business123');
  assert.equal(channel.instagramConfigId,auth.searchParams.get('config_id'));
  const graphVersion=process.env.META_GRAPH_VERSION || 'v27.0';
  assert.deepEqual(calls,[`/${graphVersion}/oauth/access_token`,`/${graphVersion}/me`,`/${graphVersion}/me/assigned_instagram_accounts`]);
  await call('channels',process.env.ADMIN_TOKEN,{slug:'instagram-duplicate',name:'Instagram duplicate'});
  const duplicateStart=response();
  const duplicateUrl=await startInstagram('instagram-duplicate',duplicateStart);
  const duplicateState=new URL(duplicateUrl.url).searchParams.get('state');
  const duplicateResult=response();
  await finishInstagram({headers:{cookie:duplicateStart.headers['Set-Cookie'].split(';')[0]}},duplicateResult,new URL(process.env.APP_URL+'/api/v1/oauth/instagram/callback?state='+duplicateState+'&code=meta_auth_code'));
  assert.match(decodeURIComponent(duplicateResult.headers.Location),/already connected to channel oauth-channel/);
  assert.equal(records.get('channels/instagram-duplicate').value.instagramId,undefined);
});

test('Instagram OAuth logs the failing Meta step without credentials',async t=>{
  const {startInstagram,finishInstagram}=await import('../lib/instagram-oauth.js');
  process.env.APP_URL='http://127.0.0.1:3000';
  process.env.META_CLIENT_ID='test-meta-client-id';
  process.env.META_CONFIG_ID='test-meta-config-id';
  process.env.META_APP_SECRET='test-meta-secret';
  t.after(()=>{delete process.env.META_CLIENT_ID;delete process.env.META_CONFIG_ID;delete process.env.META_APP_SECRET;});
  await call('channels',process.env.ADMIN_TOKEN,{slug:'oauth-error-channel',name:'OAuth error channel'});
  const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},end(){this.writableEnded=true;}});
  const start=response();
  const {url}=await startInstagram('oauth-error-channel',start);
  const state=new URL(url).searchParams.get('state');
  const logs=[];
  t.mock.method(console,'error',(...args)=>logs.push(args));
  t.mock.method(globalThis,'fetch',async()=>Response.json({error:{message:'Redirect URI does not match',code:100,error_subcode:36008,type:'OAuthException',fbtrace_id:'trace123'}},{status:400}));
  const result=response();
  await finishInstagram({headers:{cookie:start.headers['Set-Cookie'].split(';')[0]}},result,new URL(process.env.APP_URL+'/api/v1/oauth/instagram/callback?state='+state+'&code=private-code'));
  assert.match(result.headers.Location,/error=/);
  assert.equal(new URL(result.headers.Location,'http://localhost').searchParams.get('stage'),'Meta token exchange');
  assert.equal(logs.length,1);
  assert.deepEqual(logs[0][1],{
    stage:'Meta token exchange',source:'Meta Graph API',httpStatus:400,code:100,subcode:36008,type:'OAuthException',traceId:'trace123',message:'Redirect URI does not match'
  });
  assert.ok(!JSON.stringify(logs).includes('test-meta-secret'));
  assert.ok(!JSON.stringify(logs).includes('private-code'));
});

test('an existing uploaded video can gain and publish an Instagram target',async t=>{
  const admin=process.env.ADMIN_TOKEN;
  const channel='instagram-backfill';
  await call('channels',admin,{slug:channel,name:'Instagram backfill',youtube:'youtube-token',instagram:'instagram-token',instagramId:'124'});
  const id=randomUUID();
  const videoKey=channel+'/campaign/clip.mp4';
  records.set('jobs/'+id,{tag:'original',value:{id,channel,title:'Existing clip',key:videoKey,bytes:3,created:new Date().toISOString(),targets:{youtube:{done:true,url:'https://youtube.com/shorts/existing'}}}});
  const add=body=>call('videos/'+id+'/targets/instagram',admin,body);
  assert.equal((await add({})).code,400);
  const added=await add({instagramDescription:'A Reel caption'});
  assert.equal(added.code,200);
  assert.equal(added.data.targets.instagram.status,'Awaiting publish');
  assert.equal(added.data.targets.youtube.status,'Published');
  assert.deepEqual(records.get('jobs/'+id).value.targets.instagram,{});
  assert.equal(records.get('jobs/'+id).value.manualTargets,undefined);
  assert.equal((await add({instagramDescription:'Changed caption'})).data.instagramDescription,'A Reel caption');
  const remove=()=>call('videos/'+id+'/targets/instagram',admin,{},undefined,{},'DELETE');
  assert.equal((await remove()).data.targets.instagram,undefined);
  assert.equal(records.get('jobs/'+id).value.manualTargets,undefined);
  assert.equal((await remove()).code,200);
  assert.equal((await add({instagramDescription:'A Reel caption'})).data.targets.instagram.status,'Awaiting publish');
  const otherId=randomUUID();
  records.set('jobs/'+otherId,{tag:'original',value:{id:otherId,channel,title:'Existing Reel',key:videoKey,instagramDescription:'Existing caption',created:new Date().toISOString(),targets:{instagram:{done:true,url:'https://www.instagram.com/reel/existing/'}}}});
  const youtubeAdded=await call('videos/'+otherId+'/targets/youtube',admin,{youtubeDescription:'A Shorts description'});
  assert.equal(youtubeAdded.code,200);
  assert.equal(youtubeAdded.data.targets.youtube.status,'Awaiting publish');
  assert.equal(youtubeAdded.data.targets.instagram.status,'Published');

  t.mock.method(globalThis,'fetch',async(address,options)=>{
    const path=new URL(address).pathname;
    if(path.endsWith('/124/media')){
      assert.equal(options.body.get('video_url'),'https://storage.example/video');
      assert.equal(options.body.get('caption'),'A Reel caption');
      return Response.json({id:'container123'});
    }
    if(path.endsWith('/container123'))return Response.json({status_code:'FINISHED'});
    if(path.endsWith('/124/media_publish'))return Response.json({id:'media123'});
    if(path.endsWith('/media123'))return Response.json({permalink:'https://www.instagram.com/reel/example/'});
    throw Error('Unexpected Instagram request: '+path);
  });
  const publish=()=>call('videos/'+id+'/publish/instagram',admin,{});
  assert.equal((await publish()).data.targets.instagram.status,'Publishing');
  assert.equal((await publish()).data.targets.instagram.status,'Publishing');
  const result=await publish();
  assert.equal(result.data.targets.instagram.status,'Published');
  assert.equal(result.data.targets.instagram.url,'https://www.instagram.com/reel/example/');
  assert.equal((await publish()).code,409);
  assert.equal(result.data.targets.youtube.url,'https://youtube.com/shorts/existing');
  assert.equal((await remove()).code,409);
  assert.equal((await call('videos/'+id,admin)).data.targets.instagram.url,'https://www.instagram.com/reel/example/');
});

test('dashboard cookie survives refresh and OAuth return, and logout revokes it',async()=>{
 const request=async(path,method='GET',body,headers={})=>{
  const req={url:'/api/v1/'+path,method,body,headers};
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.data=v;}};
  await handler(req,res);
  return res;
 };
 const header={'x-cliprelay-request':'1','x-forwarded-proto':'https'};
 assert.equal((await request('auth/login','POST',{token:'wrong'},header)).code,401);
 assert.equal((await request('auth/login','POST',{token:process.env.ADMIN_TOKEN})).code,403);
 const logged=await request('auth/login','POST',{token:process.env.ADMIN_TOKEN},header);
 assert.equal(logged.code,200);
 assert.match(logged.headers['Set-Cookie'],/HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
 const cookie=logged.headers['Set-Cookie'].split(';')[0];
 const authHeaders={...header,cookie};
 assert.equal((await request('auth/session','GET',undefined,{cookie})).data.authenticated,true);
 assert.equal((await request('overview','GET',undefined,{cookie})).code,200);
 assert.equal((await request('channels','POST',{slug:'csrf',name:'Blocked'},{cookie})).code,403);
 assert.equal((await request('auth/logout','POST',{},authHeaders)).code,200);
 assert.equal((await request('auth/session','GET',undefined,{cookie})).data.authenticated,false);
 assert.equal((await request('overview','GET',undefined,{cookie})).code,401);
 const next=await request('auth/login','POST',{token:process.env.ADMIN_TOKEN},header);
 const nextCookie=next.headers['Set-Cookie'].split(';')[0];
 const admin=process.env.ADMIN_TOKEN;
 process.env.ADMIN_TOKEN='rotated-admin-token';
 assert.equal((await request('auth/session','GET',undefined,{cookie:nextCookie})).data.authenticated,false);
 process.env.ADMIN_TOKEN=admin;
 const {createHash}=await import('node:crypto');
 const id=createHash('sha256').update(nextCookie.split('=')[1]).digest('hex');
 records.get('sessions/'+id).value.expires=Date.now()-1;
 assert.equal((await request('auth/session','GET',undefined,{cookie:nextCookie})).data.authenticated,false);
});

 test('reward account ownership prevents duplicate YouTube reassignment and mismatched workers',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 for(const id of ['owner-a@gmail.com','owner-b@gmail.com'])assert.equal((await call('reward-accounts',admin,{id,name:id})).code,200);
 assert.equal((await call('channels',admin,{slug:'owner-first',name:'First',rewardAccountId:'owner-a@gmail.com'})).code,200);
 records.get('channels/owner-first').value.youtubeChannelId='UCshared';
 assert.equal((await call('channels/owner-first',admin,{name:'First'})).code,200);
 assert.equal((await call('channels/owner-first',admin,{rewardAccountId:'owner-b@gmail.com'})).code,409);
 await call('channels',admin,{slug:'owner-copy',name:'Copy'});
 records.get('channels/owner-copy').value.youtubeChannelId='UCshared';
 assert.equal((await call('channels/owner-copy',admin,{rewardAccountId:'owner-b@gmail.com'})).code,409);
 assert.equal((await call('channels/owner-copy',admin,{rewardAccountId:'owner-a@gmail.com'})).code,409);
 const {bindYouTube}=await import('../lib/reward-accounts.js');
 await assert.rejects(bindYouTube('UCshared','owner-b@gmail.com'),{status:409});
 const id=randomUUID();
 records.set('jobs/'+id,{tag:'new',value:{id,channel:'owner-first',created:new Date().toISOString(),rewardAccountId:'owner-a@gmail.com',rewardPlatform:'contentrewards',campaignUrls:['https://contentrewards.com/c/campaigns/test'],targets:{youtube:{done:true,url:'https://youtube.com/watch?v=clip'}}}});
 assert.equal((await call('videos/'+id+'/submission/youtube',admin,{step:'claim',rewardAccountId:'owner-b@gmail.com'})).code,409);
 assert.equal((await call('videos/'+id+'/submission/youtube',admin,{step:'claim',rewardAccountId:'owner-a@gmail.com'})).code,200);
 });

test('a channel accepts one reward account per kind',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 for(const [id,platform] of [['kind-cr-a@gmail.com','contentrewards'],['kind-cr-b@gmail.com','contentrewards'],['kind-vyro-a@gmail.com','vyro'],['kind-vyro-b@gmail.com','vyro']]){
   assert.equal((await call('reward-accounts',admin,{id,name:id,platform})).code,200);
 }
 const created=await call('channels',admin,{slug:'mixed-rewards',name:'Mixed rewards',rewardAccountId:'kind-cr-a@gmail.com',rewardAccountIds:{vyro:'kind-vyro-a@gmail.com'}});
 assert.equal(created.code,200);
 assert.deepEqual(created.data.rewardAccountIds,{contentrewards:'kind-cr-a@gmail.com',vyro:'kind-vyro-a@gmail.com'});
 assert.equal((await call('channels/mixed-rewards',admin,{rewardAccountId:'kind-cr-b@gmail.com'})).code,409);
 assert.equal((await call('channels/mixed-rewards',admin,{rewardAccountIds:{contentrewards:'kind-cr-b@gmail.com'}})).code,409);
 assert.equal((await call('channels/mixed-rewards',admin,{rewardAccountIds:{vyro:'kind-vyro-b@gmail.com'}})).code,409);
 assert.equal((await call('channels/mixed-rewards',admin,{rewardAccountIds:{vyro:'kind-cr-a@gmail.com'}})).code,409);
 assert.equal((await call('channels',admin,{slug:'wrong-kind',name:'Wrong kind',rewardAccountIds:{vyro:'kind-cr-a@gmail.com'}})).code,400);
 assert.equal((await call('reward-accounts/kind-vyro-a@gmail.com',admin,{name:'Renamed',platform:'contentrewards'})).code,409);
 const legacy=await call('channels',admin,{slug:'legacy-plus-vyro',name:'Legacy',rewardAccountId:'kind-cr-a@gmail.com'});
 assert.equal(legacy.code,200);
 assert.equal((await call('channels/legacy-plus-vyro',admin,{rewardAccountIds:{vyro:'kind-vyro-b@gmail.com'}})).code,200);
});

test('clipping accounts require Gmail IDs on create and update',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 for(const id of ['creator','creator@example.com','@gmail.com','creator@gmail.com.evil','a/b@gmail.com','a..b@gmail.com',42]){
   const result=await call('reward-accounts',admin,{id,name:'Invalid'});
   assert.equal(result.code,400);
   assert.match(result.data.error,/@gmail.com/);
 }
 const created=await call('reward-accounts',admin,{id:' Creator.Test+clips@GMAIL.COM ',name:'Gmail creator'});
 assert.equal(created.code,200);
 assert.equal(created.data.id,'creator.test+clips@gmail.com');
 const updated=await call('reward-accounts/'+encodeURIComponent(created.data.id),admin,{name:'Renamed'});
 assert.equal(updated.code,200);
 assert.equal(updated.data.name,'Renamed');
 assert.equal((await call('reward-accounts',admin,{id:created.data.id,name:'Duplicate'})).code,409);
 records.set('rewardAccounts/legacy-creator',{tag:'legacy',value:{id:'legacy-creator',name:'Legacy',platform:'contentrewards'}});
 const legacyUpdate=await call('reward-accounts/legacy-creator',admin,{name:'Updated legacy'});
 assert.equal(legacyUpdate.code,400);
 assert.match(legacyUpdate.data.error,/@gmail.com/);
});

test('one clipping account supports multiple platform logins',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const account=await call('reward-accounts',admin,{id:'shared-logins@gmail.com',name:'Shared logins',platforms:['contentrewards','vyro']});
 assert.equal(account.code,200);
 assert.deepEqual(account.data.platforms,['contentrewards','vyro']);
 const channel=await call('channels',admin,{slug:'shared-logins-channel',name:'Shared channel',rewardAccountIds:{contentrewards:'shared-logins@gmail.com',vyro:'shared-logins@gmail.com'}});
 assert.equal(channel.code,200);
 assert.equal(channel.data.rewardAccountId,'shared-logins@gmail.com');
 assert.equal((await call('reward-accounts/shared-logins@gmail.com',admin,{name:'Shared',platforms:['contentrewards']})).code,409);
});

test('clipping accounts and channels delete linked uploads and R2 objects',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const accountId='removable@gmail.com',slug='removable-channel';
 assert.equal((await call('reward-accounts',admin,{id:accountId,name:'Removable',platforms:['contentrewards','vyro']})).code,200);
 records.set('workers/'+accountId,{tag:'worker',value:{instance:randomUUID(),expires:0,state:'offline'}});
 assert.equal((await call('channels',admin,{slug,name:'Removable channel',rewardAccountId:accountId,rewardAccountIds:{vyro:accountId}})).code,200);
 assert.equal((await call('reward-accounts/'+encodeURIComponent(accountId),'invalid',undefined,undefined,{},'DELETE')).code,401);
 assert.equal((await call('channels/'+slug,'invalid',undefined,undefined,{},'DELETE')).code,401);
 assert.equal((await call('reward-accounts/not-gmail',admin,undefined,undefined,{},'DELETE')).code,400);
 assert.equal((await call('channels/INVALID',admin,undefined,undefined,{},'DELETE')).code,400);
 const accountJobId=randomUUID(),videoKey=slug+'/camp/a.mp4',thumbKey=slug+'/camp/a.jpg';
 objects.set(videoKey,{bytes:10});objects.set(thumbKey,{bytes:5});
 uploadLogs.set(accountJobId,{id:randomUUID(),requestId:accountJobId,channel:slug,videoKey,thumbnailKey:thumbKey});
 records.set('jobs/'+accountJobId,{tag:'job',value:{id:accountJobId,channel:slug,key:videoKey,thumbnailKey:thumbKey,created:new Date().toISOString(),targets:{}}});
 const accountDeleted=await call('reward-accounts/'+encodeURIComponent(accountId),admin,undefined,undefined,{},'DELETE');
 assert.equal(accountDeleted.code,200);
 assert.deepEqual(accountDeleted.data,{deleted:true,id:accountId,deletedJobs:1,deletedUploads:1});
 assert.equal(records.has('workers/'+accountId),false);
 assert.equal(records.has('jobs/'+accountJobId),false);
 assert.equal(uploadLogs.has(accountJobId),false);
 assert.equal(objects.has(videoKey),false);
 assert.equal(objects.has(thumbKey),false);
 assert.equal(records.get('channels/'+slug).value.rewardAccountId,null);
 assert.deepEqual(records.get('channels/'+slug).value.rewardAccountIds,{});
 assert.equal((await call('reward-accounts/'+encodeURIComponent(accountId),admin,undefined,undefined,{},'DELETE')).code,404);
 const channelJobId=randomUUID(),chVideoKey=slug+'/camp/b.mp4',chThumbKey=slug+'/camp/b.jpg';
 objects.set(chVideoKey,{bytes:10});objects.set(chThumbKey,{bytes:5});
 uploadLogs.set(channelJobId,{id:randomUUID(),requestId:channelJobId,channel:slug,videoKey:chVideoKey,thumbnailKey:chThumbKey});
 records.set('jobs/'+channelJobId,{tag:'job',value:{id:channelJobId,channel:slug,key:chVideoKey,thumbnailKey:chThumbKey,created:new Date().toISOString(),targets:{}}});
 const channelDeleted=await call('channels/'+slug,admin,undefined,undefined,{},'DELETE');
 assert.equal(channelDeleted.code,200);
 assert.deepEqual(channelDeleted.data,{deleted:true,slug,deletedJobs:1,deletedUploads:1});
 assert.equal(records.has('jobs/'+channelJobId),false);
 assert.equal(uploadLogs.has(channelJobId),false);
 assert.equal(objects.has(chVideoKey),false);
 assert.equal(objects.has(chThumbKey),false);
 assert.equal((await call('channels/'+slug,admin,undefined,undefined,{},'DELETE')).code,404);
});

test('signed workers are account-scoped and lease protected',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 process.env.HOME_WORKER_SECRET='s'.repeat(64);
 process.env.CLIPRELAY_SECRET='c'.repeat(64);
 const key={account:'owner-a@gmail.com'};
 const instance=randomUUID();
 const timestamp=String(Date.now());
 const payload=workerPayload('POST','/api/v1/worker/heartbeat','owner-a@gmail.com',instance,JSON.stringify({instance,state:'idle'}));
 assert.equal((await call('worker/heartbeat',key,{instance,state:'idle'},undefined,{'x-cliprelay-timestamp':timestamp,'x-cliprelay-signature':webhookSignature(process.env.HOME_WORKER_SECRET,timestamp,payload)})).code,401,'Inbound webhook secret cannot authenticate callbacks');
 assert.equal((await call('worker/heartbeat',key,{instance,state:'idle'})).code,200);
 assert.equal((await call('overview',admin)).data.rewardAccounts.find(a=>a.id==='owner-a@gmail.com').worker.hasBrowserProfile,null);
 assert.equal((await call('worker/heartbeat',key,{instance,state:'idle',hasBrowserProfile:false})).code,200);
 assert.equal((await call('overview',admin)).data.rewardAccounts.find(a=>a.id==='owner-a@gmail.com').worker.hasBrowserProfile,false);
 assert.equal((await call('worker/heartbeat',key,{instance,state:'idle',hasBrowserProfile:true,tunnelUrl:'https://owner-a.trycloudflare.com'})).code,200);
 assert.equal(records.get('workers/owner-a@gmail.com').value.tunnelUrl,'https://owner-a.trycloudflare.com');
 assert.equal((await call('worker/heartbeat',key,{instance,tunnelUrl:'http://127.0.0.1'})).code,400);
 assert.equal(records.get('workers/owner-a@gmail.com').value.tunnelUrl,'https://owner-a.trycloudflare.com');
 assert.equal((await call('worker/heartbeat',key,{instance:randomUUID()})).code,409);
 assert.equal((await call('worker/check',key,{instance:randomUUID()})).code,200,'Connectivity checks do not claim the worker lease');
 assert.equal((await call('overview',key)).code,403);
 assert.equal((await call('videos',key,{channel:'owner-first'})).code,403);
 const overview=(await call('overview',admin)).data;
 assert.equal(overview.rewardAccounts.find(a=>a.id==='owner-a@gmail.com').worker.online,true);
 assert.equal(overview.rewardAccounts.find(a=>a.id==='owner-a@gmail.com').worker.hasBrowserProfile,true);


 const id=randomUUID();
 records.set('jobs/'+id,{tag:'worker-test',value:{id,channel:'owner-first',rewardAccountId:'owner-a@gmail.com',rewardPlatform:'contentrewards',created:new Date().toISOString(),campaignUrls:['https://contentrewards.com/c/campaigns/test'],targets:{youtube:{done:true,url:'https://youtube.com/watch?v=test'}}}});
 assert.equal((await call('videos/'+id+'/publish/youtube',key,{})).code,403);
 const claimBody={step:'claim',rewardAccountId:'owner-a@gmail.com'};
 assert.equal((await call('videos/'+id+'/submission/youtube',key,claimBody)).code,409);
 assert.equal((await call('videos/'+id+'/submission/youtube',key,claimBody,undefined,{'x-worker-instance':instance})).code,200);
 assert.equal((await call('videos/'+id+'/submission/youtube',key,{step:'fail',error:'Campaign rejected the link'})).code,409);
 const failed=await call('videos/'+id+'/submission/youtube',key,{step:'fail',error:'Campaign rejected the link'},undefined,{'x-worker-instance':instance});
 assert.equal(failed.code,200);
 assert.equal(failed.data.targets.youtube.submissions[0].error,'Campaign rejected the link');
 assert.equal((await call('videos/'+id+'/submission/youtube',{account:'owner-b@gmail.com'},{step:'fail',error:'Wrong account'})).code,403);
 assert.equal((await call('videos/'+id,{account:'owner-b@gmail.com'})).code,403);
 assert.equal((await call('worker/heartbeat',key,{instance},undefined,{'x-cliprelay-signature':'0'.repeat(64)})).code,401);
 assert.equal((await call('worker/heartbeat',key,{instance},undefined,{'x-cliprelay-timestamp':'1000000000000'})).code,401);
 assert.equal((await call('worker/stop',key,{instance})).code,200);
 assert.equal((await call('overview',admin)).data.rewardAccounts.find(a=>a.id==='owner-a@gmail.com').worker.online,false);
});

test('published targets dispatch links to the home webhook and allow retry after offline failure',async t=>{
 const admin=process.env.ADMIN_TOKEN,id=randomUUID();
 const url='https://www.youtube.com/watch?v=home-test';
 records.set('jobs/'+id,{tag:'dispatch-test',value:{id,channel:'owner-first',rewardAccountId:'owner-a@gmail.com',rewardPlatform:'contentrewards',created:new Date().toISOString(),campaignUrls:['https://contentrewards.com/c/campaigns/test'],targets:{youtube:{done:true,url}}}});
 process.env.HOME_WORKER_SECRET='h'.repeat(64);
 records.set('workers/owner-a@gmail.com',{tag:'dispatch-worker',value:{expires:Date.now()+90000,lastSeen:new Date().toISOString(),tunnelUrl:'https://home.trycloudflare.com'}});
 let online=false,calls=0;
 t.mock.method(globalThis,'fetch',async(endpoint,options)=>{
   if(endpoint.href==='https://home.trycloudflare.com/home-worker/ready'){
     if(!online)throw Error('offline');
     const timestamp=options.headers['X-ClipRelay-Timestamp'];
     const {nonce}=JSON.parse(options.body);
     return {ok:true,json:async()=>({signature:webhookSignature(process.env.HOME_WORKER_SECRET,timestamp,'ready:'+nonce)})};
   }
   calls++;assert.equal(endpoint.href,'https://home.trycloudflare.com/home-worker/webhook');
   assert.equal(JSON.parse(options.body).url,url);
   return {ok:true,json:async()=>({accepted:true,jobId:id})};
 });
 try{
  const first=await call('videos/'+id+'/dispatch/youtube',admin,{});
  assert.equal(first.code,200);assert.equal(first.data.targets.youtube.homeDelivery.accepted,false);
  online=true;
  const retry=await call('videos/'+id+'/dispatch/youtube',admin,{});
  assert.equal(retry.data.targets.youtube.homeDelivery.accepted,true);
  assert.equal((await call('videos/'+id+'/publish/youtube',admin,{})).code,409);
  assert.equal(calls,1,'Acknowledged delivery is not sent again by a publish retry');
 }finally{records.delete('workers/owner-a@gmail.com');delete process.env.HOME_WORKER_SECRET;}
});


test('video and thumbnail uploads retain a database log and verify both R2 objects',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 await call('channels',admin,{slug:'upload-test',name:'Upload Test',instagram:'token',instagramId:'125',rewardAccountId:'test-account@gmail.com',campaigns:[{name:'Summer Campaign',url:'https://contentrewards.com/c/campaigns/summer'}]});
 const key=(await call('channels/upload-test/key',admin,{})).data.key;
 const id=randomUUID(),payload={channel:'upload-test',title:'Clip',caption:'Caption text',hookText:'Watch this moment',description:'A description of the clip.',instagramDescription:'Instagram caption',youtubeDescription:'YouTube description',campaignName:'Summer Campaign',videoFileName:'clip.mp4',thumbnailFileName:'cover.jpg',platforms:['instagram']};
 const created=await call('videos',key,payload,id);
 assert.equal(created.code,200);
 const job=created.data;
 assert.notEqual(job.uploadId,id);
 assert.equal(job.objectKey,'upload-test/Summer Campaign/clip.mp4');
 assert.equal(job.thumbnail.objectKey,'upload-test/Summer Campaign/cover.jpg');
 assert.equal(job.thumbnail.headers['Content-Type'],'image/jpeg');
 assert.equal(Object.hasOwn(job,'hookText'),false);
 assert.equal(Object.hasOwn(records.get('jobs/'+id).value,'caption'),false);
 assert.equal(Object.hasOwn((await call('videos/'+id,key)).data,'description'),false);
 assert.equal(Object.hasOwn(records.get('jobs/'+id).value,'description'),false);
 assert.equal((await call('videos',key,{...payload,hookText:'Changed',caption:'Ignored'},id)).code,200);
 assert.equal((await call('videos',key,{...payload,description:'Changed'},id)).code,200);
 assert.equal((await call('videos',key,{...payload,hookText:123},id)).code,200);
 assert.equal((await call('videos',key,payload,id)).data.uploadId,job.uploadId);
 assert.equal((await call('videos',key,{...payload,thumbnailFileName:'different.jpg'},id)).code,409);
 assert.equal((await call('videos',key,payload,randomUUID())).code,409);
 assert.equal((await call('videos',key,{...payload,videoFileName:'../clip.mp4'},randomUUID())).code,400);
 assert.equal((await call('videos',key,{...payload,thumbnailFileName:'cover.png'},randomUUID())).code,400);
 objects.set(job.objectKey,null);objects.set(job.thumbnail.objectKey,null);
 const complete=()=>call('videos/'+id+'/upload-complete',key,{});
 assert.equal((await complete()).data.status,'pending');
 objects.set(job.objectKey,{bytes:123,contentType:'video/mp4'});
 assert.equal((await complete()).data.status,'partial');
 assert.equal((await call('videos/'+id+'/publish/instagram',key,{})).code,409);
 objects.set(job.thumbnail.objectKey,{bytes:12,contentType:'text/plain'});
 assert.equal((await complete()).data.status,'invalid');
 objects.set(job.thumbnail.objectKey,{bytes:12,contentType:'image/jpeg'});
 assert.equal((await complete()).data.status,'uploaded');
 const log=(await call('uploads/'+job.uploadId,key)).data;
 assert.equal(log.status,'uploaded');assert.equal(log.assets.thumbnail.bytes,12);
 assert.equal(log.instagramDescription,payload.instagramDescription);assert.equal(log.youtubeDescription,payload.youtubeDescription);
 assert.equal((await call('videos',key,{...payload,instagramDescription:'changed'},id)).code,409);
 assert.equal((await call('videos',key,{...payload,youtubeDescription:'changed'},id)).code,409);
 assert.equal((await call('videos',key,{...payload,instagramDescription:'x'.repeat(2201)},randomUUID())).code,400);
 assert.equal(Object.hasOwn(log,'hookText'),false);assert.equal(Object.hasOwn(log,'description'),false);
 assert.equal((await call('videos/'+id+'/upload-log',key)).data.id,job.uploadId);
 await call('channels',admin,{slug:'upload-other',name:'Other',instagram:'token',instagramId:'456'});
 const other=(await call('channels/upload-other/key',admin,{})).data.key;
 assert.equal((await call('uploads/'+job.uploadId,other)).code,403);
 assert.equal((await call('videos/'+id+'/upload-complete',other,{})).code,403);
});


test('publishing uses each platform description and preserves caption fallback',async t=>{
 const {advance}=await import('../lib/publish.js');
 let youtubeText,instagramText;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(String(url).includes('oauth2'))return Response.json({access_token:'test'});
  if(String(url).includes('uploadType')){youtubeText=JSON.parse(options.body).snippet.description;return new Response(null,{headers:{location:'https://upload.example/session'}});}
  if(String(url).includes('upload.example'))return Response.json({id:'published'});
  if(String(url).includes('video.mp4'))return new Response(Buffer.alloc(3),{status:206});
  if(String(url).endsWith('/media')){instagramText=options.body.get('caption');return Response.json({id:'container'});}
  throw Error('Unexpected request');
 });
 const channel={youtube:'token',instagram:'token',instagramId:'123'};
 for(const overrides of [{youtubeDescription:'YouTube text',instagramDescription:'Instagram text'},{}]){
  const job={title:'Title',caption:'Fallback',key:'video.mp4',bytes:3,...overrides};
  await advance('youtube',channel,job,{},async()=>{});
  await advance('instagram',channel,job,{},async()=>{});
  assert.equal(youtubeText,overrides.youtubeDescription || 'Fallback');
  assert.equal(instagramText,overrides.instagramDescription || 'Fallback');
 }
});


test('unpublished jobs follow channel campaign URL edits while published history stays put',async()=>{
 const admin=process.env.ADMIN_TOKEN,channel='named-campaigns';
 const accountId='named-campaign-account@gmail.com';
 records.set('rewardAccounts/'+accountId,{tag:'account',value:{id:accountId,name:'Named campaign account',platform:'contentrewards'}});
 const first={name:'Summer Launch',url:'https://contentrewards.com/c/campaigns/summer'};
 const second={name:'Winter Launch',url:'https://contentrewards.com/c/campaigns/winter'};
 const created=await call('channels',admin,{slug:channel,name:'Named',instagram:'token',instagramId:'126',rewardAccountId:accountId,campaigns:[first,second]});
 assert.equal(created.code,200);assert.deepEqual(created.data.campaigns,[{...first,platform:'contentrewards'},{...second,platform:'contentrewards'}]);
 const payload={channel,title:'Named clip',campaignName:'summer launch',caption:'Caption',hookText:'Hook',description:'Desc',instagramDescription:'Insta',youtubeDescription:'YT',videoFileName:'clip.mp4',thumbnailFileName:'cover.jpg'};
 const id=randomUUID(),job=await call('videos',admin,payload,id);
 assert.equal(job.code,200);assert.equal(job.data.campaignUrl,first.url);
 assert.equal(job.data.campaignName,first.name);
 assert.equal(job.data.objectKey,channel+'/Summer Launch/clip.mp4');
 const unknownName=await call('videos',admin,{...payload,campaignName:'Unknown'},randomUUID());
 assert.equal(unknownName.code,400);
 assert.equal(unknownName.data.error,'campaignName is not configured on this channel.');
 const differentLink=await call('videos',admin,{...payload,campaignUrl:second.url},randomUUID());
 assert.equal(differentLink.code,400);
 assert.match(differentLink.data.error,/not accepted for video creation/);
 assert.equal((await call('videos',admin,{...payload,campaignName:'Winter Launch'},id)).code,409);
 assert.equal((await call('channels/'+channel,admin,{campaigns:[first,{...second,name:'SUMMER LAUNCH'}]})).code,400);
 assert.equal((await call('channels/'+channel,admin,{campaigns:[first,{...second,url:first.url}]})).code,400);
 assert.equal((await call('channels/'+channel,admin,{campaigns:[{...first,name:'../bad'}]})).code,400);
 const replaced='https://contentrewards.com/c/campaigns/replaced';
 await call('channels/'+channel,admin,{campaigns:[{...first,url:replaced},second]});
 assert.equal((await call('videos',admin,payload,id)).data.campaignUrl,replaced);
 assert.equal((await call('videos/'+id,admin)).data.campaignUrl,replaced);
 assert.equal((await call('overview',admin)).data.jobs.find(item=>item.id===id).campaignUrl,replaced);
 assert.equal((await call('videos',admin,{...payload,videoFileName:'clip2.mp4',thumbnailFileName:'cover2.jpg'},randomUUID())).data.campaignUrl,replaced);
 records.get('jobs/'+id).value.targets.instagram={done:true,url:'https://www.instagram.com/reel/history/'};
 assert.equal((await call('videos/'+id,admin)).data.campaignUrl,first.url);
});

test('targetView sets Uploaded only upon API confirmation and never on error',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel='tv-status-test';
 await call('channels',admin,{slug:channel,name:'Status Channel'});
 const id=randomUUID();
 records.set('jobs/'+id,{tag:'tv1',value:{id,channel,created:new Date().toISOString(),bytes:100,targets:{youtube:{videoId:'v123',uploadedBytes:100}}}});
 const res1=await call('videos/'+id,admin);
 assert.equal(res1.data.targets.youtube.status,'Processing on YouTube');
 assert.equal(res1.data.targets.youtube.uploadConfirmed,false);

 records.get('jobs/'+id).value.targets.youtube.uploadConfirmed=true;
 records.get('jobs/'+id).value.targets.youtube.uploadStatus='uploaded';
 const res2=await call('videos/'+id,admin);
 assert.equal(res2.data.targets.youtube.status,'Uploaded');
 assert.equal(res2.data.targets.youtube.uploadConfirmed,true);

 records.get('jobs/'+id).value.targets.youtube.error='Failed to process';
 const res3=await call('videos/'+id,admin);
 assert.equal(res3.data.targets.youtube.status,'Needs attention');
 assert.notEqual(res3.data.targets.youtube.status,'Uploaded');
});

test('cron publisher selects oldest video per channel and campaign and dispatches it',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel='cron-test-channel';
 await call('channels',admin,{slug:channel,name:'Cron Test Channel',youtube:'connected'});
 const now=Date.now();
 const id1=randomUUID();
 const id2=randomUUID();
 records.set('jobs/'+id1,{tag:'t1',value:{id:id1,channel,campaignName:'summer-campaign',created:new Date(now-7200000).toISOString(),bytes:100,targets:{youtube:{videoId:'v123'}}}});
 records.set('jobs/'+id2,{tag:'t2',value:{id:id2,channel,campaignName:'summer-campaign',created:new Date(now-3600000).toISOString(),bytes:100,targets:{youtube:{videoId:'v456'}}}});
 assert.equal((await call('cron/schedule',admin)).code,404);
 const pubRes=await call('cron/publish',admin);
 assert.equal(pubRes.code,200);
 assert.ok(pubRes.data.published.some(p=>p.id===id1));
 assert.ok(!pubRes.data.published.some(p=>p.id===id2));
 const job1Done=await call('videos/'+id1,admin);
 assert.equal(job1Done.data.targets.youtube.status,'Published');
 assert.ok(job1Done.data.targets.youtube.publishedAt);
 const secondRun=await call('cron/publish',admin);
 assert.ok(!secondRun.data.published.some(p=>p.id===id2));
});

test('cron publishes targets even when legacy manual markers are present',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel='manual-target-cron';
 await call('channels',admin,{slug:channel,name:'Manual target',youtube:'connected'});
 const id=randomUUID();
 records.set('jobs/'+id,{tag:'initial',value:{id,channel,campaignName:id,created:new Date().toISOString(),bytes:3,manualTargets:['youtube'],targets:{youtube:{videoId:'v123',manualOnly:true}}}});
 const result=await call('cron/publish',admin);
 assert.equal(result.code,200);
 assert.ok(result.data.published.some(item=>item.id===id));
 assert.equal((await call('videos/'+id,admin)).data.targets.youtube.status,'Published');
});

test('manual and cron publishing wait while a Content Rewards campaign is out of budget',async t=>{
 const admin=process.env.ADMIN_TOKEN,channel='budget-gate',id=randomUUID();
 const campaignUrl='https://contentrewards.com/c/campaigns/paused-test';
 await call('channels',admin,{slug:channel,name:'Budget gate',instagram:'token',instagramId:'127',campaigns:[{name:'Budget campaign',url:campaignUrl}]});
 records.set('jobs/'+id,{tag:'initial',value:{id,channel,campaignName:'Budget campaign',campaignUrls:['https://contentrewards.com/c/campaigns/old-test'],created:new Date().toISOString(),bytes:3,targets:{instagram:{}}}});
 let checks=0;
 t.mock.method(globalThis,'fetch',async address=>{
   assert.equal(String(address),campaignUrl);
   checks++;
   return new Response(String.raw`\"id\":\"paused-test\",\"budgetCents\":10000,\"metrics\":{\"budgetSpentCents\":10000},\"status\":\"paused\"`,{headers:{'Content-Type':'text/html'}});
 });
 const manual=await call('videos/'+id+'/publish/instagram',admin,{});
 assert.equal(manual.code,409);
 assert.match(manual.data.error,/out of budget/);
 const cron=await call('cron/publish',admin);
 assert.equal(cron.code,200);
 assert.ok(cron.data.skipped.some(item=>item.id===id));
 assert.deepEqual(records.get('jobs/'+id).value.targets.instagram,{});
 assert.equal(checks,2);
});

test('cron publisher keeps matching campaign names separate across channels',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const campaign='shared-'+randomUUID();
 const ids=[];
 for(const channel of ['cron-channel-a','cron-channel-b']){
   await call('channels',admin,{slug:channel,name:channel,youtube:'connected'});
   const id=randomUUID();
   ids.push(id);
   records.set('jobs/'+id,{tag:'initial',value:{id,channel,campaignName:campaign,created:new Date().toISOString(),bytes:100,targets:{youtube:{videoId:'v123'}}}});
 }
 const result=await call('cron/publish',admin);
 assert.equal(result.code,200);
 assert.deepEqual(result.data.published.filter(item=>ids.includes(item.id)).map(item=>item.id).sort(),ids.sort());
});

test('cron publishes each connected platform for every channel even after one platform posted today',async t=>{
 const admin=process.env.ADMIN_TOKEN;
 const accountId='shared-'+randomUUID()+'@gmail.com';
 await call('reward-accounts',admin,{id:accountId,name:'Shared reward account'});
 const ids=[];
 for(const channel of ['all-platforms-a','all-platforms-b']){
   await call('channels',admin,{slug:channel,name:channel,rewardAccountId:accountId,youtube:'connected',instagram:'token',instagramId:channel==='all-platforms-a'?'128':'129'});
   const id=randomUUID();ids.push(id);
   records.set('jobs/'+id,{tag:'initial',value:{id,channel,campaignName:'daily',created:new Date().toISOString(),bytes:100,instagramDescription:'Reel caption',youtubeDescription:'Short description',targets:{youtube:{videoId:'v123'},instagram:{mediaId:'reel'}}}});
 }
 t.mock.method(globalThis,'fetch',async url=>{
   if(String(url).includes('graph.facebook.com') && String(url).includes('fields=permalink'))return Response.json({permalink:'https://www.instagram.com/reel/abc/'});
   throw Error(String(url));
 });
 const first=await call('cron/publish',admin);
 assert.equal(first.code,200);
 for(const id of ids)assert.deepEqual(first.data.published.filter(p=>p.id===id).map(p=>p.platform).sort(),['instagram','youtube']);
 const nextId=randomUUID();
 records.set('jobs/'+nextId,{tag:'initial',value:{id:nextId,channel:'all-platforms-a',campaignName:'different',created:new Date().toISOString(),bytes:100,targets:{youtube:{done:true,url:'https://www.youtube.com/shorts/old',publishedAt:new Date().toISOString()},instagram:{mediaId:'reel'}}}});
 const second=await call('cron/publish',admin);
 assert.ok(second.data.published.some(p=>p.id===nextId && p.platform==='instagram'));
 assert.ok(!second.data.published.some(p=>p.id===nextId && p.platform==='youtube'));
});

test('POST /api/v1/videos requires seven fields without internal metadata',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel='req-fields-test';
 await call('channels',admin,{slug:channel,name:'Req Test',rewardAccountId:'test-account@gmail.com',instagram:'token',instagramId:'130',campaigns:[{name:'Main Camp',url:'https://contentrewards.com/c/campaigns/main'}]});
 const valid={
   channel,
   title:'Valid Title',
   campaignName:'Main Camp',
   videoFileName:'clip.mp4',
   thumbnailFileName:'cover.jpg',
   youtubeDescription:'Valid YT description',
   instagramDescription:'Valid IG description',
   platforms:['instagram']
 };
 const channelKey=(await call('channels/'+channel+'/key',admin,{})).data.key;
 assert.equal((await call('videos',admin,valid,randomUUID(),{'x-test-expect-admin':'1'})).code,401);
 const fields=['channel','title','campaignName','videoFileName','thumbnailFileName','youtubeDescription','instagramDescription'];
 for(const field of fields){
   const invalid={...valid};
   delete invalid[field];
   const res=await call('videos',channelKey,invalid,randomUUID());
   assert.equal(res.code,400,`Missing field ${field} must return 400`);
 }
 const ok=await call('videos',channelKey,valid,randomUUID());
 assert.equal(ok.code,200);
});

test('a new video targets every connected platform even if the request names one',async()=>{
 const admin=process.env.ADMIN_TOKEN,channel='auto-target-both';
 await call('channels',admin,{slug:channel,name:'Both platforms',youtube:'refresh',instagram:'token',instagramId:'131'});
 const key=(await call('channels/'+channel+'/key',admin,{})).data.key;
 const id=randomUUID();
 const result=await call('videos',key,{channel,title:'Both',campaignName:'daily',videoFileName:'both.mp4',thumbnailFileName:'both.jpg',youtubeDescription:'Short',instagramDescription:'Reel',platforms:['youtube']},id);
 assert.equal(result.code,200);
 assert.deepEqual(result.data.platforms,['youtube','instagram']);
 assert.deepEqual(Object.keys(records.get('jobs/'+id).value.targets),['youtube','instagram']);
});

test('cron cleanup deletes published and orphaned R2 objects uploaded before one month ago',async t=>{
 const admin=process.env.ADMIN_TOKEN;
 const channel='cleanup-test';
 await call('channels',admin,{slug:channel,name:'Cleanup Test',youtube:'connected',instagram:'token',instagramId:'132'});
 const channelKey=(await call('channels/'+channel+'/key',admin,{})).data.key;
 const now=Date.parse('2026-12-31T08:00:00Z');
 t.mock.method(Date,'now',()=>now);
 objects.clear();
 const nov29=new Date('2026-11-30T04:59:59Z'); // 2026-11-29 23:59:59 EST
 const nov30=new Date('2026-11-30T05:00:00Z'); // 2026-11-30 00:00:00 EST
 const nov10=new Date('2026-11-10T15:00:00Z');
 const pubOldId=randomUUID(),pubEdgeId=randomUUID(),partialId=randomUUID(),leasedId=randomUUID(),noTargetsId=randomUUID();
 const pubOldVideo=channel+'/camp/old-pub.mp4',pubOldThumb=channel+'/camp/old-pub.jpg';
 const pubEdgeVideo=channel+'/camp/nov30-pub.mp4',pubEdgeThumb=channel+'/camp/nov30-pub.jpg';
 const partialVideo=channel+'/camp/partial.mp4',partialThumb=channel+'/camp/partial.jpg';
 const leasedVideo=channel+'/camp/leased.mp4';
 const noTargetsVideo=channel+'/camp/no-targets.mp4';
 const orphanVideo=channel+'/camp/orphan.mp4',orphanThumb=channel+'/camp/orphan.jpg';
 records.set('jobs/'+pubOldId,{tag:'c1',value:{id:pubOldId,channel,key:pubOldVideo,thumbnailKey:pubOldThumb,created:nov29.toISOString(),targets:{youtube:{done:true},instagram:{done:true}}}});
 records.set('jobs/'+pubEdgeId,{tag:'c2',value:{id:pubEdgeId,channel,key:pubEdgeVideo,thumbnailKey:pubEdgeThumb,created:nov30.toISOString(),targets:{youtube:{done:true}}}});
 records.set('jobs/'+partialId,{tag:'c3',value:{id:partialId,channel,key:partialVideo,thumbnailKey:partialThumb,created:nov10.toISOString(),targets:{youtube:{done:true},instagram:{}}}});
 records.set('jobs/'+leasedId,{tag:'c4',value:{id:leasedId,channel,key:leasedVideo,created:nov10.toISOString(),lease:now+60000,targets:{youtube:{done:true}}}});
 records.set('jobs/'+noTargetsId,{tag:'c5',value:{id:noTargetsId,channel,key:noTargetsVideo,created:nov10.toISOString(),targets:{}}});
 objects.set(pubOldVideo,{bytes:100,contentType:'video/mp4',lastModified:nov29});
 objects.set(pubOldThumb,{bytes:20,contentType:'image/jpeg',lastModified:nov29});
 objects.set(pubEdgeVideo,{bytes:200,contentType:'video/mp4',lastModified:nov30});
 objects.set(pubEdgeThumb,{bytes:30,contentType:'image/jpeg',lastModified:nov30});
 objects.set(partialVideo,{bytes:300,contentType:'video/mp4',lastModified:nov10});
 objects.set(partialThumb,{bytes:40,contentType:'image/jpeg',lastModified:nov10});
 objects.set(leasedVideo,{bytes:500,contentType:'video/mp4',lastModified:nov10});
 objects.set(noTargetsVideo,{bytes:600,contentType:'video/mp4',lastModified:nov10});
 objects.set(orphanVideo,{bytes:50,contentType:'video/mp4',lastModified:nov29});
 objects.set(orphanThumb,{bytes:10,contentType:'image/jpeg',lastModified:nov29});

 assert.equal((await call('cron/cleanup',channelKey)).code,403);
 const dry=await call('cron/cleanup?dryRun=true',admin);
 assert.equal(dry.code,200);
 assert.equal(dry.data.cutoffDay,'2026-11-30');
 assert.equal(dry.data.dryRun,true);
 assert.deepEqual(dry.data.deleted.sort(),[orphanThumb,orphanVideo,pubOldThumb,pubOldVideo].sort());
 assert.equal(dry.data.bytesFreed,180);
 assert.equal(dry.data.skippedCount,4);
 assert.equal(objects.has(pubOldVideo),true);

 const run=await call('cron/cleanup',admin);
 assert.equal(run.code,200);
 assert.equal(run.data.cutoffDay,'2026-11-30');
 assert.equal(run.data.dryRun,false);
 assert.equal(run.data.deletedCount,4);
 assert.equal(run.data.bytesFreed,180);
 assert.equal(run.data.skippedCount,4);
 assert.deepEqual(run.data.errors,[]);
 for(const k of [pubOldVideo,pubOldThumb,orphanVideo,orphanThumb])assert.equal(objects.has(k),false);
 for(const k of [pubEdgeVideo,pubEdgeThumb,partialVideo,partialThumb,leasedVideo,noTargetsVideo])assert.equal(objects.has(k),true);
});

test('channels detect Content Rewards and Vyro platforms from campaign URLs',async()=>{
 const admin=process.env.ADMIN_TOKEN;
 const crUrl='https://contentrewards.com/c/campaigns/multi-cr';
 const vyroUrl='https://app.vyro.com/campaigns/multi-vyro';
 const created=await call('channels',admin,{
  slug:'multi-platform-campaigns',
  name:'Multi Platform',
  campaigns:[
   {name:'CR Campaign',url:crUrl},
   {name:'Vyro Campaign',url:vyroUrl+'/'}
  ]
 });
 assert.equal(created.code,200);
 assert.deepEqual(created.data.campaigns.map(({name,url,platform})=>({name,url,platform})),[
  {name:'CR Campaign',url:crUrl,platform:'contentrewards'},
  {name:'Vyro Campaign',url:vyroUrl,platform:'vyro'}
 ]);
 const unsupported=await call('channels/multi-platform-campaigns',admin,{
  campaigns:[{name:'Bad URL',url:'https://example.com/campaigns/123'}]
 });
 assert.equal(unsupported.code,400);
 assert.match(unsupported.data.error,/Content Rewards or Vyro campaign URL/);
});
