import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { seal, unseal } from './encryption.js';

let pool;
export function databasePool(){
  if(!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
  pool ||= new pg.Pool({connectionString:process.env.DATABASE_URL,max:3,idleTimeoutMillis:10000,connectionTimeoutMillis:10000,allowExitOnIdle:true});
  return pool;
}
const sensitiveFields=new Set(['youtube','instagram','webhookToken','verifier','session']);
function transform(value,decrypt=false){
  if(Array.isArray(value)) return value.map(item=>transform(item,decrypt));
  if(!value || typeof value!=='object') return value;
  const result={};
  for(const [key,item] of Object.entries(value)){
    if(decrypt && sensitiveFields.has(key) && item?.encrypted){
      result[key]=unseal(item.encrypted);
    }else if(!decrypt && sensitiveFields.has(key) && typeof item==='string'){
      result[key]={encrypted:seal(item)};
    }else{
      result[key]=transform(item,decrypt);
    }
  }
  return result;
}
const error=(status,message)=>Object.assign(new Error(message),{status});
export const schema=`
CREATE TABLE IF NOT EXISTS cliprelay_records (
  name text PRIMARY KEY,
  kind text NOT NULL,
  data jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cliprelay_records_kind ON cliprelay_records(kind);
CREATE TABLE IF NOT EXISTS cliprelay_reward_accounts (
  id text PRIMARY KEY,
  platform text NOT NULL,
  data jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cliprelay_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  reward_account_id text REFERENCES cliprelay_reward_accounts(id) ON DELETE RESTRICT,
  youtube_channel_id text,
  instagram_account_id text,
  data jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cliprelay_channels_youtube ON cliprelay_channels(youtube_channel_id);
CREATE TABLE IF NOT EXISTS cliprelay_campaigns (
  id uuid PRIMARY KEY,
  channel_id uuid NOT NULL REFERENCES cliprelay_channels(id) ON DELETE RESTRICT,
  name text NOT NULL,
  url text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS cliprelay_campaigns_active_name ON cliprelay_campaigns(channel_id,lower(name)) WHERE active;
CREATE UNIQUE INDEX IF NOT EXISTS cliprelay_campaigns_active_url ON cliprelay_campaigns(channel_id,url) WHERE active;
CREATE TABLE IF NOT EXISTS cliprelay_jobs (
  id uuid PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES cliprelay_campaigns(id) ON DELETE RESTRICT,
  data jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cliprelay_jobs_campaign ON cliprelay_jobs(campaign_id);
CREATE TABLE IF NOT EXISTS cliprelay_uploads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  channel text NOT NULL,
  campaign_name text NOT NULL,
  hook_text text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  instagram_description text NOT NULL DEFAULT '',
  youtube_description text NOT NULL DEFAULT '',
  video_key text NOT NULL UNIQUE,
  thumbnail_key text UNIQUE,
  status text NOT NULL DEFAULT 'pending',
  assets jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cliprelay_uploads ADD COLUMN IF NOT EXISTS hook_text text NOT NULL DEFAULT '';
ALTER TABLE cliprelay_uploads ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE cliprelay_uploads ADD COLUMN IF NOT EXISTS instagram_description text NOT NULL DEFAULT '';
ALTER TABLE cliprelay_uploads ADD COLUMN IF NOT EXISTS youtube_description text NOT NULL DEFAULT '';
`;
const campaignFields=['campaigns','campaignUrls','campaignUrl'];
function channelData(value){
  const {id,slug,rewardAccountId,youtubeChannelId,instagramId,...data}=value;
  for(const field of campaignFields)delete data[field];
  return data;
}
function jobData(value){
  const {campaignId,campaignReferenceOnly,channel,channelId,rewardAccountId,rewardPlatform,...data}=value;
  const hasHistory=Object.values(value.targets || {}).some(target=>target.done || target.url || target.videoId || target.mediaId || target.publishAttempted || target.attempt || target.delivered || Object.keys(target.submissions || {}).length);
  if(campaignId && !hasHistory && (value.campaignUrls || []).length<=1)for(const field of campaignFields)delete data[field];
  return data;
}
async function hydrateChannel(row,client){
  const channel={...transform(row.data,true),id:row.id,slug:row.slug};
  if(row.reward_account_id)channel.rewardAccountId=row.reward_account_id;
  if(row.youtube_channel_id)channel.youtubeChannelId=row.youtube_channel_id;
  if(row.instagram_account_id)channel.instagramId=row.instagram_account_id;
  channel.campaigns=(await client.query('SELECT id,name,url FROM cliprelay_campaigns WHERE channel_id=$1 AND active AND url IS NOT NULL ORDER BY created_at,id',[row.id])).rows;
  return channel;
}
async function syncCampaigns(client,channelId,items){
  if(items===undefined)return;
  const old=(await client.query('SELECT id,name,url FROM cliprelay_campaigns WHERE channel_id=$1 AND active',[channelId])).rows;
  await client.query('UPDATE cliprelay_campaigns SET active=false,updated_at=now() WHERE channel_id=$1 AND active',[channelId]);
  const seen=new Set();
  for(const item of items){
    const id=item.id || old.find(row=>row.name.toLowerCase()===item.name.toLowerCase() || row.url===item.url)?.id || randomUUID();
    if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))throw error(400,'Invalid campaign ID.');
    const owner=await client.query('SELECT channel_id FROM cliprelay_campaigns WHERE id=$1',[id]);
    if(owner.rows.length && owner.rows[0].channel_id!==channelId)throw error(409,'Campaign belongs to another channel.');
    if(seen.has(id))throw error(400,'Duplicate campaign ID.');
    seen.add(id);
    await client.query(`INSERT INTO cliprelay_campaigns(id,channel_id,name,url,active) VALUES($1,$2,$3,$4,true)
      ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,active=true,updated_at=now()`,[id,channelId,item.name,item.url]);
  }
}
async function campaignForJob(client,value){
  if(value.campaignId){
    const result=await client.query('SELECT c.slug FROM cliprelay_campaigns p JOIN cliprelay_channels c ON c.id=p.channel_id WHERE p.id=$1',[value.campaignId]);
    if(!result.rows.length || (value.channel && result.rows[0].slug!==value.channel))throw error(409,'Campaign does not belong to this channel.');
    return value.campaignId;
  }
  const channel=(await client.query('SELECT id FROM cliprelay_channels WHERE slug=$1',[value.channel])).rows[0];
  if(!channel)throw error(409,'Channel does not exist.');
  const urls=value.campaigns?.map(item=>item.url) ?? value.campaignUrls ?? (value.campaignUrl?[value.campaignUrl]:[]);
  const name=value.campaignName || value.campaign || 'uncategorized';
  const found=(await client.query('SELECT id FROM cliprelay_campaigns WHERE channel_id=$1 AND active AND lower(name)=lower($2)',[channel.id,name])).rows[0];
  if(found && urls.length<=1)return found.id;
  // Preserve legacy jobs without a configured campaign, including webhook jobs.
  const id=randomUUID();
  await client.query('INSERT INTO cliprelay_campaigns(id,channel_id,name,url,active) VALUES($1,$2,$3,$4,false)',[id,channel.id,name,urls.length===1?urls[0]:null]);
  return id;
}
const entityStores={channels:{table:'cliprelay_channels',key:'slug'},jobs:{table:'cliprelay_jobs',key:'id'},rewardAccounts:{table:'cliprelay_reward_accounts',key:'id'}};
function entityRecord(name){
  const match=/^(channels|jobs|rewardAccounts)\/([^/]+)$/.exec(name);
  return match?{...entityStores[match[1]],id:match[2]}:null;
}
export async function migrateEntityRecords(client){
  for(const kind of ['rewardAccounts','channels','jobs']){
    const {rows}=await client.query('SELECT name,data FROM cliprelay_records WHERE kind=$1 ORDER BY name',[kind]);
    for(const row of rows){
      const value=transform(row.data,true);
      if(kind==='channels')value.campaigns ??= (value.campaignUrls ?? (value.campaignUrl?[value.campaignUrl]:[])).map(url=>({name:new URL(url).pathname.split('/').filter(Boolean).at(-1),url}));
      await saveRecord(row.name,value,undefined,client);
    }
  }
  const bindings=(await client.query("SELECT data FROM cliprelay_records WHERE kind='rewardBindings'")).rows;
  for(const {data} of bindings){
    const owners=(await client.query('SELECT reward_account_id FROM cliprelay_channels WHERE youtube_channel_id=$1',[data.channelId])).rows;
    if(!owners.length || owners.some(owner=>owner.reward_account_id!==data.rewardAccountId))throw error(409,'A legacy reward binding has no matching channel ownership. Resolve it before migrating.');
  }
  await client.query("DELETE FROM cliprelay_records WHERE kind IN ('rewardAccounts','rewardBindings','channels','jobs')");
}
export async function createUploadLog(input,client=databasePool()){
  const {rows}=await client.query(`INSERT INTO cliprelay_uploads(request_id,channel,campaign_name,video_key,thumbnail_key,hook_text,description,instagram_description,youtube_description)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT DO NOTHING RETURNING *`,[input.requestId,input.channel,input.campaignName,input.videoKey,input.thumbnailKey || null,input.hookText || '',input.description || '',input.instagramDescription || '',input.youtubeDescription || '']);
  const row=rows[0] || (await client.query('SELECT * FROM cliprelay_uploads WHERE request_id=$1',[input.requestId])).rows[0];
  if(!row || row.channel!==input.channel || row.campaign_name!==input.campaignName || row.video_key!==input.videoKey || row.thumbnail_key!==(input.thumbnailKey || null) || row.hook_text!==(input.hookText || '') || row.description!==(input.description || '') || row.instagram_description!==(input.instagramDescription || '') || row.youtube_description!==(input.youtubeDescription || ''))throw error(409,'Upload request or filenames already belong to another video. Use unique filenames.');
  return row.id;
}
export async function updateUploadLog(id,status,assets,client=databasePool()){
  await client.query('UPDATE cliprelay_uploads SET status=$2, assets=$3::jsonb, updated_at=now() WHERE id=$1',[id,status,JSON.stringify(assets)]);
}
export async function readUploadLog(id,client=databasePool()){
  const {rows}=await client.query('SELECT * FROM cliprelay_uploads WHERE id=$1',[id]);
  if(!rows.length)throw error(404,'Upload log not found.');
  const r=rows[0];
  return {id:r.id,jobId:r.request_id,channel:r.channel,campaignName:r.campaign_name,instagramDescription:r.instagram_description,youtubeDescription:r.youtube_description,videoKey:r.video_key,thumbnailKey:r.thumbnail_key,status:r.status,assets:r.assets,created:r.created_at,updated:r.updated_at};
}
const jobQuery=`SELECT j.*,p.url AS reference_url,c.slug,c.reward_account_id,a.platform FROM cliprelay_jobs j
 JOIN cliprelay_campaigns p ON p.id=j.campaign_id JOIN cliprelay_channels c ON c.id=p.channel_id
 LEFT JOIN cliprelay_reward_accounts a ON a.id=c.reward_account_id`;
