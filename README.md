# ClipRelay

A single-operator publishing workspace for LLM agents. Vercel serves the dashboard and API. PostgreSQL stores channel metadata, campaign selections, publishing state, OAuth attempts, and login sessions. Social credentials are encrypted within database records. A private Cloudflare R2 bucket holds videos under each channel folder. An agent drives the publishing steps and can resume using the same request ID.

The dashboard creates a server-side session when you unlock it. Its HttpOnly, SameSite cookie lasts 30 days, survives refresh and OAuth navigation, and is revoked by **Sign out**. Use the same app origin throughout login and YouTube authorization. Localhost and ngrok have separate cookies. Changing ADMIN_TOKEN invalidates existing sessions.

YouTube publishing uses `googleapis` and `google-auth-library`, with persisted resumable sessions and 8 MiB chunks. **Publish** drives the upload and processing checks automatically while Activity is open; after an error, use **Retry publishing** to resume the saved upload. Activity shows uploaded progress and waits for YouTube to finish processing and confirm public visibility before marking the video published or submitting its link.

### Publishing activity status badges

The **Status** column uses colored badges with text labels:

| Color | Statuses |
|---|---|
| Green | Delivered, Published, Uploaded |
| Amber | Awaiting submission, Awaiting publication, Awaiting publish, Awaiting upload |
| Blue | Publishing, Submitting, Processing on YouTube |
| Orange | Check submission |
| Red | Submission failed, Needs attention |
| Gray | Unrecognized statuses |

The **Campaign** column shows the campaign name/link without a status badge or status text. **Resolve** remains available there when a submission needs checking. The same display applies to recent activity on the overview page. Uploaded confirms the upload stage only; Delivered confirms receipt of a submission, not campaign approval or payment.

