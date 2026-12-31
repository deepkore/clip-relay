import {fail} from './storage.js';
import {campaignPage} from './content-rewards.js';

export const CAMPAIGN_PLATFORMS=['contentrewards','vyro'];

export function vyroCampaignPage(input){
  let url;
  try{url=new URL(input);}catch{return null;}
  if(url.protocol!=='https:' || url.username || url.password)return null;
  const host=url.hostname.toLowerCase();
  if(host!=='vyro.com' && !host.endsWith('.vyro.com'))return null;
  url.hash='';
  const pathname=url.pathname.length>1?url.pathname.replace(/\/+$/,''):url.pathname;
  return url.origin+pathname+url.search;
}
export function inferCampaignPlatform(url){
  if(typeof url!=='string')return 'contentrewards';
  if(vyroCampaignPage(url))return 'vyro';
  return 'contentrewards';
}
export function campaignName(value){
  if(typeof value!=='string')throw fail(400,'Provide a campaign name.');
  const name=value.trim();
  if(!/^[a-zA-Z0-9][a-zA-Z0-9 _.-]{0,149}$/.test(name) || name.includes('..') || /[. ]$/.test(name))throw fail(400,'Use a campaign name without slashes or special path characters.');
  return name;
}
export function channelCampaigns(channel){
  const items=channel.campaigns ?? (channel.campaignUrls ?? (channel.campaignUrl?[channel.campaignUrl]:[])).map(url=>({name:new URL(url).pathname.split('/').filter(Boolean).at(-1),url}));
  return items.map(item=>({...item,platform:item.platform || inferCampaignPlatform(item.url)}));
}
export function resolveJobCampaign(job,channel){
  const urls=job.campaigns?.map(item=>item.url) ?? job.campaignUrls ?? (job.campaignUrl?[job.campaignUrl]:[]);
  if(!channel || job.campaignReferenceOnly || urls.length>1)return {missing:false};
  // Once a social post or submission exists, its campaign is historical data.
  const hasHistory=Object.values(job.targets || {}).some(target=>target.done || target.url || target.videoId || target.mediaId || target.publishAttempted || target.attempt || target.delivered || Object.keys(target.submissions || {}).length);
  if(hasHistory)return {missing:false};
  if(!job.campaignId && (urls.length!==1 || !job.campaignName))return {missing:false};
  const selected=channelCampaigns(channel).find(item=>job.campaignId?item.id===job.campaignId:item.name.toLowerCase()===job.campaignName.toLowerCase());
  if(!selected)return {missing:true};
  job.campaignId=selected.id || job.campaignId;
  job.campaignName=selected.name;
  job.campaignUrls=[selected.url];
  if(job.campaignUrl)job.campaignUrl=selected.url;
  return {missing:false};
}
export function normalizeCampaigns(values){
  if(!Array.isArray(values))throw fail(400,'campaigns must be an array of names and URLs.');
  const names=new Set(),urls=new Set();
  return values.map(value=>{
    const name=campaignName(value?.name);
    const crUrl=campaignPage(value?.url);
    const vyroUrl=crUrl?null:vyroCampaignPage(value?.url);
    const url=crUrl || vyroUrl;
    if(!url)throw fail(400,'Enter a valid Content Rewards or Vyro campaign URL.');
    const platform=crUrl?'contentrewards':'vyro';
    if(names.has(name.toLowerCase()) || urls.has(url))throw fail(400,'Campaign names and URLs must be unique within a channel.');
    names.add(name.toLowerCase());urls.add(url);
    return {...(value.id?{id:value.id}:{}),name,url,platform};
  });
}
