import { databasePool, schema, migrateEntityRecords } from '../lib/database.js';

let pool,client;
try{
  pool=databasePool();
  client=await pool.connect();
  await client.query('BEGIN');
  await client.query(schema);
  await migrateEntityRecords(client);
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
