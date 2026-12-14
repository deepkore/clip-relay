import {test,mock} from 'node:test';
import assert from 'node:assert/strict';

const records=new Map();
let requests=0,thumbnail='https://yt3.ggpht.com/avatar',providerFails=false;
mock.module('../lib/storage.js',{namedExports:{
 read:async key=>{if(!records.has(key))throw Object.assign(Error('missing'),{status:404});return structuredClone(records.get(key));},
 save:async(key,value)=>records.set(key,{value,tag:'saved'})
}});
mock.module('../lib/google-client.js',{namedExports:{youtubeClient:()=>({auth:{request:async()=>{
 requests++;if(providerFails)throw Error('offline');return {data:{items:[{snippet:{thumbnails:{default:{url:thumbnail}}}}]}};
}}})}});
const {channelLogo}=await import('../lib/channel-logo.js');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6sS8AAAAASUVORK5CYII=','base64');

test('profile images are cached, refreshed, isolated and resilient',async t=>{
 let downloads=0;
 t.mock.method(globalThis,'fetch',async url=>{
  if(String(url).includes('graph.facebook.com'))return Response.json({profile_picture_url:'https://scontent.cdninstagram.com/avatar'});
  downloads++;return new Response(png,{headers:{'content-type':'image/png'}});
 });
 const channel={slug:'logo-test',youtube:'refresh',youtubeChannelId:'UC123'};
 const [logo,duplicate]=await Promise.all([channelLogo(channel),channelLogo(channel)]);
 assert.match(logo,/^data:image\/png;base64,/);
 assert.equal(duplicate,logo);assert.equal(requests,1);assert.equal(downloads,1);
 assert.equal(await channelLogo(channel),logo);assert.equal(requests,1);
 records.get('channelLogos/logo-test').value.retryAt=0;
 providerFails=true;
 assert.equal(await channelLogo(channel),logo,'stale image survives a failed refresh');
 assert.equal(requests,2);
 await channelLogo(channel);assert.equal(requests,2,'failed refresh backs off');
 assert.equal(await channelLogo({...channel,youtube:'new-token'}),'','new account credentials do not reuse old image');
 const fallback=await channelLogo({...channel,slug:'instagram-fallback',instagram:'token',instagramId:'123'});
 assert.equal(fallback,logo);assert.equal(downloads,2);
 providerFails=false;thumbnail='https://127.0.0.1/private';
 assert.equal(await channelLogo({...channel,slug:'unsafe-host'}),'');
 assert.equal(downloads,2,'untrusted image hosts are never fetched');
 assert.equal(await channelLogo({slug:'disconnected'}),'');
});
