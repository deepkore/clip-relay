export const PAGES = {
  overview: 'Overview',
  rewards: 'Clipping accounts',
  activity: 'Activity',
  schedules: 'Schedules',
  guide: 'API guide'
};

export const DEMO_CHANNELS = [
  { name: 'PodPulse', slug: 'podpulse' },
  { name: 'EntertainmentClips', slug: 'entertainmentclips' }
];

export async function apiRequest(path, body, method = body ? 'POST' : 'GET', onUnauthorized) {
  const res = await fetch('/api/v1/' + path, {
    method,
    credentials: 'same-origin',
    headers: {
      'X-ClipRelay-Request': '1',
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 401 && onUnauthorized) onUnauthorized();
    throw Error(data.error || 'Request failed.');
  }
  return data;
}

export function rewardKind(platform) {
  if (platform === 'contentrewards') return 'Content Rewards';
  if (platform === 'vyro') return 'Vyro';
  return platform || 'Unknown';
}

export function clippingPlatforms(account) {
  return account?.platforms?.length ? account.platforms : [account?.platform || 'contentrewards'];
}

export function linkedChannelsForAccount(channels, accountId) {
  return channels.filter(
    c => c.rewardAccountId === accountId || Object.values(c.rewardAccountIds || {}).includes(accountId)
  );
}

export function workerLastSeen(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
  const pad = v => String(v).padStart(2, '0');
  return `${month} ${pad(date.getDate())} ${date.getFullYear()}  ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function detectCampaignPlatform(url) {
  if (typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'contentrewards.com' && /^\/c\/campaigns\//i.test(parsed.pathname)) return 'contentrewards';
    if (host === 'vyro.com' || host.endsWith('.vyro.com')) return 'vyro';
  } catch {
    return null;
  }
  return null;
}

export function publishablePlatforms(job, channel) {
  return ['youtube', 'instagram'].filter(
    p =>
      channel?.[p] &&
      job.targets?.[p] &&
      !job.targets[p].publishedAt &&
      !job.targets[p].needsPermalink &&
      !['Published', 'Delivered', 'Awaiting submission', 'Check submission', 'Submission failed'].includes(
        job.targets[p].status
      )
  );
}

export function isValidGmailId(id) {
  return /^[a-z0-9](?:[a-z0-9._+-]{0,62}[a-z0-9])?@gmail\.com$/.test(id) && !id.includes('..');
}

export async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const input = document.createElement('textarea');
    input.value = text;
    input.style.position = 'fixed';
    input.style.opacity = '0';
    document.body.append(input);
    input.select();
    const copied = document.execCommand('copy');
    input.remove();
    return copied;
  }
}

export function formatPublishDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || !Number.isFinite(date.getTime())) return null;
  return {
    iso: date.toISOString(),
    label: date.toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    })
  };
}

export function statusTone(status) {
  const tones = {
    Delivered: 'success',
    Published: 'success',
    Uploaded: 'success',
    'Awaiting submission': 'pending',
    'Awaiting publication': 'pending',
    'Awaiting publish': 'pending',
    'Awaiting upload': 'pending',
    Publishing: 'progress',
    Submitting: 'progress',
    'Processing on YouTube': 'progress',
    'Check submission': 'warning',
    'Needs attention': 'error',
    'Submission failed': 'error'
  };
  return Object.hasOwn(tones, status) ? tones[status] : 'neutral';
}
