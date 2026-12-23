import {randomUUID} from 'node:crypto';
import {read,save,fail,uploadURL,objectInfo,createUploadLog,readUploadLog} from '../storage.js';
import {uploadNames,verifyUploads} from '../uploads.js';
import {channelCampaigns,resolveJobCampaign} from '../campaigns.js';
import {rewardAccount,bindYouTube} from '../reward-accounts.js';
import {campaignPage,requireCampaignsAvailable} from '../content-rewards.js';
import {assertWorkerLease} from '../home-worker.js';
import {sendHomeWebhook} from '../home-webhook.js';
import {advance} from '../publish.js';
import {slugPattern,uuid,platforms,string,normalizeUrls,campaignList,publicJob,postCommitted,same} from './shared.js';

export async function createVideo({req,body,scope}){
  const channel=body.channel;
  if(!channel || typeof channel!=='string' || !channel.trim()) throw fail(400,'channel is required.');
  if(!slugPattern.test(channel)) throw fail(400,'Provide a channel folder.');
  if(scope && channel!==scope) throw fail(403,'Key belongs to another channel.');
  const c=(await read('channels/'+channel)).value;
  if(!body.title || typeof body.title!=='string' || !body.title.trim()) throw fail(400,'title is required.');
  const title=string(body.title,100,'video title');
  if(!body.instagramDescription || typeof body.instagramDescription!=='string' || !body.instagramDescription.trim()) throw fail(400,'instagramDescription is required.');
  const instagramDescription=string(body.instagramDescription,2200,'instagramDescription');
  if(!body.youtubeDescription || typeof body.youtubeDescription!=='string' || !body.youtubeDescription.trim()) throw fail(400,'youtubeDescription is required.');
  const youtubeDescription=string(body.youtubeDescription,5000,'youtubeDescription');
  const requestedTargets=body.platforms;
  if(requestedTargets!==undefined && (!Array.isArray(requestedTargets) || requestedTargets.some(p=>!platforms.includes(p) || !c[p]))) throw fail(400,'Choose connected platforms only.');
  const targets=platforms.filter(p=>c[p]);
  if(!targets.length)throw fail(400,'Connect at least one publishing platform to this channel.');
  const jobId=req.headers['idempotency-key'] ?? randomUUID();
  if(!uuid.test(jobId)) throw fail(400,'Idempotency-Key must be a lowercase UUID.');
  const names=uploadNames(body);
  if(body.campaignUrl!==undefined && body.campaignUrls!==undefined)throw fail(400,'Send campaignUrl only, not both campaign fields.');
  const requested=body.campaignUrl!==undefined?normalizeUrls(body.campaignUrl===''?[]:[body.campaignUrl]):body.campaignUrls===undefined?undefined:normalizeUrls(body.campaignUrls);
  if(requested && requested.length>1)throw fail(400,'A video can belong to only one campaign. Send campaignUrl.');
  const path='jobs/'+jobId;
  const verifyExisting=prev=>{
    const originalUrls=campaignList(prev).toSorted().join();
    resolveJobCampaign(prev,c);
    if(prev.channel!==channel || prev.title!==title || (prev.instagramDescription || '')!==instagramDescription || (prev.youtubeDescription || '')!==youtubeDescription || Object.keys(prev.targets).sort().join()!==[...new Set(targets)].sort().join() ||
      (requested && ![originalUrls,campaignList(prev).toSorted().join()].includes(requested.toSorted().join())) ||
      (names && (prev.campaignName?.toLowerCase()!==names.campaignName.toLowerCase() || (names.videoFileName!==undefined && prev.videoFileName!==names.videoFileName) || prev.thumbnailFileName!==names.thumbnailFileName))) throw fail(409,'Idempotency key already used.');
    return prev;
  };
  let job;
  try { job=verifyExisting((await read(path)).value); }
  catch(e){if(e.status!==404) throw e;}
  if(!job){
    const configured=channelCampaigns(c);
    const matchesCampaign=c.campaign && names.campaignName.toLowerCase()===c.campaign.toLowerCase();
    const selected=configured.find(item=>item.name.toLowerCase()===names.campaignName.toLowerCase()) || (matchesCampaign?{name:c.campaign}:undefined);
    if(!selected && (configured.length || c.campaign))throw fail(400,'Unknown campaignName. Choose a named campaign configured on this channel.');
    if(selected?.url && requested && (requested.length!==1 || requested[0]!==selected.url))throw fail(400,'campaignName and campaignUrl do not match.');
    const available=campaignList(c);
    if(!selected && !requested && available.length>1) throw fail(400,'Select a campaignName configured on this channel.');
    const campaignUrls=selected?.url?[selected.url]:requested ?? available;
    if(campaignUrls.some(url=>!available.includes(url))) throw fail(400,'Choose campaigns associated with this channel.');
    if(campaignUrls.length){
      await rewardAccount(c.rewardAccountId);
      if(targets.includes('youtube'))await bindYouTube(c.youtubeChannelId,c.rewardAccountId);
    }
    const campaignName=selected?.name || configured.find(item=>item.url===campaignUrls[0])?.name || (campaignUrls.length===1?new URL(campaignUrls[0]).pathname.split('/').filter(Boolean).at(-1):c.campaign?.replace(/[^a-zA-Z0-9_-]/g,'-') || 'uncategorized');
    const videoFileName=names.videoFileName;
    const thumbnailFileName=names.thumbnailFileName;
    const key=channel+'/'+campaignName+'/'+videoFileName;
    const thumbnailKey=thumbnailFileName?channel+'/'+campaignName+'/'+thumbnailFileName:undefined;
    const uploadId=await createUploadLog({requestId:jobId,channel,campaignName,videoKey:key,thumbnailKey,instagramDescription,youtubeDescription});
    job={rewardAccountId:c.rewardAccountId,rewardPlatform:c.rewardAccountId?'contentrewards':undefined,id:jobId,title,instagramDescription,youtubeDescription,channel,created:new Date().toISOString(),targets:Object.fromEntries(targets.map(p=>[p,{}])),key,thumbnailKey,uploadId,campaignId:selected?.id,campaignName,videoFileName,thumbnailFileName,campaign:c.campaign,campaignUrls,webhook:c.webhook,webhookToken:c.webhookToken};
    try{await save(path,job);}catch(e){if(e.status!==409)throw e;job=verifyExisting((await read(path)).value);}
  }
  resolveJobCampaign(job,c);
  return {id:jobId,uploadId:job.uploadId,campaignId:job.campaignId,campaignName:job.campaignName,campaignUrl:campaignList(job)[0] || null,instagramDescription:job.instagramDescription || '',youtubeDescription:job.youtubeDescription || '',thumbnail:job.thumbnailKey?{objectKey:job.thumbnailKey,uploadUrl:await uploadURL(job.thumbnailKey,'image/jpeg'),headers:{'Content-Type':'image/jpeg','If-None-Match':'*'}}:undefined,objectKey:job.key,uploadUrl:await uploadURL(job.key),headers:{'Content-Type':'video/mp4','If-None-Match':'*'},platforms:targets};
}

