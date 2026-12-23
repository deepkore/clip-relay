import {databasePool} from '../lib/database.js';

const pool=databasePool();
const client=await pool.connect();
try{
  await client.query('BEGIN');
  await client.query('ALTER TABLE cliprelay_reward_accounts ADD COLUMN IF NOT EXISTS name text');
  const legacy=(await client.query(`SELECT 1 FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='cliprelay_reward_accounts' AND column_name='data'`)).rows.length>0;
  if(legacy)await client.query("UPDATE cliprelay_reward_accounts SET name=data->>'name' WHERE name IS NULL");
  const {rows}=await client.query("SELECT count(*)::int AS accounts,count(*) FILTER (WHERE name IS NULL OR btrim(name)='')::int AS missing_names FROM cliprelay_reward_accounts");
  if(rows[0].missing_names)throw new Error('Reward account names are missing.');
  await client.query('COMMIT');
  console.log(JSON.stringify(rows[0]));
}catch(error){
  await client.query('ROLLBACK');
  console.error('Reward name preparation failed:',error.code || error.name);
  process.exitCode=1;
}finally{
  client.release();
  await pool.end();
}
