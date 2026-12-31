# Graph Report - ClippingPostingSoftware  (2026-12-31)

## Corpus Check
- 52 files · ~25,895 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 358 nodes · 1080 edges · 10 communities (9 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `9e253963`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- channel-logo.js
- app.js
- fail
- package.json
- relay.test.js
- fail
- database.js
- auth.js
- vercel.json
- oauth-complete.js

## God Nodes (most connected - your core abstractions)
1. `fail()` - 52 edges
2. `run()` - 34 edges
3. `read()` - 28 edges
4. `save()` - 23 edges
5. `esc()` - 22 edges
6. `videoRoute()` - 22 edges
7. `channelRoute()` - 21 edges
8. `cronRoute()` - 20 edges
9. `saveRecord()` - 16 edges
10. `edit()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `run()` --indirect_call--> `publicWorkerAccount()`  [INFERRED]
  api/relay.js → lib/home-worker.js
- `run()` --calls--> `finishInstagram()`  [EXTRACTED]
  api/relay.js → lib/instagram-oauth.js
- `run()` --calls--> `workerRequest()`  [EXTRACTED]
  api/relay.js → lib/home-worker.js
- `run()` --calls--> `channelRoute()`  [EXTRACTED]
  api/relay.js → lib/relay/admin.js
- `run()` --calls--> `deleteChannelRoute()`  [EXTRACTED]
  api/relay.js → lib/relay/admin.js

## Import Cycles
- None detected.

## Communities (10 total, 1 thin omitted)

### Community 0 - "channel-logo.js"
Cohesion: 0.17
Nodes (15): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), advance(), checked() (+7 more)

### Community 2 - "app.js"
Cohesion: 0.09
Nodes (63): actionIcon(), activityChannel(), agentKeyButtons(), agentKeySectionHtml(), api(), campaignRow(), cards(), channelEntryCard() (+55 more)

### Community 3 - "fail"
Cohesion: 0.15
Nodes (39): GMAIL_ACCOUNT_ID_ERROR, gmailAccountIdPattern, isGmailAccountId(), assertChannelAccountsAvailable(), activeWorkerTunnel(), assertWorkerLease(), publicWorkerAccount(), registeredWorkerTunnel() (+31 more)

### Community 4 - "package.json"
Cohesion: 0.09
Nodes (27): dependencies, @aws-sdk/client-s3@^3.1163.0, @aws-sdk/s3-request-presigner@^3.1163.0, googleapis@^190.0.0, mp4box@^2.5.0, pg@^8.23.1, devDependencies, playwright@^1.65.0 (+19 more)

### Community 5 - "relay.test.js"
Cohesion: 0.05
Nodes (22): files, [channel, file, thumbnailFileArg, campaignNameArg, title], formatter, previousMonthDay(), publishDay(), publishTimezone, verifyWebhook(), webhookSignature() (+14 more)

### Community 6 - "fail"
Cohesion: 0.13
Nodes (43): handler(), run(), CAMPAIGN_PLATFORMS, campaignName(), channelCampaigns(), inferCampaignPlatform(), normalizeCampaigns(), resolveJobCampaign() (+35 more)

### Community 7 - "database.js"
Cohesion: 0.10
Nodes (38): campaignFields, campaignForJob(), channelData(), createUploadLog(), databasePool(), deleteChannelUploads(), deleteRecord(), entityRecord() (+30 more)

### Community 8 - "auth.js"
Cohesion: 0.44
Nodes (8): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom(), save()

### Community 10 - "vercel.json"
Cohesion: 0.08
Nodes (23): maxDuration, path, requestMethod, schedule, timezone, framework, functions, api/relay.js (+15 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `table()` connect `app.js` to `database.js`?**
  _High betweenness centrality (0.191) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08811188811188811 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `auth.js`, `channel-logo.js`, `fail`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.0873015873015873 - nodes in this community are weakly interconnected._
- **Why does `pg` connect `package.json` to `database.js`?**
  _High betweenness centrality (0.050) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05263157894736842 - nodes in this community are weakly interconnected._