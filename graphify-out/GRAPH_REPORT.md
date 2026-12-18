# Graph Report - ClippingPostingSoftware  (2026-12-18)

## Corpus Check
- 39 files · ~17,070 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 2, .graphify-bak 1, .example 1)

## Summary
- 245 nodes · 628 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ec4e5c75`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- reward-profiles.test.js
- relay.js
- app.js
- relay.test.js
- package.json
- channel-logo.js
- read
- database.js
- auth.js
- vercel.json
- oauth-complete.js

## God Nodes (most connected - your core abstractions)
1. `run()` - 43 edges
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
- `run()` --calls--> `checkBrowserRequest()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `login()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `logout()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `sessionFor()`  [EXTRACTED]
  api/relay.js → lib/auth.js
- `run()` --calls--> `channelLogo()`  [EXTRACTED]
  api/relay.js → lib/channel-logo.js

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "reward-profiles.test.js"
Cohesion: 0.14
Nodes (3): handler(), files, [channel, file, thumbnailFileArg, campaignNameArg, title]

### Community 1 - "relay.js"
Cohesion: 0.16
Nodes (31): campaignList(), normalizeUrls(), platforms, publicChannel(), publicJob(), run(), same(), string() (+23 more)

### Community 2 - "app.js"
Cohesion: 0.14
Nodes (34): activityChannel(), api(), campaignRow(), cards(), channels, connect(), edit(), editReward() (+26 more)

### Community 3 - "relay.test.js"
Cohesion: 0.10
Nodes (13): sendHomeWebhook(), formatter, publishDay(), publishTimezone, verifyWebhook(), webhookSignature(), workerPayload(), createPublisher() (+5 more)

### Community 4 - "package.json"
Cohesion: 0.09
Nodes (26): dependencies, @aws-sdk/client-s3@^3.1163.0, @aws-sdk/s3-request-presigner@^3.1163.0, google-auth-library@^11.3.4, googleapis@^190.0.0, mp4box@^2.5.0, pg@^8.23.1, devDependencies (+18 more)

### Community 5 - "channel-logo.js"
Cohesion: 0.19
Nodes (16): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), advance(), checked() (+8 more)

### Community 6 - "read"
Cohesion: 0.17
Nodes (19): config(), cookie(), digest(), finishInstagram(), startInstagram(), bindYouTube(), rewardAccount(), read() (+11 more)

### Community 7 - "database.js"
Cohesion: 0.24
Nodes (13): createUploadLog(), databasePool(), error(), listRecords(), readRecord(), readUploadLog(), saveRecord(), schema (+5 more)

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
  _High betweenness centrality (0.119) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `run()` (e.g. with `publicChannel()` and `publicJob()`) actually correct?**
  _`run()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `reward-profiles.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `fail()` connect `relay.js` to `auth.js`, `channel-logo.js`, `read`?**
  _High betweenness centrality (0.054) - this node is a cross-community bridge._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14444444444444443 - nodes in this community are weakly interconnected._
- **Why does `google-auth-library` connect `package.json` to `relay.test.js`, `channel-logo.js`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `relay.test.js` be split into smaller, more focused modules?**
  _Cohesion score 0.1032258064516129 - nodes in this community are weakly interconnected._