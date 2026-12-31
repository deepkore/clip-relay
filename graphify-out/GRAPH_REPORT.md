# Graph Report - ClippingPostingSoftware  (2026-12-31)

## Corpus Check
- 72 files · ~34,579 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: .graphify-bak 1, .example 1, (none) 1)

## Summary
- 429 nodes · 1315 edges · 13 communities
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e7dfa63c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- channel-logo.js
- ui.js
- App.jsx
- fail
- package.json
- ref_node_assert
- auth.js
- database.js
- Workspace
- AccountChannelsDrawer.jsx
- vercel.json
- RewardsPage.jsx
- api.js

## God Nodes (most connected - your core abstractions)
1. `fail()` - 52 edges
2. `Workspace()` - 43 edges
3. `run()` - 34 edges
4. `read()` - 28 edges
5. `save()` - 23 edges
6. `videoRoute()` - 22 edges
7. `channelRoute()` - 21 edges
8. `cronRoute()` - 20 edges
9. `ChannelEditDrawer()` - 16 edges
10. `saveRecord()` - 16 edges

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

## Communities (13 total, 0 thin omitted)

### Community 0 - "channel-logo.js"
Cohesion: 0.17
Nodes (16): cachedLogo(), channelLogo(), imageData(), pending, retrieve(), youtubeClient(), advance(), checked() (+8 more)

### Community 1 - "ui.js"
Cohesion: 0.16
Nodes (21): ChannelEditDrawer(), makeInitialCampaigns(), ActionIcon(), CopyInputField(), CopySvgIcons(), KeyModal(), KeyStatusBadge(), detectCampaignPlatform() (+13 more)

### Community 2 - "App.jsx"
Cohesion: 0.15
Nodes (15): react, App(), ApiGuidePage(), Header(), Toast(), PAGES, createPublisher(), finished (+7 more)

### Community 3 - "fail"
Cohesion: 0.10
Nodes (79): run(), GMAIL_ACCOUNT_ID_ERROR, gmailAccountIdPattern, isGmailAccountId(), CAMPAIGN_PLATFORMS, campaignName(), channelCampaigns(), inferCampaignPlatform() (+71 more)

### Community 4 - "package.json"
Cohesion: 0.06
Nodes (43): handler(), port, server, dependencies, @aws-sdk/client-s3@^3.1163.0, @aws-sdk/s3-request-presigner@^3.1163.0, googleapis@^190.0.0, mp4box@^2.5.0 (+35 more)

### Community 5 - "ref_node_assert"
Cohesion: 0.06
Nodes (19): [channel, file, thumbnailFileArg, campaignNameArg, title], formatter, previousMonthDay(), publishDay(), publishTimezone, verifyWebhook(), webhookSignature(), workerPayload() (+11 more)

### Community 6 - "auth.js"
Cohesion: 0.47
Nodes (7): checkBrowserRequest(), login(), logout(), sameSecret(), sessionFor(), setCookie(), tokenFrom()

### Community 7 - "database.js"
Cohesion: 0.09
Nodes (40): campaignFields, campaignForJob(), channelData(), createUploadLog(), databasePool(), deleteChannelUploads(), deleteRecord(), entityRecord() (+32 more)

### Community 8 - "Workspace"
Cohesion: 0.09
Nodes (17): resolveHashPage(), Workspace(), handlePublish(), requestDeleteReward(), AccountChannelsDrawer(), ChannelEntryCard(), handleCopySlug(), ActivityPage() (+9 more)

### Community 9 - "AccountChannelsDrawer.jsx"
Cohesion: 0.37
Nodes (9): ActivityTable(), AddTargetControl(), ChannelLogo(), Icon(), LogoImage(), PipelineDiagram(), OverviewPage(), Sidebar() (+1 more)

### Community 10 - "vercel.json"
Cohesion: 0.08
Nodes (23): maxDuration, path, requestMethod, schedule, timezone, framework, functions, api/relay.js (+15 more)

### Community 12 - "RewardsPage.jsx"
Cohesion: 0.21
Nodes (10): handleCopyRewardCommand(), handleSubmit(), RewardAccountModal(), ClippingAccountActions(), PROFILE_TONES, RewardsPage(), clippingPlatforms(), isValidGmailId() (+2 more)

### Community 13 - "api.js"
Cohesion: 0.23
Nodes (10): SchedulesPage(), PublishDate(), StatusBadge(), TONE_CLASSES, apiRequest(), DEMO_CHANNELS, formatPublishDate(), statusTone() (+2 more)

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `App.jsx` to `ui.js`, `package.json`, `RewardsPage.jsx`, `AccountChannelsDrawer.jsx`?**
  _High betweenness centrality (0.257) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `run()` (e.g. with `publicWorkerAccount()` and `publicChannel()`) actually correct?**
  _`run()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `fail` be split into smaller, more focused modules?**
  _Cohesion score 0.09605263157894736 - nodes in this community are weakly interconnected._
- **Why does `pg` connect `package.json` to `database.js`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Should `package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.05550416281221091 - nodes in this community are weakly interconnected._
- **Why does `createPublisher()` connect `App.jsx` to `Workspace`, `ref_node_assert`?**
  _High betweenness centrality (0.088) - this node is a cross-community bridge._
- **Should `ref_node_assert` be split into smaller, more focused modules?**
  _Cohesion score 0.0636734693877551 - nodes in this community are weakly interconnected._