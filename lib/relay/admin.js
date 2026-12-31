import {randomBytes} from 'node:crypto';
import {isGmailAccountId,GMAIL_ACCOUNT_ID_ERROR} from '../account-id.js';
import {read,save,list,remove,deleteObjects,fail} from '../storage.js';
import {publicWorkerAccount} from '../home-worker.js';
import {rewardAccount,accountById,bindYouTube} from '../reward-accounts.js';
import {channelLogo} from '../channel-logo.js';
import {startYouTube} from '../youtube-oauth.js';
import {startInstagram} from '../instagram-oauth.js';
import {assertChannelAccountsAvailable} from '../channel-accounts.js';
import {channelCampaigns,normalizeCampaigns} from '../campaigns.js';
import {validateEndpoint} from '../publish.js';
import {hash,slugPattern,string,normalizeUrls,campaignList,publicChannel} from './shared.js';

export async function rewardAccountRoute({id,action,body}){
  const accountId=id?decodeURIComponent(id):typeof body.id==='string'?body.id.trim().toLowerCase():body.id;
  if(!isGmailAccountId(accountId))throw fail(400,GMAIL_ACCOUNT_ID_ERROR);
  const old=id?await read('rewardAccounts/'+accountId):null;
  if(action)throw fail(404,'Unknown reward account action.');
  if(body.platform && !['contentrewards','vyro'].includes(body.platform))throw fail(400,'Unsupported reward platform.');
  const name=string(body.name,100,'reward account name');
  if(!name)throw fail(400,'Reward account name is required.');
  const platform=body.platform || old?.value.platform || 'contentrewards';
  if(old && platform!==old.value.platform)throw fail(409,'A reward account cannot switch platforms.');
  const platforms=body.platforms ?? old?.value.platforms ?? [platform];
  if(!Array.isArray(platforms) || !platforms.length || platforms.some(p=>!['contentrewards','vyro'].includes(p)))throw fail(400,'Select valid clipping platforms.');
  if(!platforms.includes(platform))throw fail(409,'Keep the existing clipping platform when adding logins.');
  if((old?.value.platforms || []).some(p=>!platforms.includes(p)))throw fail(409,'Existing clipping platforms cannot be removed.');
  const account={...old?.value,id:accountId,name,platform,platforms:[...new Set(platforms)]};
  await save('rewardAccounts/'+accountId,account,old?.tag);
  return publicWorkerAccount(account);
}

async function cleanupObjects(keys){
  if(!keys?.length)return {deletedObjects:0,objectErrors:[]};
  const {deleted,errors}=await deleteObjects(keys);
  if(errors.length)console.error('ClipRelay R2 cleanup errors on delete',{count:errors.length,keys:errors.map(e=>e.key)});
  return {deletedObjects:deleted.length,objectErrors:errors};
}

export async function deleteRewardAccountRoute({id}){
  const accountId=decodeURIComponent(id || '');
  if(!isGmailAccountId(accountId))throw fail(400,GMAIL_ACCOUNT_ID_ERROR);
  await read('rewardAccounts/'+accountId);
  const removed=await remove('rewardAccounts/'+accountId);
  await remove('workers/'+accountId).catch(e=>{if(e.status!==404)throw e;});
  const cleanup=await cleanupObjects(removed?.objectKeys);
  return {deleted:true,id:accountId,deletedJobs:removed?.deletedJobs ?? 0,deletedUploads:removed?.deletedUploads ?? 0,...(cleanup.objectErrors.length?{objectErrors:cleanup.objectErrors}:{})};
}

