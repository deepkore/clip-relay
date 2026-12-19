# Graph Report - ClippingPostingSoftware  (2026-12-19)

## Corpus Check
- 46 files · ~21,717 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 292 nodes · 854 edges · 13 communities (11 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 6 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ee92c63b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- reward-profiles.test.js
- channel-logo.js
- app.js
- relay.test.js
- package.json
- storage.js
- fail
- database.js
- auth.js
- campaignPage
- vercel.json
- oauth-complete.js
- instagram-oauth.js

## God Nodes (most connected - your core abstractions)
1. `fail()` - 47 edges
2. `run()` - 29 edges
3. `read()` - 25 edges
4. `videoRoute()` - 22 edges
5. `save()` - 22 edges
6. `cronRoute()` - 19 edges
7. `channelRoute()` - 19 edges
8. `createVideo()` - 16 edges
9. `render()` - 14 edges
10. `esc()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `verifyWebhook()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `workerPayload()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `cronRoute()`  [EXTRACTED]
  api/relay.js → lib/relay/cron.js
- `run()` --calls--> `checkBrowserRequest()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `login()`  [EXTRACTED]
  api/relay.js → lib/auth.js

## Import Cycles
- None detected.

## Communities (13 total, 2 thin omitted)

### Community 1 - "channel-logo.js"
Cohesion: 0.19
Nodes (11): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), inspectShorts(), shortsMetadata() (+3 more)

### Community 2 - "app.js"
Cohesion: 0.12
Nodes (39): activityChannel(), api(), campaignRow(), cards(), channels, connect(), edit(), editReward() (+31 more)

### Community 3 - "relay.test.js"
Cohesion: 0.11
Nodes (11): verifyWebhook(), webhookSignature(), workerPayload(), png, records, records, call(), channelKeys (+3 more)

### Community 4 - "package.json"
Cohesion: 0.09
Nodes (27): dependencies, @aws-sdk/client-s3@^3.1163.0, @aws-sdk/s3-request-presigner@^3.1163.0, google-auth-library@^11.3.4, googleapis@^190.0.0, mp4box@^2.5.0, pg@^8.23.1, devDependencies (+19 more)

### Community 5 - "storage.js"
Cohesion: 0.19
Nodes (21): campaignName(), advance(), checked(), formatter, previousMonthDay(), publishDay(), publishTimezone, instagram() (+13 more)

### Community 6 - "fail"
Cohesion: 0.18
Nodes (42): handler(), run(), channelCampaigns(), normalizeCampaigns(), resolveJobCampaign(), sendHomeWebhook(), activeWorkerTunnel(), assertWorkerLease() (+34 more)

### Community 7 - "database.js"
Cohesion: 0.14
Nodes (25): campaignFields, campaignForJob(), channelData(), createUploadLog(), databasePool(), entityRecord(), entityStores, error() (+17 more)

### Community 8 - "auth.js"
Cohesion: 0.47
Nodes (7): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom()

### Community 9 - "campaignPage"
Cohesion: 0.67
Nodes (3): campaignAvailability(), campaignPage(), requireCampaignsAvailable()

### Community 10 - "vercel.json"
Cohesion: 0.08
Nodes (23): maxDuration, path, requestMethod, schedule, timezone, framework, functions, api/relay.js (+15 more)

### Community 12 - "instagram-oauth.js"
Cohesion: 0.54
Nodes (7): config(), cookie(), digest(), finishInstagram(), metaJson(), safeErrorMessage(), startInstagram()

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createPublisher()` connect `app.js` to `relay.test.js`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11517165005537099 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `auth.js`, `channel-logo.js`, `instagram-oauth.js`, `storage.js`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.11375661375661375 - nodes in this community are weakly interconnected._
- **Why does `google-auth-library` connect `package.json` to `channel-logo.js`, `relay.test.js`?**
  _High betweenness centrality (0.034) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.08994708994708994 - nodes in this community are weakly interconnected._