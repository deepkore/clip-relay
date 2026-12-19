import {randomBytes} from 'node:crypto';
import {read,save,fail} from '../storage.js';
import {publicWorkerAccount} from '../home-worker.js';
import {rewardAccount,bindYouTube} from '../reward-accounts.js';
import {channelLogo} from '../channel-logo.js';
import {startYouTube} from '../youtube-oauth.js';
import {startInstagram} from '../instagram-oauth.js';
import {channelCampaigns,normalizeCampaigns} from '../campaigns.js';
import {validateEndpoint} from '../publish.js';
import {hash,slugPattern,string,normalizeUrls,campaignList,publicChannel} from './shared.js';

export async function rewardAccountRoute({id,action,body}){
  const accountId=id || body.id;
  if(!slugPattern.test(accountId || ''))throw fail(400,'Use lowercase letters, numbers and hyphens for the account ID.');
  const old=id?await read('rewardAccounts/'+id):null;
  if(action)throw fail(404,'Unknown reward account action.');
  if(body.platform && body.platform!=='contentrewards')throw fail(400,'Only Content Rewards is currently supported.');
  const name=string(body.name,100,'reward account name');
  if(!name)throw fail(400,'Reward account name is required.');
  const account={...old?.value,id:accountId,name,platform:'contentrewards'};
  await save('rewardAccounts/'+accountId,account,old?.tag);
  return publicWorkerAccount(account);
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
  if(body.rewardAccountId!==undefined){
    if(c.rewardAccountId && c.rewardAccountId!==body.rewardAccountId)throw fail(409,'A channel cannot switch reward accounts.');
    if(body.rewardAccountId){
      await rewardAccount(body.rewardAccountId);
      c.rewardAccountId=body.rewardAccountId;
    }
  }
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
  await save(path,c,old?.tag);
  return publicChannel((await read(path)).value);
}
