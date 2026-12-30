import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { read, save, fail } from './storage.js';
import {assertChannelAccountsAvailable} from './channel-accounts.js';

const digest = value => createHash('sha256').update(value).digest();

function config() {
  const origin = new URL(process.env.APP_URL || '');
  if (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(origin.hostname))) {
    throw fail(503, 'APP_URL must use HTTPS or local development HTTP.');
  }
  const clientId = process.env.META_CLIENT_ID?.trim();
  const configId = process.env.META_CONFIG_ID?.trim();
  const clientSecret = process.env.META_APP_SECRET?.trim();
  const version = process.env.META_GRAPH_VERSION || 'v27.0';

  if (!clientId) throw fail(503, 'Configure META_CLIENT_ID in the server environment.');
  if (!configId) throw fail(503, 'Configure META_CONFIG_ID in the server environment.');
  if (!clientSecret) throw fail(503, 'Configure META_APP_SECRET in the server environment.');
  return {
    origin: origin.origin,
    redirect: origin.origin + '/api/v1/oauth/instagram/callback',
    secure: origin.protocol === 'https:',
    clientId,
    configId,
    clientSecret,
    version
  };
}

function cookie(state, value, secure, maxAge) {
  return 'ig_' + state + '=' + value + '; Path=/api/v1/oauth/instagram/callback; HttpOnly; SameSite=Lax; Max-Age=' + maxAge + (secure ? '; Secure' : '');
}

async function metaJson(response, fallback) {
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  const error = data.error || {};
  throw Object.assign(fail(502, error.message || fallback), {
    meta: {
      httpStatus: response.status,
      code: error.code,
      subcode: error.error_subcode,
      type: error.type,
      traceId: error.fbtrace_id
    }
  });
}

function safeErrorMessage(value) {
  return typeof value === 'string' ? value.replace(/https?:\/\/\S+/gi, '[URL]').slice(0, 300) : undefined;
}

export async function startInstagram(slug, res) {
  let settings;
  try {
    settings = config();
  } catch (e) {
    throw e.status ? e : fail(503, 'Set APP_URL to this app’s origin in the server environment.');
  }

  const { value: channel, tag } = await read('channels/' + slug);
  const state = randomBytes(32).toString('hex');
  const browser = randomBytes(32).toString('hex');

  await save('oauth/' + state, {
    slug,
    platform: 'instagram',
    redirect: settings.redirect,
    browserHash: digest(browser).toString('hex'),
    expires: Date.now() + 600000
  });

  channel.instagramPending = state;
  await save('channels/' + slug, channel, tag);

  res.setHeader('Set-Cookie', cookie(state, browser, settings.secure, 600));

  const url = new URL('https://www.facebook.com/dialog/oauth');
  const params = {
    client_id: settings.clientId,
    config_id: settings.configId,
    display: 'popup',
    override_default_response_type: 'true',
    redirect_uri: settings.redirect,
    response_type: 'code',
    state,
    prompt: 'login'
  };
  url.search = new URLSearchParams(params).toString();

  return { url: url.toString() };
}