export async function videoRoute({req,id,action,platform,method,body,scope,workerAccount,restricted}){
  const path='jobs/'+id;
  let {value:job,tag}=await read(path);
  if(workerAccount && job.rewardAccountId!==workerAccount)throw fail(403,'Upload belongs to another reward account.');
  if(scope && scope!==job.channel) throw fail(403,'Key belongs to another channel.');
  const campaignBinding=campaignList(job).length || job.campaignId?resolveJobCampaign(job,(await read('channels/'+job.channel)).value):{missing:false};
  if(action==='upload-log' && method==='GET'){
    if(!job.uploadId)throw fail(404,'This legacy video has no upload log.');
    return readUploadLog(job.uploadId);
  }
  if(action==='upload-complete' && method==='POST'){
    if(!job.uploadId)throw fail(409,'This legacy video has no upload log.');
    return verifyUploads(job);
  }
  if(method==='GET' && !action){
    // Adopt an explicitly assigned account for jobs created before reward accounts existed.
    if(campaignList(job).length && !job.rewardAccountId){
      const c=(await read('channels/'+job.channel)).value;
      if(c.rewardAccountId){
        await rewardAccount(c.rewardAccountId);
        if(job.targets.youtube)await bindYouTube(c.youtubeChannelId,c.rewardAccountId);
        job.rewardAccountId=c.rewardAccountId;job.rewardPlatform='contentrewards';
        tag=await save(path,job,tag);
      }
    }
    return publicJob(job);
  }
  if(action==='targets' && ['POST','DELETE'].includes(method)){
    if(!platforms.includes(platform))throw fail(404,'Unknown target platform.');
    if(method==='DELETE'){
      const target=job.targets[platform];
      if(!target)return publicJob(job);
      if(job.lease>Date.now())throw fail(409,'Another publishing step is running. Retry shortly.');
      if(target.done || target.url || target.session || target.container || target.mediaId || target.publishAttempted || target.videoId || target.uploadedBytes!==undefined || target.shorts || target.attempt || target.delivered || target.homeDelivery || Object.keys(target.submissions || {}).length)throw fail(409,'This target has publishing or delivery history and cannot be removed.');
      delete job.targets[platform];
      await save(path,job,tag);
      return publicJob(job);
    }
    if(job.targets[platform])return publicJob(job);
    if(job.lease>Date.now())throw fail(409,'Another publishing step is running. Retry shortly.');
    const channel=(await read('channels/'+job.channel)).value;
    if(!channel[platform] || (platform==='instagram' && !/^\d+$/.test(channel.instagramId || '')))throw fail(409,'Connect '+(platform==='instagram'?'Instagram':'YouTube')+' on this channel first.');
    if(platform==='youtube' && job.rewardAccountId && campaignList(job).length)await bindYouTube(channel.youtubeChannelId,job.rewardAccountId);
    const descriptionKey=platform==='instagram'?'instagramDescription':'youtubeDescription';
    const description=string(body[descriptionKey] ?? job[descriptionKey],platform==='instagram'?2200:5000,descriptionKey);
    if(!description)throw fail(400,descriptionKey+' is required.');
    if(!job.key)throw fail(409,'This video has no reusable MP4 upload.');
    const info=await objectInfo(job.key);
    if(!info || info.contentType!=='video/mp4' || !info.bytes || info.bytes>1024**3)throw fail(409,'The uploaded MP4 is unavailable or invalid.');
    job[descriptionKey]=description;
    job.bytes=info.bytes;
    job.targets[platform]={};
    await save(path,job,tag);
    return publicJob(job);
  }
  const d=job.targets[platform];
  if(method!=='POST' || !platforms.includes(platform) || !d || !['publish','permalink','submission','dispatch'].includes(action)) throw fail(404,'Unknown video action.');
  const checkpoint=async()=>{tag=await save(path,job,tag);};
  if(job.lease>Date.now()) throw fail(409,'Another publishing step is running. Retry shortly.');
  const dispatch=async(source='dispatch')=>{
    if(!d.done || !d.url || !campaignList(job).length)return;
    const result=await sendHomeWebhook(job,platform,{source});
    // Re-read because the receiver can confirm a submission while dispatch is in flight.
    const current=await read(path);job=current.value;tag=current.tag;
    job.targets[platform].homeDelivery=result;
    await checkpoint();
  };
  if(action==='dispatch'){
    if(!d.done || !campaignList(job).length)throw fail(409,'Publish this video before sending its campaign webhook.');
    await dispatch('dispatch');return publicJob(job);
  }
  if(action==='submission'){
    await rewardAccount(job.rewardAccountId);
    const c=(await read('channels/'+job.channel)).value;
    if(c.rewardAccountId!==job.rewardAccountId)throw fail(409,'Reward account assignment does not match this upload.');
    if(platform==='youtube')await bindYouTube(c.youtubeChannelId,job.rewardAccountId);
    if(body.step==='claim' && body.rewardAccountId!==job.rewardAccountId)throw fail(409,'Worker reward account does not match this upload.');
    const urls=campaignList(job);
    const url=body.campaignUrl===undefined && urls.length===1?urls[0]:campaignPage(body.campaignUrl);
    if(!url || !urls.includes(url)) throw fail(400,'Select a campaign associated with this upload.');
    if(!d.done || !d.url) throw fail(409,'A published link for this browser campaign is required.');
    d.submissions ??= {};
    const state=d.submissions[url] ??= job.campaignUrl===url?{attempt:d.attempt,delivered:d.delivered,deliveredAt:d.deliveredAt}:{};
    if(body.step==='fail'){
      if(workerAccount)await assertWorkerLease(workerAccount,req.headers['x-worker-instance']);
      if(typeof body.error!=='string' || !body.error.trim() || body.error.length>2000)throw fail(400,'Provide a submission error of at most 2000 characters.');
      if(!state.delivered){
        if(state.attempt && (body.rejected===true || body.attempt) && !same(body.attempt,state.attempt))throw fail(409,'Submission failure does not match the current attempt.');
        state.error=body.error.trim();
        if(body.rejected===true)delete state.attempt;
        await checkpoint();
      }
      return publicJob(job);
    }
    if(body.step==='claim'){
      if(workerAccount)await assertWorkerLease(workerAccount,req.headers['x-worker-instance']);
      if(state.delivered || state.attempt || state.error) throw fail(409,'Submission already completed, failed or claimed. Check Content Rewards before retrying.');
      state.attempt=randomUUID();
      await checkpoint();
      return {attempt:state.attempt};
    }
    if(body.step==='resolve'){
      restricted();
      if(!state.attempt || state.delivered || !['received','absent'].includes(body.outcome)) throw fail(409,'No uncertain submission to resolve.');
      state.delivered=body.outcome==='received';
    }else if(body.step==='confirm'){
      if(!same(body.attempt,state.attempt)) throw fail(409,'Submission claim does not match.');
      state.delivered=true;
    }else throw fail(400,'Unknown submission step.');
    if(state.delivered)state.deliveredAt ||= new Date().toISOString();
    delete state.attempt;
    delete state.error;
    await checkpoint();
    return publicJob(job);
  }
  if(action==='permalink'){
    restricted();
    if(platform!=='instagram' || !d.publishAttempted || d.mediaId || !/^https:\/\/www\.instagram\.com\/(?:reel|p)\/[\w-]+\/?$/.test(body.url || '')) throw fail(400,'Enter the permalink of the published Reel.');
    d.url=body.url;delete d.error;d.publishAttempted=false;
    await checkpoint();return publicJob(job);
  }
  if(d.done || d.publishedAt)throw fail(409,'This target is already published. Use dispatch to retry campaign delivery.');
  if(campaignBinding.missing)throw fail(409,'This job\'s campaign is no longer configured on its channel. Restore the campaign name or choose another video.');
  if(!job.bytes){
    if(job.uploadId){
      const log=await verifyUploads(job);
      if(log.status!=='uploaded')throw fail(409,'Upload all video and thumbnail files, then call upload-complete.');
      job.bytes=log.assets.video.bytes;
    }else{
      const info=await objectInfo(job.key);
      if(!info)throw fail(409,'Upload the MP4 to R2 first.');
      job.bytes=info.bytes;
    }
    if(!job.bytes || job.bytes>1024**3) throw fail(400,'Upload an MP4 between 1 byte and 1 GiB.');
  }
  if(!postCommitted(d) && campaignList(job).length)await requireCampaignsAvailable(campaignList(job));
  const channel=(await read('channels/'+job.channel)).value;
  job.lease=Date.now()+120000;
  await checkpoint();
  try {delete d.error;await advance(platform,channel,job,d,checkpoint);}
  catch(e){d.error=e.status?e.message:'Provider request interrupted. Retry this publishing step.';throw fail(e.status || 502,d.error);}
  finally {delete job.lease;await checkpoint();}
  if(d.done)await dispatch('publish');
  return publicJob(job);
}
