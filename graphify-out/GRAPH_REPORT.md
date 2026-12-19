# Graph Report - ClippingPostingSoftware  (2026-12-19)

## Corpus Check
- 43 files · ~18,251 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 262 nodes · 761 edges · 12 communities (10 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a8a94fa0`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- reward-profiles.test.js
- instagram-oauth.js
- app.js
- relay.test.js
- package.json
- fail
- fail
- database.js
- auth.js
- channel-logo.js
- vercel.json
- oauth-complete.js

## God Nodes (most connected - your core abstractions)
1. `fail()` - 47 edges
2. `run()` - 28 edges
3. `read()` - 26 edges
4. `save()` - 24 edges
5. `videoRoute()` - 19 edges
6. `channelRoute()` - 19 edges
7. `createVideo()` - 15 edges
8. `render()` - 14 edges
9. `esc()` - 13 edges
10. `cronRoute()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `finishInstagram()`  [EXTRACTED]
  api/relay.js → lib/instagram-oauth.js
- `run()` --calls--> `verifyWebhook()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `workerPayload()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `cronRoute()`  [EXTRACTED]
  api/relay.js → lib/relay/cron.js
- `run()` --calls--> `list()`  [EXTRACTED]
  api/relay.js → lib/storage.js

## Import Cycles
- None detected.

## Communities (12 total, 2 thin omitted)

### Community 1 - "instagram-oauth.js"
Cohesion: 0.54
Nodes (7): config(), cookie(), digest(), finishInstagram(), metaJson(), safeErrorMessage(), startInstagram()

### Community 2 - "app.js"
Cohesion: 0.13
Nodes (37): activityChannel(), api(), campaignRow(), cards(), channels, connect(), edit(), editReward() (+29 more)

### Community 3 - "relay.test.js"
Cohesion: 0.10
Nodes (13): verifyWebhook(), webhookSignature(), workerPayload(), createPublisher(), finished, png, records, records (+5 more)

### Community 4 - "package.json"
Cohesion: 0.09
Nodes (26): dependencies, @aws-sdk/client-s3@^3.1163.0, @aws-sdk/s3-request-presigner@^3.1163.0, google-auth-library@^11.3.4, googleapis@^190.0.0, mp4box@^2.5.0, pg@^8.23.1, devDependencies (+18 more)

### Community 5 - "fail"
Cohesion: 0.21
Nodes (17): sendHomeWebhook(), advance(), checked(), formatter, publishDay(), publishTimezone, instagram(), validateEndpoint() (+9 more)

### Community 6 - "fail"
Cohesion: 0.18
Nodes (42): handler(), run(), campaignName(), channelCampaigns(), normalizeCampaigns(), campaignPage(), activeWorkerTunnel(), assertWorkerLease() (+34 more)

### Community 7 - "database.js"
Cohesion: 0.24
Nodes (12): createUploadLog(), databasePool(), error(), listRecords(), readRecord(), readUploadLog(), saveRecord(), schema (+4 more)

### Community 8 - "auth.js"
Cohesion: 0.47
Nodes (7): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom()

### Community 9 - "channel-logo.js"
Cohesion: 0.19
Nodes (11): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), inspectShorts(), shortsMetadata() (+3 more)

### Community 10 - "vercel.json"
Cohesion: 0.11
Nodes (18): maxDuration, framework, functions, api/relay.js, headers, outputDirectory, path, requestMethod (+10 more)

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createPublisher()` connect `relay.test.js` to `app.js`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13360323886639677 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `auth.js`, `instagram-oauth.js`, `fail`, `channel-logo.js`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09659090909090909 - nodes in this community are weakly interconnected._
- **Why does `google-auth-library` connect `package.json` to `channel-logo.js`, `relay.test.js`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09401709401709402 - nodes in this community are weakly interconnected._