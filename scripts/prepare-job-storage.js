import {databasePool} from '../lib/database.js';

const pool=databasePool();
const client=await pool.connect();
try{
  await client.query('BEGIN');
  await client.query('ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS job_metadata jsonb');
  await client.query('ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS upload_id uuid REFERENCES cliprelay_uploads(id) ON DELETE RESTRICT');
  await client.query('ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS youtube_publish_state jsonb');
  await client.query('ALTER TABLE cliprelay_jobs ADD COLUMN IF NOT EXISTS instagram_publish_state jsonb');
  const {rows}=await client.query(`SELECT j.id,j.data,u.id AS matching_upload_id
    FROM cliprelay_jobs j LEFT JOIN cliprelay_uploads u ON u.request_id=j.id`);
  for(const row of rows){
    const metadata={...row.data};
    if(metadata.uploadId && metadata.uploadId!==row.matching_upload_id)throw new Error('A video upload reference does not match its upload record.');
    const states=metadata.targets || {};
    delete metadata.targets;
    delete metadata.id;
    if(row.matching_upload_id)for(const field of ['uploadId','key','thumbnailKey','campaignName','videoFileName','thumbnailFileName','instagramDescription','youtubeDescription','bytes'])delete metadata[field];
    await client.query(`UPDATE cliprelay_jobs SET upload_id=$2,job_metadata=$3::jsonb,
      youtube_publish_state=$4::jsonb,instagram_publish_state=$5::jsonb WHERE id=$1`,[
      row.id,row.matching_upload_id,JSON.stringify(metadata),
      states.youtube===undefined?null:JSON.stringify(states.youtube),
      states.instagram===undefined?null:JSON.stringify(states.instagram)
    ]);
  }
  await client.query('COMMIT');
  console.log(JSON.stringify({preparedJobs:rows.length,linkedUploads:rows.filter(row=>row.matching_upload_id).length}));
}catch(error){
  await client.query('ROLLBACK');
  console.error('Job storage preparation failed:',error.code || error.name);
  process.exitCode=1;
}finally{
  client.release();
  await pool.end();
}