export async function finishInstagram(req, res, url) {
  let stage = 'configuration';
  try {
    const settings = config();
    stage = 'callback validation';
    const state = url.searchParams.get('state') || '';
    if (!/^[a-f0-9]{64}$/.test(state)) throw fail(400, 'Invalid connection state.');

    const { value: pending, tag } = await read('oauth/' + state);
    const browser = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('ig_' + state + '='))?.split('=')[1];

    if (!browser || pending.used || pending.expires < Date.now() || !timingSafeEqual(digest(browser), Buffer.from(pending.browserHash, 'hex'))) {
      throw fail(400, 'Connection expired. Start again from the channel.');
    }

    await save('oauth/' + state, { ...pending, used: true }, tag);
    res.setHeader('Set-Cookie', cookie(state, '', settings.secure, 0));

    if (url.searchParams.has('error')) {
      stage = 'Meta OAuth dialog';
      const desc = url.searchParams.get('error_description') || url.searchParams.get('error_message') || 'Instagram connection was cancelled or permission was declined.';
      throw fail(400, desc);
    }

    const code = url.searchParams.get('code');
    if (!code) throw fail(400, 'Meta did not return an authorization code.');

    // Unified Login exchanges the code for a business integration system user token.
    const tokenUrl = new URL(`https://graph.facebook.com/${settings.version}/oauth/access_token`);
    tokenUrl.search = new URLSearchParams({
      client_id: settings.clientId,
      client_secret: settings.clientSecret,
      redirect_uri: pending.redirect || settings.redirect,
      code
    }).toString();

    stage = 'Meta token exchange';
    const tokenRes = await fetch(tokenUrl, { signal: AbortSignal.timeout(15000) });
    const tokenData = await metaJson(tokenRes, 'Meta could not complete authorization. Reconnect Instagram.');
    if (!tokenData.access_token) throw fail(502, 'Meta did not return an access token.');

    const headers = { Authorization: 'Bearer ' + tokenData.access_token };
    const meUrl = new URL(`https://graph.facebook.com/${settings.version}/me`);
    meUrl.searchParams.set('fields', 'client_business_id');
    stage = 'Meta business lookup';
    const meRes = await fetch(meUrl, { headers, signal: AbortSignal.timeout(15000) });
    const { client_business_id: clientBusinessId } = await metaJson(meRes, 'Meta could not identify the connected business. Reconnect Instagram.');
    if (!clientBusinessId) throw fail(502, 'Meta did not return a client business ID. Reconnect Instagram.');

    const accountsUrl = new URL(`https://graph.facebook.com/${settings.version}/me/assigned_instagram_accounts`);
    accountsUrl.searchParams.set('fields', 'id,username');
    stage = 'Meta Instagram account lookup';
    const accountsRes = await fetch(accountsUrl, { headers, signal: AbortSignal.timeout(15000) });
    const accountsData = await metaJson(accountsRes, 'Meta could not list the shared Instagram accounts. Reconnect Instagram.');
    const igAccount = accountsData.data?.find(account => account.id);
    if (!igAccount) throw fail(400, 'No Instagram Professional account was shared with this app. Reconnect and select an account.');

    stage = 'channel save';
    const { value: channel, tag: channelTag } = await read('channels/' + pending.slug);
    if (channel.instagramPending !== state) {
      throw fail(409, 'A newer connection was started. Complete the latest connection.');
    }
    await assertChannelAccountsAvailable(pending.slug,{instagramId:igAccount.id});

    channel.instagram = tokenData.access_token;
    channel.instagramId = igAccount.id;
    channel.instagramTitle = igAccount.username ? `@${igAccount.username}` : 'Instagram';
    channel.instagramClientBusinessId = clientBusinessId;
    channel.instagramConfigId = settings.configId;
    delete channel.instagramPending;

    await save('channels/' + pending.slug, channel, channelTag);

    res.statusCode = 303;
    res.setHeader('Location', '/oauth-complete.html?platform=instagram&result=connected');
    res.end();
  } catch (e) {
    console.error('Instagram OAuth callback failed', {
      stage,
      source: e.meta ? 'Meta Graph API' : stage === 'Meta OAuth dialog' ? 'Meta OAuth dialog' : 'ClipRelay',
      httpStatus: e.meta?.httpStatus,
      code: e.meta?.code,
      subcode: e.meta?.subcode,
      type: e.meta?.type,
      traceId: e.meta?.traceId,
      message: safeErrorMessage(e.message)
    });
    const message = e.status ? e.message : 'Instagram connection failed. Try connecting again.';
    res.statusCode = 303;
    res.setHeader('Location', '/oauth-complete.html?platform=instagram&error=' + encodeURIComponent(message) + '&stage=' + encodeURIComponent(stage));
    res.end();
  }
}