function hydrateJob(row){
  const value={...transform(row.data,true),campaignId:row.campaign_id,channel:row.slug};
  if(!row.reference_url)value.campaignReferenceOnly=true;
  if(row.reward_account_id)value.rewardAccountId=row.reward_account_id;
  if(row.platform)value.rewardPlatform=row.platform;
  return value;
}
export async function readRecord(name,client=databasePool()){
  const entity=entityRecord(name);
  const result=entity?.table==='cliprelay_jobs'?await client.query(jobQuery+' WHERE j.id=$1',[entity.id]):entity?await client.query(`SELECT * FROM ${entity.table} WHERE ${entity.key}=$1`,[entity.id]):await client.query('SELECT data,version FROM cliprelay_records WHERE name=$1',[name]);
  if(!result.rows.length)throw error(404,'Record not found.');
  const row=result.rows[0];
  const value=entity?.table==='cliprelay_channels'?await hydrateChannel(row,client):entity?.table==='cliprelay_jobs'?hydrateJob(row):transform(row.data,true);
  if(entity?.table==='cliprelay_reward_accounts')value.platform=row.platform;
  return {value,tag:row.version};
}
export async function saveRecord(name,value,tag,client){
  const entity=entityRecord(name);
  if(name.startsWith('rewardBindings/'))throw error(400,'Reward ownership is stored on channels.');
  if(entity && !client){
    const connection=await databasePool().connect();
    try{await connection.query('BEGIN');const version=await saveRecord(name,value,tag,connection);await connection.query('COMMIT');return version;}
    catch(cause){await connection.query('ROLLBACK');throw cause;}
    finally{connection.release();}
  }
  client ||= databasePool();
  const version=randomUUID();
  let result;
  try{
    if(entity?.table==='cliprelay_channels'){
      if(value.youtubeChannelId){
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',[value.youtubeChannelId]);
        const owners=await client.query('SELECT 1 FROM cliprelay_channels WHERE youtube_channel_id=$1 AND reward_account_id IS NOT NULL AND reward_account_id IS DISTINCT FROM $2 AND slug<>$3',[value.youtubeChannelId,value.rewardAccountId || null,entity.id]);
        if(owners.rows.length)throw error(409,'This YouTube channel is already assigned to another reward account.');
      }
      const args=[entity.id,value.rewardAccountId || null,value.youtubeChannelId || null,value.instagramId || null,JSON.stringify(transform(channelData(value))),version];
      result=tag?await client.query('UPDATE cliprelay_channels SET reward_account_id=$2,youtube_channel_id=$3,instagram_account_id=$4,data=$5::jsonb,version=$6,updated_at=now() WHERE slug=$1 AND version=$7 RETURNING version,id',[...args,tag]):await client.query('INSERT INTO cliprelay_channels(slug,reward_account_id,youtube_channel_id,instagram_account_id,data,version) VALUES($1,$2,$3,$4,$5::jsonb,$6) ON CONFLICT(slug) DO NOTHING RETURNING version,id',args);
      if(result.rows.length)await syncCampaigns(client,result.rows[0].id,value.campaigns);
    }else if(entity?.table==='cliprelay_jobs'){
      const campaignId=await campaignForJob(client,value);
      const data=JSON.stringify(transform(jobData(value)));
      result=tag?await client.query('UPDATE cliprelay_jobs SET campaign_id=$2,data=$3::jsonb,version=$4,updated_at=now() WHERE id=$1 AND version=$5 RETURNING version',[entity.id,campaignId,data,version,tag]):await client.query('INSERT INTO cliprelay_jobs(id,campaign_id,data,version) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(id) DO NOTHING RETURNING version',[entity.id,campaignId,data,version]);
    }else if(entity?.table==='cliprelay_reward_accounts'){
      const {platform,...data}=value;
      result=tag?await client.query('UPDATE cliprelay_reward_accounts SET platform=$2,data=$3::jsonb,version=$4,updated_at=now() WHERE id=$1 AND version=$5 RETURNING version',[entity.id,platform,JSON.stringify(transform(data)),version,tag]):await client.query('INSERT INTO cliprelay_reward_accounts(id,platform,data,version) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(id) DO NOTHING RETURNING version',[entity.id,platform,JSON.stringify(transform(data)),version]);
    }else{
      const data=JSON.stringify(transform(value));
      result=tag?await client.query('UPDATE cliprelay_records SET data=$2::jsonb,version=$3,updated_at=now() WHERE name=$1 AND version=$4 RETURNING version',[name,data,version,tag]):await client.query('INSERT INTO cliprelay_records(name,kind,data,version) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(name) DO NOTHING RETURNING version',[name,name.split('/')[0],data,version]);
    }
  }catch(cause){
    if(cause.code==='23503')throw error(409,'Referenced channel, campaign or account does not exist.');
    if(cause.code==='23505')throw error(409,'Campaign name or URL is already used.');
    throw cause;
  }
  if(!result.rows.length)throw error(409,'Record changed. Reload and retry.');
  return result.rows[0].version;
}
export async function listRecords(kind,client=databasePool()){
  if(kind==='jobs')return (await client.query(jobQuery+' ORDER BY j.id')).rows.map(hydrateJob);
  const entity=entityStores[kind];
  const result=entity?await client.query(`SELECT * FROM ${entity.table} ORDER BY ${entity.key}`):await client.query('SELECT data FROM cliprelay_records WHERE kind=$1 ORDER BY name',[kind]);
  if(kind==='channels')return Promise.all(result.rows.map(row=>hydrateChannel(row,client)));
  return result.rows.map(row=>({...transform(row.data,true),...(kind==='rewardAccounts'?{platform:row.platform}:{})}));
}
