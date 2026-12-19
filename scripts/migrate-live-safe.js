import {databasePool,schema,migrateEntityRecords,listRecords} from '../lib/database.js';

const pool=databasePool(),client=await pool.connect();
const apply=process.argv.includes('--apply');
try{
  await client.query('BEGIN');
  await client.query("SET LOCAL lock_timeout='15s'");
  await client.query('LOCK TABLE cliprelay_records IN ACCESS EXCLUSIVE MODE');
  const before=(await client.query("SELECT kind,count(*)::int AS count FROM cliprelay_records WHERE kind IN ('jobs','channels','rewardAccounts') GROUP BY kind")).rows;
  if(apply){
    await client.query('CREATE SCHEMA IF NOT EXISTS cliprelay_migration_backup');
    await client.query('CREATE TABLE cliprelay_migration_backup.records_before_normalization AS TABLE cliprelay_records');
  }
  await client.query(schema);
  await migrateEntityRecords(client);
  const counts={};
  for(const {kind,count} of before){
    const rows=await listRecords(kind,client);
    if(rows.length!==count)throw new Error('Migration count mismatch: '+kind);
    counts[kind]=rows.length;
  }
  await client.query(apply?'COMMIT':'ROLLBACK');
  console.log(JSON.stringify({applied:apply,verified:counts}));
}catch(error){
  await client.query('ROLLBACK');
  console.error('Migration rolled back:',error.code || error.message);
  process.exitCode=1;
}finally{client.release();await pool.end();}
