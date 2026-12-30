import {list,fail} from './storage.js';

export async function assertChannelAccountsAvailable(slug,{youtubeChannelId,instagramId}){
  if(!youtubeChannelId && !instagramId)return;
  const channels=await list('channels');
  const other=channels.filter(channel=>channel.slug!==slug);
  if(youtubeChannelId){
    const owner=other.find(channel=>channel.youtubeChannelId===youtubeChannelId);
    if(owner)throw fail(409,`This YouTube account is already connected to channel ${owner.slug}.`);
  }
  if(instagramId){
    const owner=other.find(channel=>channel.instagramId===instagramId);
    if(owner)throw fail(409,`This Instagram account is already connected to channel ${owner.slug}.`);
  }
}
