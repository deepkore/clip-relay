import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
const records=new Map();
mock.module('../lib/storage.js',{namedExports:{
 read:async key=>{if(!records.has(key))throw Object.assign(Error('missing'),{status:404});return structuredClone(records.get(key));},
 save:async(key,value)=>{records.set(key,{value,tag:'saved'});},
 fail:(status,message)=>Object.assign(Error(message),{status})
}});
const {sendHomeWebhook}=await import('../lib/home-webhook.js');
const {workerRequest,activeWorkerTunnel,registeredWorkerTunnel,tunnelOrigin}=await import('../lib/home-worker.js');
import {webhookSignature,verifyWebhook} from '../lib/worker-protocol.js';
function readyResponse(url,options){
 if(!String(url).endsWith('/home-worker/ready'))return null;
 const timestamp=options.headers['X-ClipRelay-Timestamp'];
 assert.equal(verifyWebhook(process.env.HOME_WORKER_SECRET,timestamp,options.body,options.headers['X-ClipRelay-Signature']),true);
 const {nonce}=JSON.parse(options.body);
 return {ok:true,json:async()=>({signature:webhookSignature(process.env.HOME_WORKER_SECRET,timestamp,'ready:'+nonce)})};
}
test('webhook rejects tampering, expired requests and invalid signatures',()=>{
 const secret='a'.repeat(64),body=JSON.stringify({jobId:'test'}),timestamp=String(Date.now());
 const signature=webhookSignature(secret,timestamp,body);
 assert.equal(verifyWebhook(secret,timestamp,body,signature),true);
 assert.equal(verifyWebhook(secret,timestamp,body+' ',signature),false);
 assert.equal(verifyWebhook(secret,timestamp,body,signature,Number(timestamp)+300001),false);
 assert.equal(verifyWebhook(secret,timestamp,body,'bad'),false);
});
test('webhook delivery requires receiver acknowledgement and preserves offline errors',async t=>{
 process.env.HOME_WORKER_SECRET='b'.repeat(64);
 const job={id:'test',rewardAccountId:'creator@gmail.com',campaignUrls:['campaign'],targets:{youtube:{url:'https://youtube.com/watch?v=test'}}};
 records.set('workers/creator@gmail.com',{value:{expires:Date.now()+90000,tunnelUrl:'https://receiver.trycloudflare.com'}});
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const ready=readyResponse(url,options);if(ready)return ready;
  assert.equal(String(url),'https://receiver.trycloudflare.com/home-worker/webhook');
  assert.equal(options.redirect,'error');
  assert.equal(verifyWebhook(process.env.HOME_WORKER_SECRET,options.headers['X-ClipRelay-Timestamp'],options.body,options.headers['X-ClipRelay-Signature']),true);
  assert.equal(JSON.parse(options.body).url,job.targets.youtube.url);
  return {ok:true,json:async()=>({accepted:true,jobId:'test'})};
 });
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 let probes=0;
 t.mock.method(globalThis,'fetch',async()=>{probes++;return {ok:true,json:async()=>({signature:'invalid'})};});
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,false);
 assert.equal(probes,1,'Unverified tunnel never receives job details');
 t.mock.method(globalThis,'fetch',async()=>{throw Error('offline');});
 const offline=await sendHomeWebhook(job,'youtube');
 assert.equal(offline.accepted,false);
 assert.match(offline.error,/Cloudflare tunnel/);
 delete process.env.HOME_WORKER_SECRET;records.clear();
});


