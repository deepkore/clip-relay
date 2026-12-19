# Graph Report - ClippingPostingSoftware  (2026-12-19)

## Corpus Check
- 43 files · ~19,064 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 261 nodes · 760 edges · 10 communities (9 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 5 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `83c9e4e5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- instagram-oauth.js
- app.js
- relay.test.js
- package.json
- fail
- fail
- database.js
- auth.js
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
9. `cronRoute()` - 13 edges
10. `esc()` - 13 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `finishInstagram()`  [EXTRACTED]
  api/relay.js → lib/instagram-oauth.js
- `run()` --calls--> `workerRequest()`  [EXTRACTED]
  api/relay.js → lib/home-worker.js
- `run()` --calls--> `verifyWebhook()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `workerPayload()`  [EXTRACTED]
  api/relay.js → lib/worker-protocol.js
- `run()` --calls--> `fail()`  [EXTRACTED]
  api/relay.js → lib/storage.js

## Import Cycles
- None detected.

## Communities (10 total, 1 thin omitted)

### Community 1 - "instagram-oauth.js"
Cohesion: 0.54
Nodes (7): config(), cookie(), digest(), finishInstagram(), metaJson(), safeErrorMessage(), startInstagram()

### Community 2 - "app.js"
Cohesion: 0.13
Nodes (37): activityChannel(), api(), campaignRow(), cards(), channels, connect(), edit(), editReward() (+29 more)

### Community 3 - "relay.test.js"
Cohesion: 0.08
Nodes (22): sendHomeWebhook(), activeWorkerTunnel(), assertWorkerLease(), tunnelOrigin(), workerRecord(), workerRequest(), formatter, publishDay() (+14 more)

### Community 4 - "package.json"
Cohesion: 0.08
Nodes (32): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), dependencies, @aws-sdk/client-s3@^3.1163.0 (+24 more)

### Community 5 - "fail"
Cohesion: 0.22
Nodes (17): advance(), checked(), instagram(), validateEndpoint(), inspectShorts(), shortsMetadata(), downloadURL(), fail() (+9 more)

### Community 6 - "fail"
Cohesion: 0.18
Nodes (38): handler(), run(), campaignName(), channelCampaigns(), normalizeCampaigns(), campaignPage(), publicWorkerAccount(), channelRoute() (+30 more)

### Community 7 - "database.js"
Cohesion: 0.10
Nodes (14): files, [channel, file, thumbnailFileArg, campaignNameArg, title], createUploadLog(), databasePool(), error(), listRecords(), readRecord(), readUploadLog() (+6 more)

### Community 8 - "auth.js"
Cohesion: 0.47
Nodes (7): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom()

### Community 10 - "vercel.json"
Cohesion: 0.11
Nodes (18): maxDuration, framework, functions, api/relay.js, headers, outputDirectory, path, requestMethod (+10 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createPublisher()` connect `relay.test.js` to `app.js`?**
  _High betweenness centrality (0.121) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13360323886639677 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `auth.js`, `instagram-oauth.js`, `relay.test.js`, `fail`?**
  _High betweenness centrality (0.078) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07822410147991543 - nodes in this community are weakly interconnected._
- **Why does `google-auth-library` connect `package.json` to `relay.test.js`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07899159663865546 - nodes in this community are weakly interconnected._