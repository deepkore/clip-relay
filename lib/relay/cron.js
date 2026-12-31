import { list, read, save, objectInfo, listObjects, deleteObjects, fail } from '../storage.js';
import { verifyUploads } from '../uploads.js';
import { advance } from '../publish.js';
import { publishDay, previousMonthDay } from '../publish-day.js';
import { sendHomeWebhook } from '../home-webhook.js';
import { requireCampaignsAvailable, campaignPage } from '../content-rewards.js';
import { resolveJobCampaign } from '../campaigns.js';
import { campaignList, postCommitted } from './shared.js';

export async function cronRoute({ id, method, url, body }) {
  const today = publishDay(Date.now());
  if (id === 'publish' && (method === 'GET' || method === 'POST')) {
    const force = url.searchParams.get('force') === 'true' || url.searchParams.get('now') === 'true' || Boolean(body?.force || body?.now);
    const jobs = await list('jobs');
    const dueJobs = new Map();
    const campaignMap = new Map();
    const channels = new Map((await list('channels')).map(channel => [channel.slug, channel]));
    for (const job of jobs) {
      const cName = job.campaignName || job.campaignUrl || job.campaign || 'uncategorized';
      const key = job.channel + '\0' + cName;
      if (!campaignMap.has(key)) campaignMap.set(key, []);
      campaignMap.get(key).push(job);
    }
    for (const [, cJobs] of campaignMap.entries()) {
      const channel=channels.get(cJobs[0].channel);
      if(!channel)continue;
      const candidates=cJobs.filter(j=>j.bytes || j.uploadId).sort((a,b)=>(a.created || '').localeCompare(b.created || ''));
      for(const platform of ['youtube','instagram']){
        if(!channel[platform])continue;
        const alreadyPublished=cJobs.some(j=>{
          const t=j.targets?.[platform];
          return t && (t.done || t.url || ['Published','Delivered','Awaiting submission','Check submission'].includes(t.status)) && (t.publishedAt ? publishDay(t.publishedAt)===today : j.created && publishDay(j.created)===today);
        });
        if(alreadyPublished && !force)continue;
        const candidate=candidates.find(j=>{
          const t=j.targets?.[platform];
          return t ? !t.done && !t.error : Boolean(j[platform+'Description']);
        });
        if(candidate){
          if(!dueJobs.has(candidate.id))dueJobs.set(candidate.id,new Set());
          dueJobs.get(candidate.id).add(platform);
        }
      }
    }
    const published = [], errors = [], skipped = [];
    for (const [jobId, selectedPlatforms] of dueJobs) {
      const jobPath = 'jobs/' + jobId;
      try {
      let current;
      try { current = await read(jobPath); } catch { continue; }
      let job = current.value; let tag = current.tag;
      job.targets ||= {};
      if (!job.bytes) {
        if (job.uploadId) {
          const log = await verifyUploads(job);
          if (log.status === 'uploaded') job.bytes = log.assets.video.bytes;
        } else {
          const info = await objectInfo(job.key);
          if (info) job.bytes = info.bytes;
        }
      }
      if (!job.bytes) continue;
      const channel = channels.get(job.channel);
      for(const platform of selectedPlatforms)if(!job.targets[platform])job.targets[platform]={};
      const campaignBinding = resolveJobCampaign(job, channel);
      if (campaignBinding.missing) { skipped.push({ id: job.id, error: 'This job\'s campaign is no longer configured on its channel.' }); continue; }
      if (Object.values(job.targets).some(d => !postCommitted(d))) {
        const contentRewardsUrls = campaignList(job).filter(campaignPage);
        if (contentRewardsUrls.length) {
          try { await requireCampaignsAvailable(contentRewardsUrls); }
          catch (error) { skipped.push({ id: job.id, error: error.message }); continue; }
        }
      }
      const checkpoint = async () => { tag = await save(jobPath, job, tag); };
      for (const platform of selectedPlatforms) {
        const d = job.targets[platform];
        if (d.done) continue;
        job.lease = Date.now() + 120000;
        await checkpoint();
        try {
          delete d.error;
          const start = Date.now();
          while (!d.done && (Date.now() - start < 40000)) {
            await advance(platform, channel, job, d, checkpoint);
            if (d.done) {
              d.publishedAt = new Date().toISOString();
              await checkpoint();
              break;
            }
            await new Promise(r => setTimeout(r, 2000));
          }
          if (d.done) {
            if (campaignList(job).length) {
              const res = await sendHomeWebhook(job, platform, { source: 'cron' });
              const fresh = await read(jobPath);
              job = fresh.value; tag = fresh.tag;
              job.targets[platform].homeDelivery = res;
              await checkpoint();
            }
            published.push({ id: job.id, title: job.title, platform, url: d.url });
          }
        } catch (err) {
          d.error = err.message || 'Cron publishing failed.';
          await checkpoint();
          errors.push({ id: job.id, platform, error: d.error });
        } finally {
          delete job.lease;
          await checkpoint();
        }
      }
      } catch (error) {
        errors.push({id:jobId,error:error.message || 'Cron publishing failed.'});
      }
    }
    console.info('ClipRelay cron publish complete', { publishedCount: published.length, errorCount: errors.length, skippedCount: skipped.length });
    return { ok: true, publishedCount: published.length, published, errors, skipped };
  }
  if (id === 'cleanup' && (method === 'GET' || method === 'POST')) {
    const dryRun = url.searchParams.get('dryRun') === 'true' || body?.dryRun === true;
    const now = Date.now();
    const cutoffDay = previousMonthDay(now);
    const [jobs, objects] = await Promise.all([list('jobs'), listObjects()]);
    const protectedKeys = new Set();
    for (const job of jobs) {
      const targets = Object.values(job.targets || {});
      const active = job.lease > now || !targets.length || targets.some(t => !t.done);
      if (!active) continue;
      if (job.key) protectedKeys.add(job.key);
      if (job.thumbnailKey) protectedKeys.add(job.thumbnailKey);
    }
    const toDelete = [], skipped = [];
    let bytesFreed = 0;
    for (const item of objects) {
      if (publishDay(item.lastModified) >= cutoffDay) continue;
      if (protectedKeys.has(item.key)) {
        skipped.push({ key: item.key, reason: 'active_or_unpublished' });
        continue;
      }
      toDelete.push(item.key);
      bytesFreed += item.bytes || 0;
    }
    const result = dryRun || !toDelete.length ? { deleted: dryRun ? toDelete : [], errors: [] } : await deleteObjects(toDelete);
    const deletedSet = new Set(result.deleted);
    const deletedBytes = dryRun ? bytesFreed : objects.reduce((sum, item) => deletedSet.has(item.key) ? sum + (item.bytes || 0) : sum, 0);
    console.info('ClipRelay cron cleanup complete', { cutoffDay, dryRun, deletedCount: result.deleted.length, skippedCount: skipped.length, errorCount: result.errors.length, bytesFreed: deletedBytes });
    return { ok: true, cutoffDay, dryRun, deletedCount: result.deleted.length, deleted: result.deleted, bytesFreed: deletedBytes, skippedCount: skipped.length, skipped, errors: result.errors };
  }
  throw fail(404, 'Unknown cron action.');
}