test('signed heartbeat state selects the current account tunnel and expires safely',async t=>{
 const instance='11111111-1111-1111-1111-111111111111';
 process.env.HOME_WORKER_SECRET='b'.repeat(64);
 t.after(()=>{delete process.env.HOME_WORKER_SECRET;records.clear();});
 const received=[];
 const job={id:'tunnel-job',rewardAccountId:'creator@gmail.com',targets:{youtube:{url:'https://youtube.com/watch?v=test'}}};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const ready=readyResponse(url,options);if(ready)return ready;
  received.push(String(url));
  assert.equal(verifyWebhook(process.env.HOME_WORKER_SECRET,options.headers['X-ClipRelay-Timestamp'],options.body,options.headers['X-ClipRelay-Signature']),true);
  return {ok:true,json:async()=>({accepted:true,jobId:job.id})};
 });
 await workerRequest('heartbeat','creator@gmail.com',{instance,tunnelUrl:'https://first.trycloudflare.com/'});
 assert.equal(await activeWorkerTunnel('creator@gmail.com'),'https://first.trycloudflare.com');
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 assert.equal(received.at(-1),'https://first.trycloudflare.com/home-worker/webhook');
 await workerRequest('heartbeat','creator@gmail.com',{instance,tunnelUrl:'https://second.trycloudflare.com'});
 await sendHomeWebhook(job,'youtube');assert.equal(received.at(-1),'https://second.trycloudflare.com/home-worker/webhook');
 const beforeOther=received.length;
 assert.equal((await sendHomeWebhook({...job,rewardAccountId:'another@gmail.com'},'youtube')).accepted,false);
 assert.equal(received.length,beforeOther);
 await assert.rejects(workerRequest('heartbeat','creator@gmail.com',{instance:'22222222-2222-2222-2222-222222222222',tunnelUrl:'https://other.trycloudflare.com'}),e=>e.status===409);
 for(const value of ['http://first.trycloudflare.com','https://127.0.0.1','https://first.trycloudflare.com.evil.test','https://first.trycloudflare.com/path','https://first.trycloudflare.com?x=1','https://user@first.trycloudflare.com','https://first.trycloudflare.com:443',42])assert.throws(()=>tunnelOrigin(value));
 await assert.rejects(workerRequest('heartbeat','creator@gmail.com',{instance,tunnelUrl:'http://127.0.0.1'}),e=>e.status===400);
 assert.equal(await activeWorkerTunnel('creator@gmail.com'),'https://second.trycloudflare.com');
 records.get('workers/creator@gmail.com').value.expires=Date.now()-1;
 const count=received.length;
 assert.equal(await activeWorkerTunnel('creator@gmail.com'),null);
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);assert.equal(received.length,count+1);
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'dispatch'})).accepted,true);
 assert.equal(received.at(-1),'https://second.trycloudflare.com/home-worker/webhook');
 records.get('workers/creator@gmail.com').value.tunnelUpdatedAt=new Date(Date.now()-37*60*60*1000).toISOString();
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'cron'})).accepted,true);
 records.get('workers/creator@gmail.com').value.tunnelUpdatedAt=new Date().toISOString();
 await workerRequest('heartbeat','creator@gmail.com',{instance,tunnelUrl:null});assert.equal(await activeWorkerTunnel('creator@gmail.com'),null);
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'dispatch'})).accepted,false);
 await workerRequest('heartbeat','creator@gmail.com',{instance,tunnelUrl:'https://third.trycloudflare.com'});
 await workerRequest('stop','creator@gmail.com',{instance});assert.equal(await activeWorkerTunnel('creator@gmail.com'),null);
 assert.equal(await registeredWorkerTunnel('creator@gmail.com'),'https://third.trycloudflare.com');
});

test('event-driven tunnel registration supports manual delivery without periodic heartbeats',async t=>{
 const instance='33333333-3333-3333-3333-333333333333';
 process.env.HOME_WORKER_SECRET='b'.repeat(64);
 t.after(()=>{delete process.env.HOME_WORKER_SECRET;records.clear();});
 const job={id:'manual-job',rewardAccountId:'creator@gmail.com',targets:{youtube:{url:'https://youtube.com/watch?v=test'}}};
 let deliveries=0;
 t.mock.method(globalThis,'fetch',async(url,options)=>{const ready=readyResponse(url,options);if(ready)return ready;deliveries++;return {ok:true,json:async()=>({accepted:true,jobId:job.id})};});
 await workerRequest('tunnel','creator@gmail.com',{instance,tunnelUrl:'https://event.trycloudflare.com'});
 assert.equal(await activeWorkerTunnel('creator@gmail.com'),null,'Tunnel registration does not create a heartbeat lease');
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'cron'})).accepted,true);
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'dispatch'})).accepted,true);
 assert.equal(deliveries,2);
 await workerRequest('tunnel','creator@gmail.com',{instance,tunnelUrl:null});
 assert.equal((await sendHomeWebhook(job,'youtube',{source:'dispatch'})).accepted,false);
 assert.equal(deliveries,2);
});

test('new signed tunnel URL replaces an older active worker without a lease wait',async()=>{
 const oldInstance='44444444-4444-4444-4444-444444444444';
 const newInstance='55555555-5555-5555-5555-555555555555';
 try{
  await workerRequest('heartbeat','creator@gmail.com',{instance:oldInstance,tunnelUrl:'https://old.trycloudflare.com'});
  assert.equal((await workerRequest('tunnel','creator@gmail.com',{instance:newInstance,tunnelUrl:'https://new.trycloudflare.com'})).ok,true);
  assert.equal(await registeredWorkerTunnel('creator@gmail.com'),'https://new.trycloudflare.com');
  assert.equal(await activeWorkerTunnel('creator@gmail.com'),null,'Replacement clears the previous lease');
  await assert.rejects(workerRequest('heartbeat','creator@gmail.com',{instance:oldInstance}),error=>error.status===409);
  await workerRequest('tunnel','creator@gmail.com',{instance:oldInstance,tunnelUrl:null});
  assert.equal(await registeredWorkerTunnel('creator@gmail.com'),'https://new.trycloudflare.com','Late close cannot clear the new URL');
  await workerRequest('heartbeat','creator@gmail.com',{instance:newInstance});
  assert.equal(await activeWorkerTunnel('creator@gmail.com'),'https://new.trycloudflare.com');
 }finally{records.clear();}
});
