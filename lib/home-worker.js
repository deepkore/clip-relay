import {isGmailAccountId,GMAIL_ACCOUNT_ID_ERROR} from './account-id.js';
import {read,save,fail} from './storage.js';

const instancePattern=/^[a-f0-9-]{36}$/;
const leaseMs=90000;
export function tunnelOrigin(value){
  if(value===null || value===undefined || value==='')return null;
  if(typeof value!=='string' || !/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.trycloudflare\.com\/?$/.test(value))throw fail(400,'tunnelUrl must be a Cloudflare Quick Tunnel HTTPS origin.');
  return new URL(value).origin;
}
async function workerRecord(accountId){
  try{return await read('workers/'+accountId);}catch(e){if(e.status!==404)throw e;return null;}
}
export async function activeWorkerTunnel(accountId){
  if(!isGmailAccountId(accountId))return null;
  const worker=(await workerRecord(accountId))?.value;
  if(!worker || worker.expires<=Date.now() || !Number.isFinite(worker.expires))return null;
  return tunnelOrigin(worker.tunnelUrl);
}
export async function registeredWorkerTunnel(accountId){
  if(!isGmailAccountId(accountId))return null;
  const worker=(await workerRecord(accountId))?.value;
  if(!worker)return null;
  return tunnelOrigin(worker.tunnelUrl);
}
export async function publicWorkerAccount(account){
  const worker=(await workerRecord(account.id))?.value;
  return {id:account.id,name:account.name,platform:account.platform,platforms:account.platforms || [account.platform],
    worker:worker?{online:worker.expires>Date.now(),lastSeen:worker.lastSeen,state:worker.state,hasBrowserProfile:typeof worker.hasBrowserProfile==='boolean'?worker.hasBrowserProfile:null}:null};
}
export async function assertWorkerLease(accountId,instance){
  const worker=(await workerRecord(accountId))?.value;
  if(!worker || worker.instance!==instance || worker.expires<=Date.now())throw fail(409,'Worker lease expired or belongs to another PC.');
}
export async function workerRequest(action,accountId,body){
  if(!isGmailAccountId(accountId))throw fail(400,GMAIL_ACCOUNT_ID_ERROR);
  if(!instancePattern.test(body.instance || ''))throw fail(400,'Worker instance ID is required.');
  if(action==='check')return {ok:true};
  if(action==='tunnel'){
    const current=await workerRecord(accountId);
    const now=Date.now();
    const tunnelUrl=tunnelOrigin(body.tunnelUrl);
    // A replacement worker may register immediately. A late close event from the
    // previous instance must not erase the replacement's URL.
    if(tunnelUrl===null && current && current.value.instance!==body.instance)return {ok:true};
    const sameInstance=current?.value.instance===body.instance;
    await save('workers/'+accountId,{
      ...current?.value,instance:body.instance,expires:sameInstance?current.value.expires:0,
      state:sameInstance?current.value.state:'offline',tunnelUrl,
      tunnelUpdatedAt:new Date(now).toISOString()
    },current?.tag);
    return {ok:true};
  }
  if(action==='heartbeat'){
    const current=await workerRecord(accountId);
    if(current?.value.instance!==body.instance && (current?.value.expires>Date.now() || current?.value.tunnelUrl))throw fail(409,'Another worker is online for this reward account.');
    const state=['idle','submitting','needs-attention'].includes(body.state)?body.state:'idle';
    const hasBrowserProfile=typeof body.hasBrowserProfile==='boolean'?body.hasBrowserProfile:null;
    const tunnelUrl=Object.hasOwn(body,'tunnelUrl')?tunnelOrigin(body.tunnelUrl):current?.value.instance===body.instance?current.value.tunnelUrl:null;
    const now=new Date().toISOString();
    await save('workers/'+accountId,{instance:body.instance,expires:Date.now()+leaseMs,lastSeen:now,state,hasBrowserProfile,tunnelUrl,tunnelUpdatedAt:tunnelUrl?now:null},current?.tag);
    return {ok:true};
  }
  await assertWorkerLease(accountId,body.instance);
  if(action==='stop'){
    const current=await workerRecord(accountId);
    await save('workers/'+accountId,{...current.value,expires:0,state:'offline'},current.tag);
    return {ok:true};
  }
  throw fail(404,'Unknown worker action.');
}