YouTube uploads target Shorts: ClipRelay checks the MP4's displayed dimensions (including rotation) and duration before uploading. Use a square or vertical, non-fragmented MP4 no longer than 180 seconds. YouTube classifies qualifying uploads automatically; its API has no Shorts switch. ClipRelay returns a `/shorts/{videoId}` link after processing. See [YouTube's Shorts requirements](https://support.google.com/youtube/answer/15424877). If Google restricts an API upload to private visibility, Activity asks you to resolve visibility in YouTube Studio and Continue; it retains the uploaded video ID.

## Setup checklist

Run commands from the project root using Node.js 22.13 or later on the 22.x line. On Windows, use `npm.cmd` instead of `npm` if PowerShell blocks the npm script.

1. Install the dashboard/API dependencies:

   ```sh
   npm ci --include=dev
   ```

2. For a new installation, copy `.env.example` to `.env` and fill in the environment variables listed below. Do not overwrite an existing `.env`. Set `DATABASE_URL`, the R2 credentials, `ADMIN_TOKEN`, `ENCRYPTION_KEY`, Google OAuth credentials, and `APP_URL`. Register `<APP_URL>/api/v1/oauth/youtube/callback` in Google Cloud. Keep the existing encryption key when upgrading.

3. Create the PostgreSQL tables:

   ```sh
   npm run db:setup
   ```

   Database setup connects to the database in `.env`, creates missing tables and indexes, and migrates existing channel, reward account, and job records into their dedicated tables in one transaction.

4. Start the dashboard:

   ```sh
   npm run dev
   ```

   This terminal stays running. Open `http://127.0.0.1:3000`, or your configured ngrok origin when using ngrok for OAuth. Unlock with `ADMIN_TOKEN`. Use the same origin throughout login and YouTube authorization. Restart the server after changing `.env` or backend code.

5. In **Reward accounts**, add each Content Rewards account with its own stable ID. First complete the standalone [worker setup](home-worker/README.md). Then sign in once per account:

   ```sh
   npm --prefix home-worker run login -- creator-a
   npm --prefix home-worker run login -- creator-b
   ```

   Replace these example IDs with the IDs you created. Each command opens a separate saved browser profile; sign into the matching account and press Enter in the terminal. Old shared browser logins are not reused. The worker uses installed Google Chrome with its sandbox enabled by default; install Chrome separately on the worker machine.

6. Add or edit channels, select their reward account, save, connect YouTube, and add campaign URLs. Multiple channels may share a reward account, but a channel cannot switch reward accounts after assignment. Create a channel API key under **API keys**. Set `RELAY_URL` and that channel's `CHANNEL_API_KEY` in the upload agent's environment before publishing videos.

7. Run the checks when verifying an installation or code change:

   ```sh
   npm test
   npm --prefix home-worker run test:browser
   ```

   The browser check uses an intercepted test form; it does not submit to a real campaign. The PostgreSQL integration test is skipped unless `TEST_DATABASE_URL` is set to a test database in the process environment. `npm test` does not automatically load `.env.local`.

## npm script reference

These are all scripts currently defined in `package.json`:

| Command | Purpose | When to use |
|---|---|---|
| `npm run dev` | Start the local dashboard and API; loads `.env` if present. | Local development; keep its terminal running. |
| `npm run db:setup` | Create PostgreSQL tables and migrate legacy reward accounts, channels, campaigns, and jobs; requires `.env`. | Before using this version against an existing database. |
| `npm run db:check` | Count legacy records and missing references without changing data. | Before a database migration. |
| `npm --prefix home-worker run login -- <reward-account-id>` | Open the account's persistent browser profile for interactive sign-in. | Once per reward account, or when its login expires. |
| `npm --prefix home-worker start` | Start the worker and its Cloudflare Quick Tunnel. | Manual operation after installing cloudflared. |
| `npm --prefix home-worker run check` | Verify signed worker-to-server connectivity without submitting clips. | Worker setup; stop the running worker first. |
| `npm --prefix home-worker run install` | Install/update the Windows sign-in task, stop any old worker, and start the latest code and cloudflared. | Automatic operation and restarting after `.env` or code changes. |
| `npm --prefix home-worker run stop` | Stop the Windows sign-in task and any worker/`cloudflared` child processes. | Stopping the background worker cleanly. |
| `npm test` | Run automated tests with simulated publishing providers and optional test-database coverage. | Verification after code changes. |

The standalone worker handles browser submission automatically after publication. New Instagram account setup remains deferred.

`npm ci --include=dev` installs dependencies and is an npm built-in, not a project script. The root package has no `npm run build`, `npm start`, or `npm run deploy` scripts; Vercel serves `public` and the API using `vercel.json`. Run the Playwright worker on your computer or a VPS with persistent browser profiles.

## Standalone home worker

The browser worker is now a separate application in [home-worker](home-worker/README.md). It has its own package, environment file, startup task and tests, and can be copied to another PC without the server code. See that README for Cloudflare Quick Tunnel setup and migration.

The worker starts a Cloudflare Quick Tunnel to its local webhook port (4317). It registers the tunnel URL when it appears or changes and clears it when the tunnel closes; failed updates are retried. The server uses the registered URL for scheduled and manual delivery. The worker sends 30-second heartbeats only while processing a queued submission. If the worker is unreachable, delivery reports an error. Tunnel exits trigger a restart after five seconds. The HMAC webhook, local queue and campaign claim/confirm flow remain unchanged.

Before starting a new social post for a Content Rewards campaign, manual publishing and cron check the campaign's public status and remaining budget. A paused, exhausted, or unverifiable campaign blocks the publish. Cron leaves that video eligible for a later run when the campaign resumes. The check cannot guarantee the campaign will remain open through the later submission step.

### Cloudflare Quick Tunnel quick start

Run from the project root on the worker PC:

```powershell
winget install --id Cloudflare.cloudflared --exact
# Reopen the terminal after installation, or configure CLOUDFLARED_BIN.
npm --prefix home-worker ci
if (!(Test-Path home-worker/.env)) { Copy-Item home-worker/.env.example home-worker/.env }
# Edit the worker .env with your account IDs and matching secrets.
npm --prefix home-worker run login -- creator-a
npm --prefix home-worker run check
npm --prefix home-worker start
```

Replace `creator-a` with your dashboard reward account ID. No Cloudflare account, token, domain, or ngrok setup is needed. Keep this terminal open for manual operation.

| Setting | Where to configure it | Value |
|---|---|---|
| `RELAY_URL` | Worker `.env` | `https://clip-relay-one.vercel.app` |
| `CLOUDFLARED_BIN` | Worker `.env`, optional | Executable path if cloudflared is not on PATH |
| `HOME_WORKER_SECRET` | Both | Matching webhook secret, at least 32 characters |
| `CLIPRELAY_SECRET` | Both | Matching callback secret, different from the webhook secret |
| `REWARD_ACCOUNT_IDS` | Worker `.env` | Comma-separated dashboard reward account IDs |

The worker advertises future URL changes automatically without further Vercel configuration. The server sends webhooks only through validated Quick Tunnel origins with active account leases.

Preserve existing `.env`, queue and browser profiles during migration. Remove obsolete `NGROK_URL`/`NGROK_BIN` from the worker settings; your other apps' ngrok domains and configuration are untouched. Wait for the worker to log its active URL and register it with the server, then use **Send to home PC** in Activity to test a real submission. `npm run check` verifies outgoing API access only.

Quick Tunnels have no uptime guarantee and a 200 in-flight request limit; automatic recovery cannot guarantee delivery during an outage. See the [worker setup guide](home-worker/README.md#cloudflare-quick-tunnel-delivery) and [Cloudflare documentation](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

### Cloudflared installed but not found

If `cloudflared --version` fails in a new terminal, set the executable's actual path in `home-worker/.env`. For the standard Windows installation:

```env
CLOUDFLARED_BIN="C:/Program Files (x86)/cloudflared/cloudflared.exe"
```

Run `npm --prefix home-worker run check` with the worker stopped, then `npm --prefix home-worker start`. The check verifies account credentials and outgoing Vercel access only. The start command must remain running to receive webhooks; look for `Home webhook listening` and `Active Cloudflare Tunnel`. See the [worker verification instructions](home-worker/README.md#verify-and-start-the-worker) for the full sequence.

### Windows automatic startup and queue controls

The `ClipRelay Home Worker` scheduled task starts the worker and cloudflared **when its Windows user signs in**, not at power-on before sign-in. Keep the PC signed in, awake and connected to the network. The launcher runs in the background; submission browser windows remain visible. Logs are stored in `%LOCALAPPDATA%\ClipRelay\logs`.

For first-time installation or restarting after code/`.env` changes, run `npm --prefix home-worker run install` from the project root. This stops any existing worker tree, registers (or updates) the sign-in task, and starts it immediately. To stop it cleanly, run `npm --prefix home-worker run stop`. For other task controls, use PowerShell:

```powershell
# Enable future automatic startup (does not start another worker now).
Enable-ScheduledTask -TaskName 'ClipRelay Home Worker'

# Inspect the task and default worker port.
Get-ScheduledTask -TaskName 'ClipRelay Home Worker'
Get-NetTCPConnection -State Listen -LocalPort 4317 -ErrorAction SilentlyContinue

# Stop the background worker and all child processes.
npm --prefix home-worker run stop

# Turn off future startup (does not stop a running worker on its own).
Disable-ScheduledTask -TaskName 'ClipRelay Home Worker'
```

A worker started manually with `npm --prefix home-worker start` is separate from the scheduled task; stop that terminal with Ctrl+C. Disabling the task alone does not stop a running worker. Queue processing runs inside the worker, so stopping every worker instance stops queue processing and webhook acceptance. Saved queue items are preserved and eligible pending items resume when the worker restarts; stopping does not clear the queue or cancel server-side publishing.

`EADDRINUSE: address already in use 127.0.0.1:4317` means another process already owns the port. Check the listener's `OwningProcess` and identify it before stopping anything. Use one worker instance: either the scheduled task or a manual terminal. See the [worker operations guide](home-worker/README.md#windows-startup-and-stopping-the-queue) for troubleshooting and queue storage details.

## PostgreSQL setup

Set DATABASE_URL to your PostgreSQL connection string. Keep the existing ENCRYPTION_KEY so saved credentials can be decrypted.

```sh
npm run db:setup
npm run dev
```

All application records, upload logs and sessions are stored in PostgreSQL. There is no R2 metadata fallback when the database is unavailable. R2 stores only video and thumbnail files. Keep DATABASE_URL configured on every server instance.

The database uses a primary key and version checks to prevent concurrent updates from silently overwriting each other. Metadata is stored in JSONB rows, which PostgreSQL can query, and credentials are encrypted separately inside those rows. Take database backups and retain the encryption key with your secure deployment secrets.

For an optional database integration test, put `TEST_DATABASE_URL` in the ignored `.env.local` file and run `node --env-file=.env.local --test test/database.test.js`. The test rolls back its changes.

## Run locally

Use Node.js 22.13 or later on the 22.x line.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. Without the required environment settings, the dashboard displays a sample workspace. Preview changes live in the current tab. For live local use, copy `.env.example` to `.env`, fill in the settings, and restart. Run `npm test` to exercise the publishing flow with simulated providers.

## Deploy on Vercel

1. Create a private R2 bucket. Create an R2 S3 access key with Object Read & Write permission restricted to that bucket. Keep public access disabled. Agent uploads and Instagram retrieval use signed URLs.
2. Put this project in a Git repository and import the repository root into Vercel. Use the **Other** framework preset, Node.js **22.x**, and the included `vercel.json`. The static output is `public` and the Node function is `api/relay.js`. No frontend build command is needed.
3. Add the environment variables below to the production environment and deploy. Use separate buckets and credentials for any live preview deployments.
4. Open the deployed URL and choose **Unlock workspace**. Enter the admin token, add a channel, and configure its accounts. In **API keys**, generate a key for that channel and give it to the agent.

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection string for application records and sessions. |
| ADMIN_TOKEN | Random administrator secret of at least 24 characters. Generate a random 32-byte hex string. |
| ENCRYPTION_KEY | Separate, permanent 64-character hex key for AES-256-GCM encryption. Back it up securely. Existing records require this key. |
| R2_ACCOUNT_ID, R2_BUCKET | Cloudflare account ID and private bucket name. |
| R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY | Bucket-scoped S3 credentials. |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Web OAuth client for the Connect YouTube flow. |
| META_CLIENT_ID, META_CONFIG_ID, META_APP_SECRET | Meta app ID, Unified Login configuration ID, and Meta app secret for Instagram connection. The app secret stays on the server for the authorization-code exchange. |
| APP_URL | Exact application origin: https://clip-relay-one.vercel.app. Used for the OAuth callback. |
| META_GRAPH_VERSION | Facebook Graph API version supported by your Meta app. Defaults to v27.0. |
| CAMPAIGN_WEBHOOK_HOSTS | Comma-separated exact HTTPS hostnames allowed to receive campaign payloads. Used only for the optional webhook integration. |

Generate ADMIN_TOKEN and ENCRYPTION_KEY independently with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Keep both in your password manager and Vercel's environment settings.

## Connect accounts

- **YouTube.** Enable YouTube Data API v3 in Google Cloud, configure the OAuth consent screen, and create a **Web application** OAuth client. Add `<APP_URL>/api/v1/oauth/youtube/callback` as an authorized redirect URI. Set `APP_URL`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` in Vercel. For local development, use `http://127.0.0.1:3000` as APP_URL and register that exact callback address. Save a channel in ClipRelay, open it, and click **Connect YouTube**. Select the Google or Brand account and grant upload and read-only channel access. ClipRelay displays the connected channel name and encrypts its refresh token in PostgreSQL. If your consent app is in Testing, add your Google account as a test user. Testing-mode grants can require frequent reconnection. [Google authorization guide](https://developers.google.com/identity/protocols/oauth2/web-server)

  Public OAuth application links: homepage `<APP_URL>/`, privacy policy `<APP_URL>/privacy.html`, and terms `<APP_URL>/terms.html`. Deletion instructions are at `<APP_URL>/data-deletion.html`. These static pages do not require authentication or JavaScript. Before requesting production verification, add the operator's public name and monitored support email to all three pages; the initial copy directs existing users to their workspace operator. Verify the production domain and make these pages accessible without deployment protection.

  These pages do not implement automated deletion or constitute Google approval. The operator must establish a working deletion process covering PostgreSQL records, R2 files, pending jobs, and configured workers, and handle revoked authorization and retention under the [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies). The current app retains uploads after publishing and has no automatic retention cleanup. Confirm that the published policies match actual operations before launch.
- **Instagram.** Create a Meta app with the Manage messaging & content on Instagram use case and a Facebook Login for Business configuration compatible with Instagram Login. Set the configuration's Redirect URL to the exact value `<APP_URL>/api/v1/oauth/instagram/callback`, including the scheme, host, and path. If `APP_URL` uses an ngrok address, update Meta's Redirect URL whenever that address changes. Set `META_CLIENT_ID`, `META_CONFIG_ID`, and `META_APP_SECRET` in the server environment. Save a channel and click **Connect Instagram**. The callback exchanges the code for a business integration system user token and selects a shared Instagram professional account. The Meta app secret is required for this server-side exchange; use the Meta app secret, not an Instagram app secret. Configure the `instagram_content_publish` permission in the login configuration before publishing. [Meta Unified Login guide](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started)
- **R2 folders.** The first upload for a channel creates an object such as `podpulse/<campaign-name>/<video-name>.mp4`. The agent receives a 15-minute, create-only upload URL. [Cloudflare signed URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

## Run an agent upload

Set `RELAY_URL` to the deployed origin and `CHANNEL_API_KEY` to the channel key in the agent's environment. Every `/api/v1/videos` endpoint requires this channel API key; workspace admin and cron bearer tokens are not accepted for video requests. Run:

```sh
node examples/post-video.js podpulse ./highlight.mp4 "Episode highlight" "A moment from the show"
```

This publishes to all accounts configured on the channel. The script prints a request UUID before uploading. To resume an interrupted run, set `VIDEO_REQUEST_ID` to that UUID and run the same command again with the same file and metadata. Treat a UUID as permanently assigned to one clip. The app accepts MP4s up to 1 GiB for publishing.

To include another platform on an older uploaded video, open **Activity** and choose **Add target** on that platform's row. Enter its description; the existing MP4 is reused and nothing is published yet. Then use the video's **Publish** button to publish one or both added targets. A platform that already has a published link is left as is.

### Agent HTTP contract

See [API_DOCUMENTATION.md](API_DOCUMENTATION.md) for the complete endpoint reference, request/response examples, and full JSON body schemas.

Send `Authorization: Bearer <channel key>` to the ClipRelay API. For JSON bodies, send `Content-Type: application/json`.

1. `POST /api/v1/videos` with a stable UUID in `Idempotency-Key` and a JSON body such as `{"channel":"podpulse","title":"Episode highlight","youtubeDescription":"YouTube description","instagramDescription":"Instagram description","campaignName":"summer-campaign","videoFileName":"clip.mp4","thumbnailFileName":"cover.jpg","platforms":["youtube","instagram"]}`. The response includes `id`, `objectKey`, `uploadUrl`, `headers`, and `platforms`.
2. `PUT` the raw MP4 bytes to `uploadUrl` with exactly the returned upload headers. Omit the ClipRelay bearer token. A 412 on retry means an object already exists for that request.
3. For each requested platform, call `POST /api/v1/videos/{id}/publish/{platform}` repeatedly. Send an empty JSON object. One call advances one step, including up to 8 MiB of a YouTube resumable upload. Wait 10 seconds between steps and back off on transient failures. The example drives these steps automatically.
4. `GET /api/v1/videos/{id}` returns per-platform state, errors, and post URLs. Terminal successes are **Delivered**, **Published**, and **Awaiting submission**. For browser campaigns, **Awaiting submission** hands the post to the Playwright worker. **Check submission** requires checking the campaign receipt in Activity. If an Instagram publish response is lost, verify the published Reel and attach its permalink in Activity before continuing. The dashboard also allows advancing a step manually.

## Content Rewards browser submission

Create each reward account in the dashboard, assign channels, connect YouTube, and select campaign URLs. In the standalone worker, configure `REWARD_ACCOUNT_IDS` and sign in with `npm run login -- <account-id>`. Each account retains its own persistent Chrome profile. Channel ownership remains permanent.

After publication the API sends the link to the worker. It checks the authoritative job, submits only pending campaigns and reports results. If a submission outcome is uncertain, inspect Content Rewards and use Activity → Resolve. Delivered means submission received, not campaign approval or payment.

See [worker setup](home-worker/README.md) for IP connectivity, commands and migration.

## Alternative webhook integration

In the channel settings, supply a campaign ID, a provider-compatible submission webhook (or your adapter URL), and an optional bearer token. Add the receiver's hostname to the allowlist. These settings are captured for each new video. ClipRelay sends one JSON POST per published platform:

```json
{"submission_id":"<video-id>-instagram","campaign_id":"campaign-123","channel":"podpulse","platform":"instagram","post_url":"https://www.instagram.com/reel/example/","video_id":"<video-id>"}
```

The receiver must deduplicate by the `Idempotency-Key` header or `submission_id`, submit using the rewards provider's authorized mechanism, and return a 2xx response after accepting the submission. On failure the job retains its social link for retry. **Delivered** records the receiver's acceptance. Campaign approval and payout are tracked by the rewards provider. A provider that requires a different schema needs an adapter. A campaign landing-page URL alone cannot receive these API submissions.

## Video and thumbnail uploads

Create one job per video with the same saved `Idempotency-Key` UUID on every retry:

```json
{
  "channel": "podpulse",
  "title": "Episode highlight",
  "instagramDescription": "Watch this highlight! #clips",
  "youtubeDescription": "An extended description for YouTube.",
  "campaignName": "summer-campaign",
  "videoFileName": "clip-001.mp4",
  "thumbnailFileName": "clip-001-cover.jpg",
  "platforms": ["youtube"]
}
```

Send this to `POST /api/v1/videos`. `channel` is the channel's stable folder slug. `campaignName` selects a named campaign saved on the channel and also supplies the R2 campaign folder. The API resolves the URL automatically; uploads cannot send `campaignUrl` or `campaignUrls`. Names are matched case-insensitively, and the saved spelling is used for the folder. Unknown names are rejected. Folder and filenames must not contain slashes or `..`. Use unique filenames per channel/campaign. A conflicting job gets HTTP 409 rather than reusing another video's files.

The response contains `id` (existing job/request UUID), `uploadId` (UUID generated by PostgreSQL), `objectKey`, `uploadUrl`, `headers`, and an optional `thumbnail` object with its own `objectKey`, `uploadUrl`, and `headers`. PUT the MP4 and JPG separately to their signed R2 URLs with exactly the returned headers. Do not send the channel bearer token to R2.

Files are stored as `podpulse/summer-campaign/clip-001.mp4` and `podpulse/summer-campaign/clip-001-cover.jpg`. Both URLs are create-only and expire after 15 minutes; repeat the creation request with the same key and metadata to refresh them. Thumbnail storage is supported here; automatic assignment as a YouTube custom thumbnail is not part of this upload operation.

After PUTs, call `POST /api/v1/videos/{id}/upload-complete` with `{}`. The API checks R2 object metadata and stores per-file presence, byte sizes and validity in `cliprelay_uploads`. Overall status is `pending`, `partial`, `invalid`, or `uploaded`. It marks uploaded only when all requested assets exist with the expected content type and valid size (MP4 up to 1 GiB, JPG up to 10 MiB). A completion call is required after direct R2 upload; R2 does not automatically update PostgreSQL. Publishing also verifies uploads before beginning. An R2/network error does not mark the upload successful.

Read the persistent log with `GET /api/v1/uploads/{uploadId}` or `GET /api/v1/videos/{id}/upload-log`, using the channel key. The pending row exists before uploading so interrupted uploads remain traceable. Existing videos keep their old paths and IDs; old records are not backfilled. For video-only calls without filenames, new jobs use a campaign folder and a UUID filename.

Run `npm run db:setup` to add the upload-log table before restarting the API. The example agent supports `CAMPAIGN_NAME` and `THUMBNAIL_FILE` environment variables, uploads both files, verifies completion, then publishes. Keep `VIDEO_REQUEST_ID` unchanged on retries.

`youtubeDescription` (up to 5,000 characters), `instagramDescription` (up to 2,200 characters), `campaignName` (up to 150 characters), `videoFileName` (must end in `.mp4`), and `thumbnailFileName` (must end in `.jpg`) are all strictly required for creating video jobs via `POST /api/v1/videos`. The example agent (`examples/post-video.js`) reads them via CLI arguments and environment variables (`CAMPAIGN_NAME`, `THUMBNAIL_FILE`, `INSTAGRAM_DESCRIPTION`, `YOUTUBE_DESCRIPTION`).

New videos select one configured campaign using `campaignName`. The request cannot include `campaignUrl` or `campaignUrls`; the selected campaign's URL is returned by the API. Existing multi-campaign jobs remain readable and resumable.

Channel create/edit requests accept named campaigns:

```json
{"campaigns":[{"name":"summer-campaign","url":"https://contentrewards.com/c/campaigns/summer"}]}
```

Channel settings provide Add campaign and Remove campaign controls with separate name and URL inputs. Names and URLs must each be unique within a channel. Existing URL-only configurations are presented with names derived from their URL slugs and can be renamed. Every campaign has a stable ID. Unpublished jobs use that ID to resolve the current URL; completed social posts and campaign submissions keep the URL they used. Removing a campaign deactivates it so existing jobs retain their reference, but unpublished jobs cannot publish until the campaign is restored.

Reward accounts store `platform` in a dedicated column. Channels have an internal UUID primary key, a unique slug, a reward account foreign key, and separate YouTube/Instagram account ID columns. Campaigns reference `channels.id` through `channel_id`. Jobs store only `campaign_id` for ownership; channel and reward account are derived by joining through the campaign. There is no reward bindings table. Channel campaign lists are assembled from `cliprelay_campaigns` for the API. Legacy webhook or multi-campaign jobs receive an inactive campaign reference with a nullable URL to retain their channel relationship and existing routing history. Other application records remain in `cliprelay_records`.

Run `npm run db:check`, pause publishing and worker callbacks, then run `npm run db:setup` and deploy this API version together. The migration verifies legacy reward bindings against channel ownership before deleting the old generic rows, and rolls back on a mismatch. This migration targets the original generic-record schema; earlier draft schemas in this conversation were not deployed. Keep the existing `ENCRYPTION_KEY` so credentials remain readable.

`hookText`, `caption`, and the general `description` are no longer required, stored for new jobs, or returned by the video API. Older clients may still send them; they are ignored. Publishing uses `youtubeDescription` and `instagramDescription`. Existing jobs retain their legacy caption fallback so they remain publishable.
