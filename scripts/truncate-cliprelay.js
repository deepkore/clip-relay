import {databasePool,schema} from '../lib/database.js';

const tables=[
  'cliprelay_schedule_runs','cliprelay_schedules','cliprelay_jobs','cliprelay_uploads',
  'cliprelay_campaigns','cliprelay_channels','cliprelay_reward_accounts','cliprelay_records'
];
const pool=databasePool();
const client=await pool.connect();
try{
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout='15s'");
  await client.query('TRUNCATE TABLE '+tables.join(', ')+' RESTART IDENTITY');
  await client.query(schema);
  const counts=[];
  for(const table of tables){
    const {rows}=await client.query('SELECT count(*)::int AS count FROM '+table);
    counts.push({table,count:rows[0].count});
  }
  if(counts.some(row=>row.count!==(row.table==='cliprelay_schedules'?3:0)))throw new Error('Truncation verification failed.');
  await client.query('COMMIT');
  console.log(JSON.stringify({truncated:true,counts}));
}catch(error){
  await client.query('ROLLBACK');
  console.error('ClipRelay truncation failed:',error.code || error.name);
  process.exitCode=1;
}finally{
  client.release();
  await pool.end();
}
