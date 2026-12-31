import * as database from './database.js';
import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand, ListObjectsV2Command, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const fail = (status, message) => Object.assign(new Error(message), {status});
const env = process.env;
export const ready = () => Boolean(env.ADMIN_TOKEN?.length >= 24 && /^[a-f0-9]{64}$/i.test(env.ENCRYPTION_KEY || '') && ['DATABASE_URL','R2_ACCOUNT_ID','R2_BUCKET','R2_ACCESS_KEY_ID','R2_SECRET_ACCESS_KEY'].every(k => env[k]?.trim()));
let client;
function s3() {
  return client ||= new S3Client({region:'auto', endpoint:'https://' + env.R2_ACCOUNT_ID + '.r2.cloudflarestorage.com', forcePathStyle:true, requestChecksumCalculation:'WHEN_REQUIRED', credentials:{accessKeyId:env.R2_ACCESS_KEY_ID,secretAccessKey:env.R2_SECRET_ACCESS_KEY}});
}
const params = Key => ({Bucket:env.R2_BUCKET, Key});
// Application records are stored only in PostgreSQL.
export const read = name => database.readRecord(name);
export const save = (name,value,tag) => database.saveRecord(name,value,tag);
export const remove = name => database.deleteRecord(name);
export const list = prefix => database.listRecords(prefix);
export const createUploadLog = input => database.createUploadLog(input);
export const updateUploadLog = (id,status,assets) => database.updateUploadLog(id,status,assets);
export const readUploadLog = id => database.readUploadLog(id);
export const listSchedules = () => database.listSchedules();
export const startScheduleRun = (id,executionId) => database.startScheduleRun(id,executionId);
export const finishScheduleRun = (id,status,result) => database.finishScheduleRun(id,status,result);

export async function uploadURL(key,contentType='video/mp4') {
  return getSignedUrl(s3(),new PutObjectCommand({...params(key),ContentType:contentType,IfNoneMatch:'*'}),{expiresIn:900,signableHeaders:new Set(['content-type','if-none-match'])});
}
export async function objectInfo(key){
  try{const r=await s3().send(new HeadObjectCommand(params(key)));return {bytes:r.ContentLength,contentType:r.ContentType};}
  catch(e){if(e.$metadata?.httpStatusCode===404)return null;throw e;}
}
export const downloadURL = key => getSignedUrl(s3(),new GetObjectCommand(params(key)),{expiresIn:7200});
export async function listObjects(prefix){
  const items=[];
  let token;
  do{
    const r=await s3().send(new ListObjectsV2Command({Bucket:env.R2_BUCKET,...(prefix?{Prefix:prefix}:{}),...(token?{ContinuationToken:token}:{})}));
    for(const item of r.Contents || []){
      if(item.Key && item.LastModified)items.push({key:item.Key,lastModified:item.LastModified,bytes:item.Size ?? 0});
    }
    token=r.IsTruncated?r.NextContinuationToken:undefined;
  }while(token);
  return items;
}
export async function deleteObjects(keys){
  const deleted=[],errors=[];
  for(let i=0;i<keys.length;i+=1000){
    const chunk=keys.slice(i,i+1000);
    const r=await s3().send(new DeleteObjectsCommand({Bucket:env.R2_BUCKET,Delete:{Objects:chunk.map(Key=>({Key})),Quiet:false}}));
    for(const item of r.Deleted || [])if(item.Key)deleted.push(item.Key);
    for(const err of r.Errors || [])errors.push({key:err.Key,code:err.Code,message:err.Message});
  }
  return {deleted,errors};
}
