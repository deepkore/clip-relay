# Graph Report - ClippingPostingSoftware  (2026-12-30)

## Corpus Check
- 51 files · ~23,992 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 322 nodes · 941 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 7 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `353c2e6f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- fail
- fail
- app.js
- home-worker.js
- package.json
- relay.test.js
- relay.js
- database.js
- reward-profiles.test.js
- vercel.json
- oauth-complete.js

## God Nodes (most connected - your core abstractions)
1. `fail()` - 50 edges
2. `run()` - 32 edges
3. `read()` - 26 edges
4. `save()` - 23 edges
5. `videoRoute()` - 22 edges
6. `channelRoute()` - 21 edges
7. `cronRoute()` - 19 edges
8. `render()` - 15 edges
9. `createVideo()` - 15 edges
10. `saveRecord()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `run()` --calls--> `checkBrowserRequest()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `login()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `logout()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `sessionFor()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --indirect_call--> `publicWorkerAccount()`  [INFERRED]
  api/relay.js → lib/home-worker.js

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "fail"
Cohesion: 0.15
Nodes (29): campaignName(), updateUploadLog(), sendHomeWebhook(), advance(), checked(), formatter, previousMonthDay(), publishDay() (+21 more)

### Community 1 - "fail"
Cohesion: 0.17
Nodes (22): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom(), assertChannelAccountsAvailable() (+14 more)

### Community 2 - "app.js"
Cohesion: 0.12
Nodes (41): activityChannel(), api(), campaignRow(), cards(), channels, connect(), copyTimers, edit() (+33 more)

### Community 3 - "home-worker.js"
Cohesion: 0.67
Nodes (6): activeWorkerTunnel(), assertWorkerLease(), registeredWorkerTunnel(), tunnelOrigin(), workerRecord(), workerRequest()

### Community 4 - "package.json"
Cohesion: 0.07
Nodes (35): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), dependencies, @aws-sdk/client-s3@^3.1163.0 (+27 more)

### Community 5 - "relay.test.js"
Cohesion: 0.09
Nodes (14): verifyWebhook(), webhookSignature(), workerPayload(), createPublisher(), finished, png, records, readyResponse() (+6 more)

### Community 6 - "relay.js"
Cohesion: 0.16
Nodes (37): run(), channelCampaigns(), normalizeCampaigns(), resolveJobCampaign(), campaignAvailability(), campaignPage(), requireCampaignsAvailable(), finishScheduleRun() (+29 more)

### Community 7 - "database.js"
Cohesion: 0.10
Nodes (34): campaignFields, campaignForJob(), channelData(), createUploadLog(), databasePool(), entityRecord(), entityStores, error() (+26 more)

### Community 9 - "reward-profiles.test.js"
Cohesion: 0.14
Nodes (3): handler(), files, [channel, file, thumbnailFileArg, campaignNameArg, title]

### Community 10 - "vercel.json"
Cohesion: 0.08
Nodes (23): maxDuration, path, requestMethod, schedule, timezone, framework, functions, api/relay.js (+15 more)

## Knowledge Gaps
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `table()` connect `app.js` to `database.js`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `fail` be split into smaller, more focused modules?**
  _Cohesion score 0.14509246088193456 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `fail` to `fail`, `home-worker.js`, `relay.js`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1184939091915836 - nodes in this community are weakly interconnected._
- **Why does `pg` connect `package.json` to `database.js`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.07112375533428165 - nodes in this community are weakly interconnected._