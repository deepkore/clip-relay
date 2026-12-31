import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { seal, unseal } from './encryption.js';
import { isGmailAccountId, GMAIL_ACCOUNT_ID_ERROR } from './account-id.js';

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
async function hasLegacyDataColumn(client,table){
  return (await client.query(`SELECT 1 FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name=$1 AND column_name='data'`,[table])).rows.length>0;
}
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
  name text NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE cliprelay_reward_accounts ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE cliprelay_reward_accounts ADD COLUMN IF NOT EXISTS platforms text[];
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='cliprelay_reward_accounts_id_gmail') THEN
    ALTER TABLE cliprelay_reward_accounts ADD CONSTRAINT cliprelay_reward_accounts_id_gmail
      CHECK (id ~ '^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\\.com$' AND position('..' in id)=0);
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS cliprelay_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  reward_account_id text REFERENCES cliprelay_reward_accounts(id) ON DELETE CASCADE,
  youtube_channel_id text,
  instagram_account_id text,
  data jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cliprelay_channels_youtube ON cliprelay_channels(youtube_channel_id);
CREATE TABLE IF NOT EXISTS cliprelay_campaigns (
  id uuid PRIMARY KEY,
  channel_id uuid NOT NULL REFERENCES cliprelay_channels(id) ON DELETE CASCADE,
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
  campaign_id uuid NOT NULL REFERENCES cliprelay_campaigns(id) ON DELETE CASCADE,
  job_metadata jsonb NOT NULL,
  version uuid NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='cliprelay_jobs' AND column_name='data')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='cliprelay_jobs' AND column_name='job_metadata') THEN
    ALTER TABLE cliprelay_jobs RENAME COLUMN data TO job_metadata;
  END IF;
END $$;
ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS job_metadata jsonb;
CREATE INDEX IF NOT EXISTS cliprelay_jobs_campaign ON cliprelay_jobs(campaign_id);
CREATE TABLE IF NOT EXISTS cliprelay_schedules (
  id text PRIMARY KEY,
  expression text NOT NULL,
  timezone text NOT NULL,
  path text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS cliprelay_schedule_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id text NOT NULL REFERENCES cliprelay_schedules(id),
  execution_id text UNIQUE,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  result jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE cliprelay_schedule_runs ADD COLUMN IF NOT EXISTS execution_id text UNIQUE;
CREATE INDEX IF NOT EXISTS cliprelay_schedule_runs_latest ON cliprelay_schedule_runs(schedule_id,started_at DESC);
INSERT INTO cliprelay_schedules(id,expression,timezone,path) VALUES
  ('publish-weekdays','0 20 * * 1-5','America/New_York','/api/v1/cron/publish'),
  ('publish-weekends','30 9 * * 0,6','America/New_York','/api/v1/cron/publish'),
  ('cleanup-r2-monthly','0 3 1 * *','America/New_York','/api/v1/cron/cleanup')
ON CONFLICT(id) DO UPDATE SET expression=excluded.expression,timezone=excluded.timezone,path=excluded.path,updated_at=now();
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
ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS upload_id uuid REFERENCES cliprelay_uploads(id) ON DELETE CASCADE;
ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS youtube_publish_state jsonb;
ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS instagram_publish_state jsonb;
CREATE INDEX IF NOT EXISTS cliprelay_jobs_upload ON cliprelay_jobs(upload_id);
DO $$
DECLARE
  rec record;
  old_name text;
BEGIN
  FOR rec IN
    SELECT * FROM (VALUES
      ('cliprelay_channels','reward_account_id','cliprelay_reward_accounts','id'),
      ('cliprelay_campaigns','channel_id','cliprelay_channels','id'),
      ('cliprelay_jobs','campaign_id','cliprelay_campaigns','id'),
      ('cliprelay_jobs','upload_id','cliprelay_uploads','id')
    ) AS v(tbl,col,ref_tbl,ref_col)
  LOOP
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
      WHERE c.contype='f'
        AND array_length(c.conkey,1)=1
        AND c.conrelid=to_regclass(format('%I',rec.tbl))
        AND c.confrelid=to_regclass(format('%I',rec.ref_tbl))
        AND a.attname=rec.col
        AND c.confdeltype='c'
    ) THEN
      FOR old_name IN
        SELECT c.conname
        FROM pg_constraint c
        JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
        WHERE c.contype='f'
          AND array_length(c.conkey,1)=1
          AND c.conrelid=to_regclass(format('%I',rec.tbl))
          AND c.confrelid=to_regclass(format('%I',rec.ref_tbl))
          AND a.attname=rec.col
      LOOP
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I',rec.tbl,old_name);
      END LOOP;
      EXECUTE format(
        'ALTER TABLE %I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES %I(%I) ON DELETE CASCADE',
        rec.tbl,
        rec.tbl || '_' || rec.col || '_fkey',
        rec.col,
        rec.ref_tbl,
        rec.ref_col
      );
    END IF;
  END LOOP;
