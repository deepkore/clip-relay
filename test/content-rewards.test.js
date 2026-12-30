import {test} from 'node:test';
import assert from 'node:assert/strict';
import {campaignAvailability,requireCampaignsAvailable} from '../lib/content-rewards.js';

const campaign='https://contentrewards.com/c/campaigns/test-campaign';
const page=(status,budget,spent)=>String.raw`\"id\":\"test-campaign\",\"budgetCents\":${budget},\"metrics\":{\"budgetSpentCents\":${spent}},\"status\":\"${status}\"`;

test('campaign availability reads status and remaining budget from the matching public record',()=>{
  assert.deepEqual(campaignAvailability(page('active',10000,4500),campaign),{status:'active',budgetCents:10000,spentCents:4500,remainingCents:5500});
  assert.deepEqual(campaignAvailability(page('paused',10000,10000),campaign),{status:'paused',budgetCents:10000,spentCents:10000,remainingCents:0});
  assert.equal(campaignAvailability(page('active',10000,4500),'https://contentrewards.com/c/campaigns/another'),null);
  assert.equal(campaignAvailability('sign in to view this campaign',campaign),null);
});

test('pre-publish check blocks paused, exhausted, and unverifiable campaigns',async t=>{
  let html=page('paused',10000,10000);
  t.mock.method(globalThis,'fetch',async()=>new Response(html,{headers:{'Content-Type':'text/html'}}));
  await assert.rejects(requireCampaignsAvailable([campaign]),error=>error.status===409 && /out of budget/.test(error.message));
  html=page('active',10000,10000);
  await assert.rejects(requireCampaignsAvailable([campaign]),error=>error.status===409);
  html='unexpected page';
  await assert.rejects(requireCampaignsAvailable([campaign]),error=>error.status===503);
  html=page('active',10000,4500);
  await assert.doesNotReject(requireCampaignsAvailable([campaign]));
});