export async function channelRoute({id,action,body,res}){
  const slug=id || body.slug;
  if(!slugPattern.test(slug || '')) throw fail(400,'Use lowercase letters, numbers and hyphens for the folder.');
  const path='channels/'+slug;
  const old=id?await read(path):null;
  const c=old?structuredClone(old.value):{slug};
  if(action==='logo')return {logo:await channelLogo(c)};
  if(action==='youtube-connect') return startYouTube(slug,res);
  if(action==='instagram-connect') return startInstagram(slug,res);
  if(action==='key' || action==='revoke'){
    const key='cr_'+slug+'.'+randomBytes(32).toString('hex');
    c.agentKey=action==='key'?hash(key).toString('hex'):null;
    await save(path,c,old.tag);
    return action==='key'?{key}:{revoked:true};
  }
  if(action) throw fail(404,'Unknown channel action.');
  for(const field of ['name','campaign','webhook','instagramId','instagram','youtube','webhookToken','instagramTitle']) {
    if(body[field]!==undefined) c[field]=string(body[field],['name','campaign','instagramTitle'].includes(field)?100:4096,field);
  }
  const accounts={...c.rewardAccountIds};
  if(c.rewardAccountId)accounts.contentrewards=c.rewardAccountId;
  if(body.rewardAccountIds!==undefined){
    if(!body.rewardAccountIds || typeof body.rewardAccountIds!=='object' || Array.isArray(body.rewardAccountIds))throw fail(400,'Reward accounts must be provided by platform.');
    for(const [platform,accountId] of Object.entries(body.rewardAccountIds)){
      if(!['contentrewards','vyro'].includes(platform) || typeof accountId!=='string')throw fail(400,'Unsupported reward platform.');
      if(accounts[platform] && accounts[platform]!==accountId)throw fail(409,`A channel cannot switch ${platform} reward accounts.`);
      if(accountId){
        const account=await accountById(accountId);
        if(!(account.platforms || [account.platform]).includes(platform))throw fail(400,'Reward account platform does not match the selected platform.');
        accounts[platform]=accountId;
      }
    }
  }
  if(body.rewardAccountId!==undefined){
    if(typeof body.rewardAccountId!=='string')throw fail(400,'Select a reward account.');
    if(accounts.contentrewards && accounts.contentrewards!==body.rewardAccountId)throw fail(409,'A channel cannot switch reward accounts.');
    if(body.rewardAccountId){
      await rewardAccount(body.rewardAccountId);
      accounts.contentrewards=body.rewardAccountId;
    }
  }
  if(accounts.contentrewards)c.rewardAccountId=accounts.contentrewards;
  if(Object.keys(accounts).length)c.rewardAccountIds=accounts;
  if(c.rewardAccountId && c.youtubeChannelId)await bindYouTube(c.youtubeChannelId,c.rewardAccountId);
  if(!c.name) throw fail(400,'Channel name is required.');
  if(c.instagram && !/^\d+$/.test(c.instagramId || '')) throw fail(400,'Enter the numeric Instagram professional account ID.');
  if(body.campaigns!==undefined){
    if(body.campaignUrls!==undefined || body.campaignUrl!==undefined)throw fail(400,'Send campaigns with names and URLs only.');
    c.campaigns=normalizeCampaigns(body.campaigns);
    delete c.campaignUrls;delete c.campaignUrl;
  }else if(body.campaignUrls!==undefined || body.campaignUrl!==undefined){
    const values=body.campaignUrls!==undefined?body.campaignUrls:(body.campaignUrl===''?[]:[body.campaignUrl]);
    const previous=channelCampaigns(c);
    c.campaigns=normalizeCampaigns(normalizeUrls(values).map(url=>previous.find(item=>item.url===url) || {name:new URL(url).pathname.split('/').filter(Boolean).at(-1),url}));
    delete c.campaignUrls;delete c.campaignUrl;
  }
  if(campaignList(c).length && c.webhook) throw fail(400,'Choose either browser delivery or a webhook.');
  if(c.webhook){validateEndpoint(c.webhook);if(!c.campaign) throw fail(400,'Enter the campaign ID.');}
  await assertChannelAccountsAvailable(slug,c);
  await save(path,c,old?.tag);
  return publicChannel((await read(path)).value);
}

export async function deleteChannelRoute({id}){
  if(!slugPattern.test(id || ''))throw fail(400,'Use lowercase letters, numbers and hyphens for the folder.');
  await read('channels/'+id);
  const removed=await remove('channels/'+id);
  const cleanup=await cleanupObjects(removed?.objectKeys);
  return {deleted:true,slug:id,deletedJobs:removed?.deletedJobs ?? 0,deletedUploads:removed?.deletedUploads ?? 0,...(cleanup.objectErrors.length?{objectErrors:cleanup.objectErrors}:{})};
}
