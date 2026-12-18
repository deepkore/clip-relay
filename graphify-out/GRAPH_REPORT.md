# Graph Report - ClippingPostingSoftware  (2026-12-18)

## Corpus Check
- 37 files · ~17,004 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 238 nodes · 616 edges · 10 communities (9 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `dfb27f05`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- home-worker.js
- relay.js
- app.js
- relay.test.js
- package.json
- fail
- read
- database.js
- vercel.json
- oauth-complete.js

## God Nodes (most connected - your core abstractions)
1. `run()` - 42 edges
2. `fail()` - 37 edges
3. `read()` - 19 edges
4. `save()` - 19 edges
5. `render()` - 14 edges
6. `esc()` - 13 edges
7. `finishYouTube()` - 11 edges
8. `edit()` - 10 edges
9. `finishInstagram()` - 10 edges
10. `startInstagram()` - 10 edges

## Surprising Connections (you probably didn't know these)
- `string()` --calls--> `fail()`  [EXTRACTED]
  api/relay.js → lib/storage.js
- `normalizeUrls()` --calls--> `fail()`  [EXTRACTED]
  api/relay.js → lib/storage.js
- `run()` --calls--> `normalizeCampaigns()`  [EXTRACTED]
  api/relay.js → lib/campaigns.js
- `run()` --calls--> `channelLogo()`  [EXTRACTED]
  api/relay.js → lib/channel-logo.js
- `run()` --calls--> `sendHomeWebhook()`  [EXTRACTED]
  api/relay.js → lib/home-webhook.js

## Import Cycles
- None detected.

## Communities (10 total, 1 thin omitted)

### Community 0 - "home-worker.js"
Cohesion: 0.62
Nodes (6): activeWorkerTunnel(), assertWorkerLease(), publicWorkerAccount(), tunnelOrigin(), workerRecord(), workerRequest()

### Community 1 - "relay.js"
Cohesion: 0.16
Nodes (21): campaignList(), handler(), normalizeUrls(), platforms, publicChannel(), publicJob(), run(), same() (+13 more)

### Community 2 - "app.js"
Cohesion: 0.12
Nodes (36): activityChannel(), api(), campaignRow(), cards(), channels, connect(), edit(), editReward() (+28 more)

### Community 3 - "relay.test.js"
Cohesion: 0.12
Nodes (8): sendHomeWebhook(), verifyWebhook(), webhookSignature(), workerPayload(), png, records, records, call()

### Community 4 - "package.json"
Cohesion: 0.08
Nodes (32): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), dependencies, @aws-sdk/client-s3@^3.1163.0 (+24 more)

### Community 5 - "fail"
Cohesion: 0.17
Nodes (21): campaignName(), normalizeCampaigns(), updateUploadLog(), advance(), checked(), instagram(), validateEndpoint(), inspectShorts() (+13 more)

### Community 6 - "read"
Cohesion: 0.17
Nodes (19): config(), cookie(), digest(), finishInstagram(), startInstagram(), bindYouTube(), rewardAccount(), read() (+11 more)

### Community 7 - "database.js"
Cohesion: 0.15
Nodes (16): [channel, file, thumbnailFileArg, campaignNameArg, title], createUploadLog(), databasePool(), error(), listRecords(), readRecord(), readUploadLog(), saveRecord() (+8 more)

### Community 10 - "vercel.json"
Cohesion: 0.12
Nodes (16): maxDuration, framework, functions, api/relay.js, headers, outputDirectory, path, requestMethod (+8 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createPublisher()` connect `app.js` to `relay.test.js`?**
  _High betweenness centrality (0.123) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `run()` (e.g. with `publicChannel()` and `publicJob()`) actually correct?**
  _`run()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12307692307692308 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `home-worker.js`, `relay.js`, `read`?**
  _High betweenness centrality (0.056) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12307692307692308 - nodes in this community are weakly interconnected._
- **Why does `google-auth-library` connect `package.json` to `relay.test.js`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07899159663865546 - nodes in this community are weakly interconnected._