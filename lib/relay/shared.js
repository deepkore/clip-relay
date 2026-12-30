import {createHash,timingSafeEqual} from 'node:crypto';
import {fail} from '../storage.js';
import {campaignPage} from '../content-rewards.js';
import {channelCampaigns} from '../campaigns.js';

export const hash=value=>createHash('sha256').update(value).digest();
export const same=(a,b)=>typeof a==='string' && typeof b==='string' && timingSafeEqual(hash(a),hash(b));
export const slugPattern=/^[a-z0-9][a-z0-9-]{0,47}$/;
export const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const platforms=['youtube','instagram'];
export function string(input,max,label) {
  if(typeof input!=='string' || input.length>max) throw fail(400,'Invalid '+label+'.');
  return input.trim();
}
export function campaignList(record) {
  return record.campaigns?.map(c=>c.url) ?? record.campaignUrls ?? (record.campaignUrl ? [record.campaignUrl] : []);
}
export function normalizeUrls(values) {
  if(!Array.isArray(values)) throw fail(400,'campaignUrls must be an array.');
  const urls=values.map(value=>typeof value==='string' && campaignPage(value));
  if(urls.some(url=>!url)) throw fail(400,'Enter a Content Rewards campaign page URL for each campaign.');
  return [...new Set(urls)];
}
export const postCommitted=d=>Boolean(d.done || d.url || d.videoId || d.mediaId || d.publishAttempted);
export function targetView(job,d) {
  const submissions=campaignList(job).map(campaignUrl=>{
    const state=d.submissions?.[campaignUrl] ?? (job.campaignUrl===campaignUrl ? d : {});
    const status=state.delivered?'Delivered':state.attempt?'Check submission':state.error?'Submission failed':d.done?'Awaiting submission':'Awaiting publication';
    return {campaignUrl,status,...(state.error?{error:state.error}:{}),...(state.deliveredAt?{deliveredAt:state.deliveredAt}:{})};
  });
  const started=Boolean(d.session || d.container || d.mediaId || d.publishAttempted || d.shorts || d.uploadedBytes!==undefined);
  let status=d.error?'Needs attention':d.done?(d.delivered?'Delivered':job.campaign?'Awaiting submission':'Published'):d.url?'Submitting':started?'Publishing':'Awaiting publish';
  if(!d.done && !d.error && d.videoId){
    status=(d.uploadConfirmed || ['uploaded','processed'].includes(d.uploadStatus))?'Uploaded':'Processing on YouTube';
  }
  if(d.done && submissions.length){
    status=submissions.every(s=>s.status==='Delivered')?'Delivered':submissions.some(s=>s.status==='Check submission')?'Check submission':submissions.some(s=>s.status==='Submission failed')?'Submission failed':'Awaiting submission';
  }
  const uploadConfirmed=Boolean(d.uploadConfirmed || ['uploaded','processed'].includes(d.uploadStatus) || d.done || d.url || d.processingStatus==='succeeded');
  const uploadStatus=d.uploadStatus || (uploadConfirmed ? 'processed' : undefined);
  const deliveredAt=d.deliveredAt || (submissions.length && submissions.every(s=>s.status==='Delivered' && s.deliveredAt)?submissions.map(s=>s.deliveredAt).sort().at(-1):undefined);
  return {status,submissions,url:d.url,error:d.error,uploadedBytes:d.uploadedBytes,totalBytes:job.bytes,shorts:d.shorts,processingStatus:d.processingStatus,uploadStatus,uploadConfirmed,homeDelivery:d.homeDelivery,needsPermalink:!!d.publishAttempted&&!d.mediaId,publishedAt:d.publishedAt,deliveredAt};
}
export const publicChannel=c=>({id:c.id,name:c.name,slug:c.slug,rewardAccountId:c.rewardAccountId,rewardAccountIds:c.rewardAccountIds || (c.rewardAccountId?{contentrewards:c.rewardAccountId}:{}),campaign:c.campaign,campaigns:channelCampaigns(c),campaignUrls:campaignList(c),campaignUrl:campaignList(c).length===1?campaignList(c)[0]:undefined,webhook:c.webhook,instagramId:c.instagramId,youtube:!!c.youtube,youtubeTitle:c.youtubeTitle,youtubeChannelId:c.youtubeChannelId,instagram:!!c.instagram,instagramTitle:c.instagramTitle,agentKey:!!c.agentKey,webhookToken:!!c.webhookToken});
export function publicJob(j){
  const campaignUrls=campaignList(j);
  return {id:j.id,title:j.title,instagramDescription:j.instagramDescription || '',youtubeDescription:j.youtubeDescription || '',channel:j.channel,rewardAccountId:j.rewardAccountId,rewardPlatform:j.rewardPlatform,key:j.key,uploadId:j.uploadId,thumbnailKey:j.thumbnailKey,campaignId:j.campaignId,campaignName:j.campaignName,created:j.created,campaign:j.campaign,campaignUrls,campaignUrl:campaignUrls.length===1?campaignUrls[0]:undefined,targets:Object.fromEntries(Object.entries(j.targets).map(([p,d])=>[p,targetView(j,d)]))};
}
