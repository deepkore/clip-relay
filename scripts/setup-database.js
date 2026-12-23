import { databasePool, schema, migrateEntityRecords, migrateJobStorage, migrateRewardAccountStorage } from '../lib/database.js';

let pool,client;
try{
  pool=databasePool();
  client=await pool.connect();
  await client.query('BEGIN');
  await client.query(schema);
  if(!process.argv.includes('--schema-only')){
    await migrateRewardAccountStorage(client);
    await migrateEntityRecords(client);
    await migrateJobStorage(client);
  }
  await client.query('COMMIT');
  console.log('PostgreSQL schema is ready.');
}catch(error){
  if(client)await client.query('ROLLBACK');
  console.error('Database setup failed:',error.code || error.name);
  process.exitCode=1;
}finally{
  client?.release();
  if(pool)await pool.end();
}
