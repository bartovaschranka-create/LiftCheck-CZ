const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const {chromium}=require(path.join(process.env.CODEX_NODE_MODULES,'playwright'));
const root=path.resolve(__dirname,'..'),origin='https://quota.liftcheck.test';
(async()=>{const browser=await chromium.launch({executablePath:process.env.LIFTCHECK_BROWSER});try{
const c=await browser.newContext({serviceWorkers:'block'});await c.route('**/*',route=>{const u=new URL(route.request().url()),file=path.resolve(root,'.'+u.pathname);return u.origin===origin&&file.startsWith(root+path.sep)&&fs.existsSync(file)?route.fulfill({path:file}):route.abort();});
await c.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(['revize_zz_local','liftcontrol_audit_local'].includes(key))throw new DOMException('Full','QuotaExceededError');return original.call(this,key,value);};});
const p=await c.newPage();p.setDefaultNavigationTimeout(10000);p.on('pageerror',e=>console.log('PAGE ERROR',e.message));await p.goto(origin+'/index.html');
const first=await p.evaluate(async()=>{
firebaseAvailable=false;schedulePendingSyncBatch=()=>{};auditData=[];revizeData=[];
const rows=Array.from({length:40},(_,i)=>({id:'rz-'+i,vyrobni_cislo:'SERIAL-'+i,checks:{A_scissor:'NE'},photos:{front:{dataUrl:'data:image/png;base64,AA=='}}}));
mergeAndNormalizeRevizeRows(rows);await revizeCloudCacheQueue;
const revisions=await readRevizeDurableBackup();
const historical=Array.from({length:35},(_,i)=>({id:'audit-'+i,serial:'SERIAL-'+i,createdAt:'2026-01-01',before:{note:'original'},after:{note:'new'}}));
auditData=historical;await persistAuditRowsDurably(historical);await logAuditAction('update','revize_zz',{id:'edited',serial:'SERIAL-1'},'Tester','offline',{id:'edited',note:'before'});
return {revisions:revisions.length,photo:revisions[0].photos.front.dataUrl,audit:auditData.length,unsaved:unsavedAuditEntries.size};
});assert.deepEqual(first,{revisions:40,photo:'data:image/png;base64,AA==',audit:36,unsaved:0});
await p.reload();await p.waitForFunction(()=>auditData.some(r=>r.entityId==='edited')&&revizeData.some(r=>r.id==='rz-39'),null,{timeout:10000});await p.evaluate(()=>revizeCloudCacheQueue);
await p.evaluate(async()=>{mergeAndNormalizeRevizeRows([]);await revizeCloudCacheQueue;});
const restored=await p.evaluate(async()=>({durable:(await readRevizeDurableBackup()).filter(r=>r.id.startsWith('rz-')).length,revisions:revizeData.filter(r=>r.id.startsWith('rz-')).length,audit:auditData.filter(r=>r.id.startsWith('audit-')).length,pending:auditData.some(r=>r.entityId==='edited'&&r.auditPending),answer:revizeData.find(r=>r.id==='rz-1').checks.A_scissor}));assert.deepEqual(restored,{durable:40,revisions:40,audit:35,pending:true,answer:'NE'});
const failed=await p.evaluate(async()=>{openRevizeDurableDb=async()=>{throw Error('Disk unavailable');};return (await persistAuditRowsDurably(auditData)).ok;});assert.equal(failed,false);
console.log('cloud-cache-quota: 40 revisions + 36 audit entries, photos, negative answers and pending audit survive reload with localStorage full; both-storage failure remains explicit');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
