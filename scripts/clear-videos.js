import {databasePool} from '../lib/database.js';
import {listObjects,deleteObjects} from '../lib/storage.js';

const apply=process.argv.includes('--apply');
const pool=databasePool();
try{
  const counts=(await pool.query(`SELECT
    (SELECT count(*)::int FROM cliprelay_jobs) AS jobs,
    (SELECT count(*)::int FROM cliprelay_uploads) AS uploads,
    (SELECT count(*)::int FROM cliprelay_records WHERE kind='jobs') AS legacy_jobs`)).rows[0];
  const objects=await listObjects();
  const media=objects.filter(item=>/\.(?:mp4|jpe?g)$/i.test(item.key));
  console.log(JSON.stringify({mode:apply?'apply':'preview',...counts,mediaObjects:media.length,mediaBytes:media.reduce((sum,item)=>sum+item.bytes,0)}));
  if(!apply)process.exitCode=0;
  else{
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('DELETE FROM cliprelay_jobs');
      await client.query('DELETE FROM cliprelay_uploads');
      await client.query("DELETE FROM cliprelay_records WHERE kind='jobs'");
      await client.query('COMMIT');
    }catch(error){await client.query('ROLLBACK');throw error;}
    finally{client.release();}
    const result=await deleteObjects(media.map(item=>item.key));
    console.log(JSON.stringify({deletedMediaObjects:result.deleted.length,errors:result.errors}));
    if(result.errors.length)process.exitCode=1;
  }
}catch(error){
  console.error('Video cleanup failed:',error.code || error.name);
  process.exitCode=1;
}finally{await pool.end();}
