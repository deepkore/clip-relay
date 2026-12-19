import {webhookSignature} from './worker-protocol.js';
import {activeWorkerTunnel} from './home-worker.js';

export async function sendHomeWebhook(job,platform,{source}={}){
  const attemptedAt=new Date().toISOString();
  if(!process.env.HOME_WORKER_SECRET)return {accepted:false,attemptedAt,error:'Configure HOME_WORKER_SECRET.'};
  try{
    const tunnel=await activeWorkerTunnel(job.rewardAccountId);
    if(!tunnel)return {accepted:false,attemptedAt,error:'No active worker tunnel. Start the home worker and wait for its heartbeat, then resend from Activity.'};
    if(process.env.HOME_WORKER_SECRET.length<32)throw Error('Invalid configuration');
    const endpoint=new URL('/home-worker/webhook',tunnel);
    const body=JSON.stringify({jobId:job.id,platform,rewardAccountId:job.rewardAccountId,url:job.targets[platform].url,campaignUrls:job.campaignUrls ?? [job.campaignUrl]});
    const timestamp=String(Date.now());
    const headers={'Content-Type':'application/json','X-ClipRelay-Timestamp':timestamp,'X-ClipRelay-Signature':webhookSignature(process.env.HOME_WORKER_SECRET,timestamp,body)};
    if(typeof source==='string' && /^[a-z0-9_-]{1,32}$/i.test(source))headers['X-ClipRelay-Source']=source;
    const response=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),headers,body});
    const receipt=await response.json();
    if(!response.ok || receipt.accepted!==true || receipt.jobId!==job.id)throw Error('Receiver did not acknowledge');
    return {accepted:true,attemptedAt};
  }catch{return {accepted:false,attemptedAt,error:'Home PC did not acknowledge the webhook. Check the worker and Cloudflare tunnel, then resend from Activity.'};}
}
