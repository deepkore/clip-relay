import {createHash} from 'node:crypto';
import {read,save} from './storage.js';
import {youtubeClient} from './google-client.js';

const day=86400000;
const maxBytes=256*1024;
const pending=new Map();

async function imageData(address){
 const url=new URL(address);
 const hosts=['googleusercontent.com','ggpht.com','fbcdn.net','cdninstagram.com'];
 if(url.protocol!=='https:' || url.username || url.password || url.port || !hosts.some(h=>url.hostname===h || url.hostname.endsWith('.'+h)))throw Error('Unsupported logo host');
 const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(5000)});
 const type=response.headers.get('content-type')?.split(';')[0];
 if(!response.ok || !['image/png','image/jpeg','image/webp'].includes(type) || Number(response.headers.get('content-length'))>maxBytes){await response.body?.cancel();throw Error('Unsupported logo image');}
 const chunks=[];let size=0;
 for await(const chunk of response.body){size+=chunk.length;if(size>maxBytes)throw Error('Logo too large');chunks.push(chunk);}
 const bytes=Buffer.concat(chunks);
 const valid=type==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):type==='image/jpeg'?bytes[0]===255 && bytes[1]===216 && bytes[2]===255:bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP';
 if(!valid)throw Error('Invalid logo image');
 return 'data:'+type+';base64,'+bytes.toString('base64');
}

async function retrieve(channel){
 if(channel.youtube){
  try{
   const {auth}=youtubeClient(channel);
   const url=new URL('https://www.googleapis.com/youtube/v3/channels');
   url.search=new URLSearchParams({part:'snippet',...(channel.youtubeChannelId?{id:channel.youtubeChannelId}:{mine:'true'})}).toString();
   const {data}=await auth.request({url:url.toString(),timeout:5000,retry:false});
   const thumbnails=data.items?.[0]?.snippet?.thumbnails;
   const address=thumbnails?.default?.url || thumbnails?.medium?.url;
   if(address)return await imageData(address);
  }catch{/* Try Instagram if YouTube is temporarily unavailable. */}
 }
 if(channel.instagram && /^\d+$/.test(channel.instagramId || '')){
  const version=process.env.META_GRAPH_VERSION || 'v23.0';
  const url=new URL('https://graph.facebook.com/'+version+'/'+channel.instagramId);
  url.searchParams.set('fields','profile_picture_url');
  const response=await fetch(url,{headers:{Authorization:'Bearer '+channel.instagram},signal:AbortSignal.timeout(5000)});
  if(response.ok){const data=await response.json();if(data.profile_picture_url)return imageData(data.profile_picture_url);}
 }
 throw Error('No profile image available');
}

async function cachedLogo(channel,identity){
 const path='channelLogos/'+channel.slug;
 let old;
 try{old=await read(path);}catch(e){if(e.status!==404)throw e;}
 const cached=old?.value.identity===identity?old.value:null;
 if(cached?.retryAt>Date.now())return cached.logo;
 let logo=cached?.logo || '',success=false;
 try{logo=await retrieve(channel);success=true;}catch{/* Preserve the last known logo and retry later. */}
 try{await save(path,{identity,logo,retryAt:Date.now()+(success?7*day:3600000)},old?.tag);}catch(e){if(e.status!==409)throw e;}
 return logo;
}

export async function channelLogo(channel){
 if(!channel.youtube && !channel.instagram)return '';
 // Changing the connected account or reconnecting invalidates its cached image.
 const identity=createHash('sha256').update(JSON.stringify([channel.youtubeChannelId,channel.youtube,channel.instagramId,channel.instagram])).digest('hex');
 const key=channel.slug+':'+identity;
 if(!pending.has(key))pending.set(key,cachedLogo(channel,identity).finally(()=>pending.delete(key)));
 return pending.get(key);
}
