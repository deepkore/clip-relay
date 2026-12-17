import {test,mock} from 'node:test';
import assert from 'node:assert/strict';
const records=new Map();
mock.module('../lib/storage.js',{namedExports:{
 read:async key=>{if(!records.has(key))throw Object.assign(Error('missing'),{status:404});return structuredClone(records.get(key));},
 save:async(key,value)=>{records.set(key,{value,tag:'saved'});},
 fail:(status,message)=>Object.assign(Error(message),{status})
}});
const {sendHomeWebhook}=await import('../lib/home-webhook.js');
const {workerRequest,activeWorkerTunnel,tunnelOrigin}=await import('../lib/home-worker.js');
import {webhookSignature,verifyWebhook} from '../lib/worker-protocol.js';
test('webhook rejects tampering, expired requests and invalid signatures',()=>{
 const secret='a'.repeat(64),body=JSON.stringify({jobId:'test'}),timestamp=String(Date.now());
 const signature=webhookSignature(secret,timestamp,body);
 assert.equal(verifyWebhook(secret,timestamp,body,signature),true);
 assert.equal(verifyWebhook(secret,timestamp,body+' ',signature),false);
 assert.equal(verifyWebhook(secret,timestamp,body,signature,Number(timestamp)+300001),false);
 assert.equal(verifyWebhook(secret,timestamp,body,'bad'),false);
});
test('webhook delivery requires receiver acknowledgement and preserves offline errors',async t=>{
 process.env.HOME_WORKER_URL='https://receiver.example/home-worker/webhook';process.env.HOME_WORKER_SECRET='b'.repeat(64);
 const job={id:'test',rewardAccountId:'creator',campaignUrls:['campaign'],targets:{youtube:{url:'https://youtube.com/watch?v=test'}}};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  assert.equal(options.redirect,'error');
  assert.equal(verifyWebhook(process.env.HOME_WORKER_SECRET,options.headers['X-ClipRelay-Timestamp'],options.body,options.headers['X-ClipRelay-Signature']),true);
  assert.equal(JSON.parse(options.body).url,job.targets.youtube.url);
  return {ok:true,json:async()=>({accepted:true,jobId:'test'})};
 });
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 process.env.HOME_WORKER_URL='https://fallback.example/home-worker/webhook';
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 process.env.HOME_WORKER_URL='http://192.168.1.10:4317/home-worker/webhook';
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 process.env.HOME_WORKER_URL='http://[2001:db8::10]:4317/home-worker/webhook';
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 process.env.HOME_WORKER_URL='ftp://192.168.1.10:4317/home-worker/webhook';
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,false);
 t.mock.method(globalThis,'fetch',async()=>{throw Error('offline');});
 process.env.HOME_WORKER_URL='https://fallback.example/home-worker/webhook';
 const offline=await sendHomeWebhook(job,'youtube');
 assert.equal(offline.accepted,false);
 assert.match(offline.error,/Cloudflare tunnel/);
 delete process.env.HOME_WORKER_URL;delete process.env.HOME_WORKER_SECRET;
});


test('signed heartbeat state selects the current account tunnel and expires safely',async t=>{
 const instance='11111111-1111-1111-1111-111111111111';
 process.env.HOME_WORKER_SECRET='b'.repeat(64);
 process.env.HOME_WORKER_URL='https://fallback.example/home-worker/webhook';
 t.after(()=>{delete process.env.HOME_WORKER_SECRET;delete process.env.HOME_WORKER_URL;records.clear();});
 const received=[];
 const job={id:'tunnel-job',rewardAccountId:'creator',targets:{youtube:{url:'https://youtube.com/watch?v=test'}}};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  received.push(String(url));
  assert.equal(verifyWebhook(process.env.HOME_WORKER_SECRET,options.headers['X-ClipRelay-Timestamp'],options.body,options.headers['X-ClipRelay-Signature']),true);
  return {ok:true,json:async()=>({accepted:true,jobId:job.id})};
 });
 await workerRequest('heartbeat','creator',{instance,tunnelUrl:'https://first.trycloudflare.com/'});
 assert.equal(await activeWorkerTunnel('creator'),'https://first.trycloudflare.com');
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,true);
 assert.equal(received.at(-1),'https://first.trycloudflare.com/home-worker/webhook');
 await workerRequest('heartbeat','creator',{instance,tunnelUrl:'https://second.trycloudflare.com'});
 await sendHomeWebhook(job,'youtube');assert.equal(received.at(-1),'https://second.trycloudflare.com/home-worker/webhook');
 await sendHomeWebhook({...job,rewardAccountId:'another'},'youtube');assert.equal(received.at(-1),process.env.HOME_WORKER_URL);
 await assert.rejects(workerRequest('heartbeat','creator',{instance:'22222222-2222-2222-2222-222222222222',tunnelUrl:'https://other.trycloudflare.com'}),e=>e.status===409);
 for(const value of ['http://first.trycloudflare.com','https://127.0.0.1','https://first.trycloudflare.com.evil.test','https://first.trycloudflare.com/path','https://first.trycloudflare.com?x=1','https://user@first.trycloudflare.com','https://first.trycloudflare.com:443',42])assert.throws(()=>tunnelOrigin(value));
 await assert.rejects(workerRequest('heartbeat','creator',{instance,tunnelUrl:'http://127.0.0.1'}),e=>e.status===400);
 assert.equal(await activeWorkerTunnel('creator'),'https://second.trycloudflare.com');
 records.get('workers/creator').value.expires=Date.now()-1;
 await sendHomeWebhook(job,'youtube');assert.equal(received.at(-1),process.env.HOME_WORKER_URL);
 delete process.env.HOME_WORKER_URL;
 const count=received.length;
 assert.equal((await sendHomeWebhook(job,'youtube')).accepted,false);assert.equal(received.length,count);
 await workerRequest('heartbeat','creator',{instance,tunnelUrl:null});assert.equal(await activeWorkerTunnel('creator'),null);
 await workerRequest('heartbeat','creator',{instance,tunnelUrl:'https://third.trycloudflare.com'});
 await workerRequest('stop','creator',{instance});assert.equal(await activeWorkerTunnel('creator'),null);
});
