import {databasePool} from '../lib/database.js';

const pool=databasePool();
try{
  const {rows}=await pool.query(`
    SELECT
      (SELECT count(*) FROM cliprelay_records WHERE kind='rewardAccounts') AS reward_accounts,
      (SELECT count(*) FROM cliprelay_records WHERE kind='rewardBindings') AS reward_bindings,
      (SELECT count(*) FROM cliprelay_records WHERE kind='channels') AS channels,
      (SELECT count(*) FROM cliprelay_records WHERE kind='jobs') AS jobs,
      (SELECT count(*) FROM cliprelay_records j WHERE j.kind='jobs' AND NOT EXISTS
        (SELECT 1 FROM cliprelay_records c WHERE c.name='channels/' || (j.data->>'channel'))) AS jobs_missing_channel,
      (SELECT count(*) FROM cliprelay_records j WHERE j.kind='jobs' AND NULLIF(j.data->>'rewardAccountId','') IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM cliprelay_records a WHERE a.name='rewardAccounts/' || (j.data->>'rewardAccountId'))) AS jobs_missing_reward_account,
      (SELECT count(*) FROM cliprelay_records c WHERE c.kind='channels' AND NULLIF(c.data->>'rewardAccountId','') IS NOT NULL AND NOT EXISTS
        (SELECT 1 FROM cliprelay_records a WHERE a.name='rewardAccounts/' || (c.data->>'rewardAccountId'))) AS channels_missing_reward_account,
      (SELECT count(*) FROM cliprelay_records b WHERE b.kind='rewardBindings' AND NOT EXISTS
        (SELECT 1 FROM cliprelay_records a WHERE a.name='rewardAccounts/' || (b.data->>'rewardAccountId'))) AS bindings_missing_reward_account,
      (SELECT count(*) FROM cliprelay_records b WHERE b.kind='rewardBindings' AND NOT EXISTS
        (SELECT 1 FROM cliprelay_records c WHERE c.kind='channels' AND c.data->>'youtubeChannelId'=b.data->>'channelId' AND c.data->>'rewardAccountId'=b.data->>'rewardAccountId')) AS bindings_without_matching_channel,
      (SELECT count(*) FROM cliprelay_records j WHERE j.kind='jobs' AND split_part(j.name,'/',2) !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$') AS jobs_invalid_id
  `);
  console.log(JSON.stringify(rows[0],null,2));
}finally{
  await pool.end();
}
