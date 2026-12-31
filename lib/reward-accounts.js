import {isGmailAccountId,GMAIL_ACCOUNT_ID_ERROR} from './account-id.js';
import {read,list,fail} from './storage.js';

export async function rewardAccount(id){
  const account=await accountById(id);
  if(!(account.platforms || [account.platform]).includes('contentrewards'))throw fail(400,'Unsupported reward platform.');
  return account;
}
export async function accountById(id){
  if(!isGmailAccountId(id))throw fail(400,GMAIL_ACCOUNT_ID_ERROR);
  const account=(await read('rewardAccounts/'+id)).value;
  return account;
}
// Database channel writes also enforce ownership under a transaction lock.
export async function bindYouTube(channelId,accountId){
  await rewardAccount(accountId);
  if(!channelId)throw fail(409,'Connect YouTube with OAuth before submitting to rewards.');
  const channels=await list('channels');
  if(channels.some(channel=>channel.youtubeChannelId===channelId && channel.rewardAccountId && channel.rewardAccountId!==accountId))throw fail(409,'This YouTube channel is already assigned to another reward account.');
}
