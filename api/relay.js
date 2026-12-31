import {randomUUID} from 'node:crypto';
import {ready,fail,read,list,readUploadLog,listSchedules,startScheduleRun,finishScheduleRun} from '../lib/storage.js';
import {verifyWebhook,workerPayload} from '../lib/worker-protocol.js';
import {workerRequest,publicWorkerAccount} from '../lib/home-worker.js';
import {rewardAccount} from '../lib/reward-accounts.js';
import {sessionFor,login,logout,checkBrowserRequest} from '../lib/auth.js';
import {finishYouTube} from '../lib/youtube-oauth.js';
import {finishInstagram} from '../lib/instagram-oauth.js';
import {resolveJobCampaign} from '../lib/campaigns.js';
import {hash,same,uuid,publicChannel,publicJob} from '../lib/relay/shared.js';
import {cronRoute} from '../lib/relay/cron.js';
import {rewardAccountRoute,deleteRewardAccountRoute,channelRoute,deleteChannelRoute} from '../lib/relay/admin.js';
import {createVideo,videoRoute} from '../lib/relay/videos.js';

async function run(req,res){
  const url=new URL(req.url,'http://localhost');
  const route=(url.searchParams.get('route') || url.pathname.replace(/^\/api\/v1\/?/,'')).split('/').filter(Boolean);
  const [group,id,action,platform]=route;
  const method=req.method;
  if(group==='cron')console.info('ClipRelay cron request',{action:id,method});
  if(group==='status' && method==='GET'){
    const required=['DATABASE_URL','ADMIN_TOKEN','ENCRYPTION_KEY','R2_ACCOUNT_ID','R2_BUCKET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY','GOOGLE_CLIENT_ID','GOOGLE_CLIENT_SECRET','APP_URL'];
    const missing=required.filter(name=>!process.env[name]?.trim());
    const invalid=[];
    if(process.env.ADMIN_TOKEN && process.env.ADMIN_TOKEN.length<24) invalid.push('ADMIN_TOKEN must have at least 24 characters');
    if(process.env.ENCRYPTION_KEY && !/^[a-f0-9]{64}$/i.test(process.env.ENCRYPTION_KEY)) invalid.push('ENCRYPTION_KEY must be 64 hexadecimal characters');
    let dbStatus = 'untested';
    if(process.env.DATABASE_URL){
      try {
        const {databasePool} = await import('../lib/database.js');
        await databasePool().query('SELECT 1');
        dbStatus = 'connected';
      } catch(err) {
        dbStatus = 'error: ' + (err.code || err.message);
      }
    }
    return {configured:ready(),missing,invalid,storage:'postgres',database:dbStatus};
  }
  if(!ready()) throw fail(503,'Set the workspace environment variables to enable live operations.');
  if(group==='oauth' && id==='youtube' && action==='callback' && method==='GET'){
    await finishYouTube(req,res,url);
    return;
  }
  if(group==='oauth' && id==='instagram' && action==='callback' && method==='GET'){
    await finishInstagram(req,res,url);
    return;
  }
  const body=typeof req.body==='string'?JSON.parse(req.body || '{}'):(req.body || {});
  if(group==='auth'){
    if(id==='login' && method==='POST') return login(req,res,body.token);
    if(id==='logout' && method==='POST') return logout(req,res);
    if(id==='session' && method==='GET') return {authenticated:!!await sessionFor(req)};
    throw fail(404,'Endpoint not found.');
  }
  const token=(req.headers.authorization || '').replace(/^Bearer /,'');
  const bearerAdmin=same(token,process.env.ADMIN_TOKEN);
  const isVercelCron=Boolean(process.env.CRON_SECRET && same(token,process.env.CRON_SECRET));
  const browserSession=!token?await sessionFor(req):null;
  const admin=bearerAdmin || isVercelCron || !!browserSession;
  if(browserSession && method!=='GET') checkBrowserRequest(req);
  let scope,workerAccount;
  if(!admin && req.headers['x-worker-account']){
    const accountId=req.headers['x-worker-account'];
    const raw=method==='GET' || method==='HEAD'?'':typeof req.body==='string'?req.body:(req.body?JSON.stringify(req.body):'');
    const payload=workerPayload(method,'/api/v1/'+route.join('/'),accountId,req.headers['x-worker-instance'],raw);
    if(!process.env.CLIPRELAY_SECRET || process.env.CLIPRELAY_SECRET===process.env.HOME_WORKER_SECRET || !verifyWebhook(process.env.CLIPRELAY_SECRET,req.headers['x-cliprelay-timestamp'],payload,req.headers['x-cliprelay-signature']))throw fail(401,'Invalid worker signature.');
    await rewardAccount(accountId);
    workerAccount=accountId;
    if(group==='worker' && method==='POST')return workerRequest(id,workerAccount,body);
    if(!(group==='videos' && uuid.test(id || '') && ((method==='GET' && !action) || (method==='POST' && action==='submission' && ['claim','confirm','fail'].includes(body.step)))))throw fail(403,'Workers can only read assigned uploads and submit rewards.');
  }
  if(!admin && !workerAccount){
    const match=/^cr_([a-z0-9-]{1,48})\.([a-f0-9]{64})$/.exec(token);
    if(!match) throw fail(401,'Enter a valid workspace or agent key.');
    const record=await read('channels/'+match[1]).catch(e=>{if(e.status!==404) throw e;});
    if(!record || !same(record.value.agentKey,hash(token).toString('hex'))) throw fail(401,'Invalid agent key.');
    scope=match[1];
  }

  if(group==='videos' && (bearerAdmin || isVercelCron) && !scope && !workerAccount)throw fail(401,'Use the channel API key for video APIs.');
  const restricted=()=>{if(!admin) throw fail(403,'Workspace administrator access required.');};
  if(group==='uploads' && uuid.test(id || '') && method==='GET'){
    const log=await readUploadLog(id);
    if(scope && log.channel!==scope)throw fail(403,'Key belongs to another channel.');
    return log;
  }
  if(group==='overview' && method==='GET') {
    restricted();
    const [channels,jobs,rewardAccounts,schedules]=await Promise.all([list('channels'),list('jobs'),list('rewardAccounts'),listSchedules()]);
    const accounts=await Promise.all(rewardAccounts.map(publicWorkerAccount));
    const bySlug=new Map(channels.map(channel=>[channel.slug,channel]));
    for(const job of jobs)resolveJobCampaign(job,bySlug.get(job.channel));
    return {rewardAccounts:accounts,channels:channels.map(publicChannel),jobs:jobs.sort((a,b)=>b.created.localeCompare(a.created)).map(publicJob),schedules};
  }
  if(group==='cron'){
    restricted();
    const schedule=isVercelCron?req.headers['ce-vssschedulename']:null;
    if(!schedule)return cronRoute({id,method,url,body});
    if(!['publish-weekdays','publish-weekends','cleanup-r2-monthly'].includes(schedule) || (schedule==='cleanup-r2-monthly'?id!=='cleanup':id!=='publish'))throw fail(400,'Unknown schedule.');
    const runId=await startScheduleRun(schedule,req.headers['ce-id']);
    if(!runId)return {ok:true,duplicate:true};
    try{
      const result=await cronRoute({id,method,url,body});
      await finishScheduleRun(runId,'completed',result);
      return result;
    }catch(error){
      await finishScheduleRun(runId,'failed',{error:error.message});
      throw error;
    }
  }
  if(group==='reward-accounts' && method==='POST'){
    restricted();
    return rewardAccountRoute({id,action,body});
  }
  if(group==='reward-accounts' && method==='DELETE' && id && !action){
    restricted();
    return deleteRewardAccountRoute({id});
  }
  if(group==='channels' && method==='POST'){
    restricted();
    return channelRoute({id,action,body,res});
  }
  if(group==='channels' && method==='DELETE' && id && !action){
    restricted();
    return deleteChannelRoute({id});
  }
  if(group==='videos' && !id && method==='POST')return createVideo({req,body,scope});
  if(group==='videos' && uuid.test(id || ''))return videoRoute({req,id,action,platform,method,body,scope,workerAccount,restricted});
  throw fail(404,'Endpoint not found.');
}
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  try {const result=await run(req,res);if(!res.writableEnded)res.status(200).json(result);}
  catch(e){
    const status=e.status || (e instanceof SyntaxError?400:500);
    const reference=randomUUID();
    if(status>=500){
      // Log diagnostic identifiers only. Provider messages, request URLs and bodies can contain secrets.
      const identifier=value=>typeof value==='string'?value.replace(/[^a-zA-Z0-9_.:-]/g,'').slice(0,120):undefined;
      console.error('ClipRelay request failed',{
        reference,
        status,
        error:identifier(e.name),
        code:identifier(e.code || e.cause?.code),
        hostname:identifier(e.hostname || e.cause?.hostname),
        syscall:identifier(e.syscall),
        providerStatus:e.$metadata?.httpStatusCode,
        providerRequestId:identifier(e.$metadata?.requestId)
      });
    }
    const message=e.status?e.message:status===400?'Invalid JSON.':'Data request failed. Check the server configuration.';
    res.status(status).json({error:status>=500?message+' Reference: '+reference:message});
  }
}
