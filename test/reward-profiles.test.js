import {test} from 'node:test';
import assert from 'node:assert/strict';
import {profilePath,hasBrowserProfile} from '../home-worker/content-rewards.js';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

test('profile detection requires saved browser preferences for the specific account',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'relay-profiles-'));
 const previous=process.env.CONTENT_REWARDS_PROFILES_DIR;
 process.env.CONTENT_REWARDS_PROFILES_DIR=directory;
 try{
  assert.equal(await hasBrowserProfile('account-a@gmail.com'),false);
  await mkdir(join(profilePath('account-a@gmail.com'),'Default'),{recursive:true});
  assert.equal(await hasBrowserProfile('account-a@gmail.com'),false);
  await writeFile(join(profilePath('account-a@gmail.com'),'Default','Preferences'),'{}');
  assert.equal(await hasBrowserProfile('account-a@gmail.com'),true);
  assert.equal(await hasBrowserProfile('account-b@gmail.com'),false);
 }finally{
  if(previous===undefined)delete process.env.CONTENT_REWARDS_PROFILES_DIR;else process.env.CONTENT_REWARDS_PROFILES_DIR=previous;
  await rm(directory,{recursive:true,force:true});
 }
});
test('reward accounts have isolated profiles and cannot escape their profile directory',()=>{
 assert.notEqual(profilePath('creator@gmail.com'),profilePath('other@gmail.com'));
 assert.ok(profilePath('creator@gmail.com').endsWith('creator@gmail.com'));
 assert.equal(profilePath('creator@gmail.com'),profilePath('creator@gmail.com'));
 for(const id of [undefined,'account-a','creator@example.com','@gmail.com','a..b@gmail.com','../account-a@gmail.com','a/b@gmail.com','C:\\profile'])assert.throws(()=>profilePath(id));
});