END $$;
`;
export async function migrateRewardAccountStorage(client){
  const legacy=await hasLegacyDataColumn(client,'cliprelay_reward_accounts');
  if(legacy){
    await client.query("UPDATE cliprelay_reward_accounts SET name=data->>'name' WHERE data ? 'name'");
  }
  const missing=(await client.query("SELECT count(*)::int AS count FROM cliprelay_reward_accounts WHERE name IS NULL OR btrim(name)='' ")).rows[0].count;
  if(missing)throw error(409,'Reward accounts have missing names. Resolve them before migration.');
  await client.query('ALTER TABLE cliprelay_reward_accounts ALTER COLUMN name SET NOT NULL');
  if(legacy)await client.query('ALTER TABLE cliprelay_reward_accounts DROP COLUMN data');
}
export async function listSchedules(client=databasePool()){
  const {rows}=await client.query(`SELECT s.*,r.started_at AS last_started_at,r.finished_at AS last_finished_at,r.status AS last_status,r.result AS last_result
    FROM cliprelay_schedules s LEFT JOIN LATERAL (
      SELECT started_at,finished_at,status,result FROM cliprelay_schedule_runs WHERE schedule_id=s.id ORDER BY started_at DESC LIMIT 1
    ) r ON true ORDER BY s.id`);
  return rows.map(r=>({id:r.id,expression:r.expression,timezone:r.timezone,path:r.path,enabled:r.enabled,lastStartedAt:r.last_started_at,lastFinishedAt:r.last_finished_at,lastStatus:r.last_status,lastResult:r.last_result}));
}
export async function startScheduleRun(id,executionId,client=databasePool()){
  const {rows}=await client.query('INSERT INTO cliprelay_schedule_runs(schedule_id,execution_id) VALUES($1,$2) ON CONFLICT(execution_id) DO NOTHING RETURNING id',[id,executionId || null]);
  return rows[0]?.id;
}
export async function finishScheduleRun(id,status,result,client=databasePool()){
  await client.query('UPDATE cliprelay_schedule_runs SET finished_at=now(),status=$2,result=$3::jsonb WHERE id=$1',[id,status,JSON.stringify(result)]);
}
const campaignFields=['campaigns','campaignUrls','campaignUrl'];
function channelData(value){
  const {id,slug,rewardAccountId,youtubeChannelId,instagramId,...data}=value;
  for(const field of campaignFields)delete data[field];
  return data;
}
function jobData(value){
  const {id,campaignId,campaignReferenceOnly,channel,channelId,rewardAccountId,rewardPlatform,targets,uploadId,...data}=value;
  const hasHistory=Object.values(value.targets || {}).some(target=>target.done || target.url || target.videoId || target.mediaId || target.publishAttempted || target.attempt || target.delivered || Object.keys(target.submissions || {}).length);
  if(campaignId && !hasHistory && (value.campaignUrls || []).length<=1)for(const field of campaignFields)delete data[field];
  if(uploadId)for(const field of ['key','thumbnailKey','campaignName','videoFileName','thumbnailFileName','instagramDescription','youtubeDescription','bytes'])delete data[field];
  return data;
}
export async function migrateJobStorage(client){
  const legacyColumn=await hasLegacyDataColumn(client,'cliprelay_jobs');
  const {rows}=await client.query(`SELECT id,upload_id,job_metadata,youtube_publish_state,instagram_publish_state${legacyColumn?',data':''} FROM cliprelay_jobs`);
  for(const row of rows){
    const metadata={...(row.data ?? row.job_metadata)};
    const states=metadata.targets || {};
    delete metadata.targets;
    delete metadata.id;
    const upload=(await client.query('SELECT id,instagram_description,youtube_description FROM cliprelay_uploads WHERE request_id=$1',[row.id])).rows[0];
    if(metadata.uploadId && metadata.uploadId!==upload?.id)throw error(409,'Video upload reference does not match its upload record.');
    const uploadId=row.upload_id || upload?.id || null;
    if(upload){
      await client.query(`UPDATE cliprelay_uploads SET instagram_description=$2,youtube_description=$3,updated_at=now()
        WHERE id=$1 AND (instagram_description IS DISTINCT FROM $2 OR youtube_description IS DISTINCT FROM $3)`,[
        upload.id,row.data?.instagramDescription ?? metadata.instagramDescription ?? upload.instagram_description,
        row.data?.youtubeDescription ?? metadata.youtubeDescription ?? upload.youtube_description
      ]);
      for(const field of ['uploadId','key','thumbnailKey','campaignName','videoFileName','thumbnailFileName','instagramDescription','youtubeDescription','bytes'])delete metadata[field];
    }
    await client.query(`UPDATE cliprelay_jobs SET upload_id=$2,job_metadata=$3::jsonb,
      youtube_publish_state=$4::jsonb,instagram_publish_state=$5::jsonb WHERE id=$1`,[
      row.id,uploadId,JSON.stringify(metadata),
      states.youtube!==undefined?JSON.stringify(states.youtube):row.youtube_publish_state===null?null:JSON.stringify(row.youtube_publish_state),
      states.instagram!==undefined?JSON.stringify(states.instagram):row.instagram_publish_state===null?null:JSON.stringify(row.instagram_publish_state)
    ]);
  }
  await client.query('ALTER TABLE cliprelay_jobs ALTER COLUMN job_metadata SET NOT NULL');
  if(legacyColumn)await client.query('ALTER TABLE cliprelay_jobs DROP COLUMN data');
}
async function hydrateChannel(row,client){
  const channel={...transform(row.data,true),id:row.id,slug:row.slug};
  if(row.reward_account_id){
    channel.rewardAccountId=row.reward_account_id;
    channel.rewardAccountIds={...channel.rewardAccountIds,contentrewards:row.reward_account_id};
  }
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
const jobQuery=`SELECT j.*,p.url AS reference_url,c.slug,c.reward_account_id,a.platform,
  u.id AS upload_record_id,u.campaign_name AS upload_campaign_name,u.video_key AS upload_video_key,
  u.thumbnail_key AS upload_thumbnail_key,u.instagram_description AS upload_instagram_description,
  u.youtube_description AS upload_youtube_description,u.assets AS upload_assets
  FROM cliprelay_jobs j
 JOIN cliprelay_campaigns p ON p.id=j.campaign_id JOIN cliprelay_channels c ON c.id=p.channel_id
 LEFT JOIN cliprelay_reward_accounts a ON a.id=c.reward_account_id
 LEFT JOIN cliprelay_uploads u ON u.id=j.upload_id`;
function hydrateJob(row){
  const metadata=transform(row.data ?? row.job_metadata,true);
  const targets={...metadata.targets};
  if(!row.data && row.youtube_publish_state!==null)targets.youtube=transform(row.youtube_publish_state,true);
  if(!row.data && row.instagram_publish_state!==null)targets.instagram=transform(row.instagram_publish_state,true);
  const value={...metadata,id:row.id,campaignId:row.campaign_id,channel:row.slug,targets};
  if(row.upload_record_id){
    value.uploadId=row.upload_record_id;
    value.campaignName=row.upload_campaign_name;
    value.key=row.upload_video_key;
    value.thumbnailKey=row.upload_thumbnail_key || undefined;
    value.videoFileName=row.upload_video_key.split('/').at(-1);
    value.thumbnailFileName=row.upload_thumbnail_key?.split('/').at(-1);
    value.instagramDescription=row.upload_instagram_description;
    value.youtubeDescription=row.upload_youtube_description;
    if(row.upload_assets?.video?.bytes)value.bytes=row.upload_assets.video.bytes;
  }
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
  const value=entity?.table==='cliprelay_channels'?await hydrateChannel(row,client):entity?.table==='cliprelay_jobs'?hydrateJob(row):entity?.table==='cliprelay_reward_accounts'?{id:row.id,name:row.data?.name ?? row.name,platform:row.platform,platforms:row.platforms || [row.platform]}:transform(row.data,true);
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
      const accounts={...value.rewardAccountIds};
      if(value.rewardAccountId){
        if(accounts.contentrewards && accounts.contentrewards!==value.rewardAccountId)throw error(409,'Content Rewards account assignments disagree.');
        accounts.contentrewards=value.rewardAccountId;
      }
      if(tag){
        const current=await client.query('SELECT reward_account_id,data FROM cliprelay_channels WHERE slug=$1',[entity.id]);
        const existing=current.rows[0];
        if(existing){
          const assigned={...existing.data?.rewardAccountIds};
          if(existing.reward_account_id)assigned.contentrewards=existing.reward_account_id;
          for(const [platform,accountId] of Object.entries(assigned)){
            if(accountId && accounts[platform]!==accountId)throw error(409,`A channel cannot switch ${platform} reward accounts.`);
          }
        }
      }
      for(const [platform,accountId] of Object.entries(accounts)){
        if(!['contentrewards','vyro'].includes(platform) || typeof accountId!=='string' || !accountId)throw error(400,'Invalid reward account assignment.');
        if(!isGmailAccountId(accountId))throw error(400,GMAIL_ACCOUNT_ID_ERROR);
        const account=await client.query('SELECT platform,platforms FROM cliprelay_reward_accounts WHERE id=$1',[accountId]);
        if(!(account.rows[0]?.platforms || [account.rows[0]?.platform]).includes(platform))throw error(409,'Reward account platform does not match the channel assignment.');
      }
      value={...value,rewardAccountId:accounts.contentrewards || null,rewardAccountIds:accounts};
      if(value.youtubeChannelId){
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['youtube:'+value.youtubeChannelId]);
        const owners=await client.query('SELECT 1 FROM cliprelay_channels WHERE youtube_channel_id=$1 AND slug<>$2',[value.youtubeChannelId,entity.id]);
        if(owners.rows.length)throw error(409,'This YouTube account is already connected to another channel.');
      }
      if(value.instagramId){
        await client.query('SELECT pg_advisory_xact_lock(hashtext($1))',['instagram:'+value.instagramId]);
        const owners=await client.query('SELECT 1 FROM cliprelay_channels WHERE instagram_account_id=$1 AND slug<>$2',[value.instagramId,entity.id]);
        if(owners.rows.length)throw error(409,'This Instagram account is already connected to another channel.');
      }
      const args=[entity.id,value.rewardAccountId || null,value.youtubeChannelId || null,value.instagramId || null,JSON.stringify(transform(channelData(value))),version];
      result=tag?await client.query('UPDATE cliprelay_channels SET reward_account_id=$2,youtube_channel_id=$3,instagram_account_id=$4,data=$5::jsonb,version=$6,updated_at=now() WHERE slug=$1 AND version=$7 RETURNING version,id',[...args,tag]):await client.query('INSERT INTO cliprelay_channels(slug,reward_account_id,youtube_channel_id,instagram_account_id,data,version) VALUES($1,$2,$3,$4,$5::jsonb,$6) ON CONFLICT(slug) DO NOTHING RETURNING version,id',args);
      if(result.rows.length)await syncCampaigns(client,result.rows[0].id,value.campaigns);
    }else if(entity?.table==='cliprelay_jobs'){
      const campaignId=await campaignForJob(client,value);
      if(value.uploadId){
        const upload=(await client.query('SELECT video_key,thumbnail_key FROM cliprelay_uploads WHERE id=$1 AND request_id=$2',[value.uploadId,entity.id])).rows[0];
        if(!upload || (value.key && value.key!==upload.video_key) || (value.thumbnailKey && value.thumbnailKey!==upload.thumbnail_key))throw error(409,'Upload does not belong to this video.');
      }
      const metadata=JSON.stringify(transform(jobData(value)));
      const youtube=value.targets?.youtube===undefined?null:JSON.stringify(transform(value.targets.youtube));
      const instagram=value.targets?.instagram===undefined?null:JSON.stringify(transform(value.targets.instagram));
      const args=[entity.id,campaignId,value.uploadId || null,metadata,youtube,instagram,version];
      const legacy=await hasLegacyDataColumn(client,'cliprelay_jobs');
      const legacyData=legacy?JSON.stringify(transform(value)):null;
      result=tag?await client.query(`UPDATE cliprelay_jobs SET campaign_id=$2,upload_id=$3,job_metadata=$4::jsonb,
        youtube_publish_state=$5::jsonb,instagram_publish_state=$6::jsonb,version=$7,updated_at=now()
        ${legacy?',data=$9::jsonb':''} WHERE id=$1 AND version=$8 RETURNING version`,legacy?[...args,tag,legacyData]:[...args,tag]):await client.query(`INSERT INTO cliprelay_jobs(id,campaign_id,upload_id,job_metadata,youtube_publish_state,instagram_publish_state,version${legacy?',data':''})
        VALUES($1,$2,$3,$4::jsonb,$5::jsonb,$6::jsonb,$7${legacy?',$8::jsonb':''}) ON CONFLICT(id) DO NOTHING RETURNING version`,legacy?[...args,legacyData]:args);
      if(result.rows.length && value.uploadId){
        await client.query(`UPDATE cliprelay_uploads SET instagram_description=$2,youtube_description=$3,updated_at=now()
          WHERE id=$1 AND (instagram_description IS DISTINCT FROM $2 OR youtube_description IS DISTINCT FROM $3)`,[
          value.uploadId,value.instagramDescription || '',value.youtubeDescription || ''
        ]);
      }
    }else if(entity?.table==='cliprelay_reward_accounts'){
      if(!isGmailAccountId(entity.id))throw error(400,GMAIL_ACCOUNT_ID_ERROR);
      if(typeof value.name!=='string' || !value.name.trim())throw error(400,'Reward account name is required.');
      const legacy=await hasLegacyDataColumn(client,'cliprelay_reward_accounts');
      const args=[entity.id,value.platform,value.name.trim(),version];
      const legacyData=legacy?JSON.stringify({id:entity.id,name:value.name.trim()}):null;
      result=tag?await client.query(`UPDATE cliprelay_reward_accounts SET platform=$2,name=$3,version=$4,updated_at=now()${legacy?',data=$6::jsonb':''} WHERE id=$1 AND version=$5 RETURNING version`,legacy?[...args,tag,legacyData]:[...args,tag]):await client.query(`INSERT INTO cliprelay_reward_accounts(id,platform,name,version${legacy?',data':''}) VALUES($1,$2,$3,$4${legacy?',$5::jsonb':''}) ON CONFLICT(id) DO NOTHING RETURNING version`,legacy?[...args,legacyData]:args);
      if(result.rows.length && value.platforms)await client.query('UPDATE cliprelay_reward_accounts SET platforms=$2 WHERE id=$1',[entity.id,value.platforms]);
    }else{
      const data=JSON.stringify(transform(value));
      result=tag?await client.query('UPDATE cliprelay_records SET data=$2::jsonb,version=$3,updated_at=now() WHERE name=$1 AND version=$4 RETURNING version',[name,data,version,tag]):await client.query('INSERT INTO cliprelay_records(name,kind,data,version) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(name) DO NOTHING RETURNING version',[name,name.split('/')[0],data,version]);
    }
  }catch(cause){
    if(cause.code==='23503')throw error(409,'Referenced channel, campaign or account does not exist.');
    if(cause.code==='23505')throw error(409,'Campaign name or URL is already used.');
    if(cause.code==='23514' && cause.constraint==='cliprelay_reward_accounts_id_gmail')throw error(400,GMAIL_ACCOUNT_ID_ERROR);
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
  return result.rows.map(row=>kind==='rewardAccounts'?{id:row.id,name:row.data?.name ?? row.name,platform:row.platform,platforms:row.platforms || [row.platform]}:transform(row.data,true));
}
async function deleteChannelUploads(client,channelId,slug){
  const jobs=(await client.query(`SELECT j.id,j.upload_id,j.job_metadata->>'key' AS meta_video_key,j.job_metadata->>'thumbnailKey' AS meta_thumbnail_key
    FROM cliprelay_jobs j JOIN cliprelay_campaigns p ON p.id=j.campaign_id
    WHERE p.channel_id=$1`,[channelId])).rows;
  const uploadIds=[...new Set(jobs.map(j=>j.upload_id).filter(Boolean))];
  const uploads=(await client.query(`SELECT id,video_key,thumbnail_key FROM cliprelay_uploads
    WHERE channel=$1 OR id=ANY($2::uuid[])`,[slug,uploadIds])).rows;
  const objectKeys=[...new Set([
    ...jobs.flatMap(j=>[j.meta_video_key,j.meta_thumbnail_key]),
    ...uploads.flatMap(u=>[u.video_key,u.thumbnail_key])
  ].filter(k=>typeof k==='string' && k))];
  if(jobs.length)await client.query('DELETE FROM cliprelay_jobs WHERE id=ANY($1::uuid[])',[jobs.map(j=>j.id)]);
  if(uploads.length)await client.query('DELETE FROM cliprelay_uploads WHERE id=ANY($1::uuid[])',[uploads.map(u=>u.id)]);
  return {deletedJobs:jobs.length,deletedUploads:uploads.length,objectKeys};
}
export async function deleteRecord(name,client){
  const entity=entityRecord(name);
  if(entity && !client){
    const connection=await databasePool().connect();
    try{await connection.query('BEGIN');const removed=await deleteRecord(name,connection);await connection.query('COMMIT');return removed;}
    catch(cause){await connection.query('ROLLBACK');throw cause;}
    finally{connection.release();}
  }
  client ||= databasePool();
  try{
    if(entity?.table==='cliprelay_reward_accounts'){
      const found=await client.query('SELECT id FROM cliprelay_reward_accounts WHERE id=$1',[entity.id]);
      if(!found.rows.length)throw error(404,'Record not found.');
      const linkedChannels=(await client.query(`SELECT id,slug FROM cliprelay_channels
        WHERE reward_account_id=$1
           OR EXISTS (SELECT 1 FROM jsonb_each_text(COALESCE(data->'rewardAccountIds','{}'::jsonb)) WHERE value=$1)`,[entity.id])).rows;
      let deletedJobs=0,deletedUploads=0;
      const keys=new Set();
      for(const ch of linkedChannels){
        const removed=await deleteChannelUploads(client,ch.id,ch.slug);
        deletedJobs+=removed.deletedJobs;
        deletedUploads+=removed.deletedUploads;
        for(const k of removed.objectKeys)keys.add(k);
      }
      if(linkedChannels.length){
        await client.query(`UPDATE cliprelay_channels
          SET reward_account_id=CASE WHEN reward_account_id=$1 THEN NULL ELSE reward_account_id END,
              data=CASE
                WHEN data ? 'rewardAccountIds' THEN jsonb_set(
                  data,
                  '{rewardAccountIds}',
                  COALESCE((SELECT jsonb_object_agg(key,value) FROM jsonb_each(data->'rewardAccountIds') WHERE value<>to_jsonb($1::text)),'{}'::jsonb)
                )
                ELSE data
              END,
              version=gen_random_uuid(),
              updated_at=now()
          WHERE id=ANY($2::uuid[])`,[entity.id,linkedChannels.map(ch=>ch.id)]);
      }
      await client.query('DELETE FROM cliprelay_reward_accounts WHERE id=$1',[entity.id]);
      await client.query('DELETE FROM cliprelay_records WHERE name=$1',['workers/'+entity.id]);
      return {deleted:true,id:entity.id,deletedJobs,deletedUploads,objectKeys:[...keys]};
    }
    if(entity?.table==='cliprelay_channels'){
      const found=await client.query('SELECT id,slug FROM cliprelay_channels WHERE slug=$1',[entity.id]);
      if(!found.rows.length)throw error(404,'Record not found.');
      const channelId=found.rows[0].id;
      const {deletedJobs,deletedUploads,objectKeys}=await deleteChannelUploads(client,channelId,found.rows[0].slug);
      await client.query('DELETE FROM cliprelay_campaigns WHERE channel_id=$1',[channelId]);
      await client.query('DELETE FROM cliprelay_channels WHERE id=$1',[channelId]);
      return {deleted:true,slug:entity.id,deletedJobs,deletedUploads,objectKeys};
    }
    const result=await client.query('DELETE FROM cliprelay_records WHERE name=$1 RETURNING name',[name]);
    if(!result.rows.length)throw error(404,'Record not found.');
    return {deleted:true,name};
  }catch(cause){
    if(cause.code==='23503')throw error(409,'This record is still referenced and cannot be deleted.');
    throw cause;
  }
}
