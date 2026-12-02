import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {onRequestGet,onRequestPost,onRequestDelete} from '../functions/api/owner/drafts.js';
function database(){const db=new DatabaseSync(':memory:');db.exec(readFileSync(new URL('../migrations/0002_owner_drafts.sql',import.meta.url),'utf8'));const prepare=sql=>({bind(...values){return statement(sql,values)},...statement(sql,[])});function statement(sql,values){return{_sql:sql,_values:values,async all(){return {results:db.prepare(sql).all(...values)}},async run(){return {meta:{changes:Number(db.prepare(sql).run(...values).changes)}}}}}return {prepare,async batch(items){db.exec('BEGIN');try{const results=[];for(const item of items)results.push(await item.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}}}
const request=(method='GET',body,extra={})=>new Request('https://quanelectrical.com/api/owner/drafts'+(method==='DELETE'?'?id=test-project':''),{method,headers:{Authorization:'Bearer test_token',Origin:'https://quanelectrical.com',...extra},...(body?{body:JSON.stringify(body)}:{})});
const project={id:'test-project',title:'Private customer draft',description:'Unpublished text',status:'draft',photos:[{src:'data:image/jpeg;base64,aGVsbG8=',caption:'Private photo'}]};

test('unauthorized visitors cannot read or save private customer drafts',async()=>{
 const DB=database();const response=await onRequestGet({env:{DB},request:new Request('https://quanelectrical.com/api/owner/drafts')});assert.equal(response.status,401);
 const write=await onRequestPost({env:{DB},request:new Request('https://quanelectrical.com/api/owner/drafts',{method:'POST',headers:{Origin:'https://attacker.example',Authorization:'Bearer test_token'},body:'{}'})});assert.equal(write.status,403);
});
test('draft text and photographs round trip through private D1 without GitHub writes',async()=>{
 const DB=database(),original=globalThis.fetch;const calls=[];globalThis.fetch=async(url,options)=>{calls.push({url,method:options.method||'GET'});return Response.json({permissions:{push:true}})};
 try {const saved=await onRequestPost({env:{DB},request:request('POST',{project})});assert.equal(saved.status,200);const record=(await saved.json()).project;assert.ok(record.draftRevision);
 const loaded=await onRequestGet({env:{DB},request:new Request('https://quanelectrical.com/api/owner/drafts?id=test-project',{headers:{Authorization:'Bearer test_token'}})});const data=await loaded.json();assert.equal(data.project.description,'Unpublished text');assert.equal(data.project.photos[0].src,'data:image/jpeg;base64,aGVsbG8=');assert.ok(calls.every(c=>c.method==='GET'&&c.url==='https://api.github.com/repos/Barnadown2024/quanelectrical'));
 }finally{globalThis.fetch=original}
});
test('stale private draft saves and deletes preserve the newer version',async()=>{
 const DB=database(),original=globalThis.fetch;globalThis.fetch=async()=>Response.json({permissions:{push:true}});
 try{const first=await (await onRequestPost({env:{DB},request:request('POST',{project})})).json();const second=await onRequestPost({env:{DB},request:request('POST',{project:{...project,title:'New revision'},expectedRevision:first.project.draftRevision})});assert.equal(second.status,200);
 const stale=await onRequestPost({env:{DB},request:request('POST',{project,expectedRevision:first.project.draftRevision})});assert.equal(stale.status,409);
 const remove=await onRequestDelete({env:{DB},request:request('DELETE',null,{'X-Draft-Revision':first.project.draftRevision})});assert.equal(remove.status,409);
 const loaded=await (await onRequestGet({env:{DB},request:new Request('https://quanelectrical.com/api/owner/drafts?id=test-project',{headers:{Authorization:'Bearer test_token'}})})).json();assert.equal(loaded.project.title,'New revision');assert.equal(loaded.project.photos[0].src,project.photos[0].src);
 }finally{globalThis.fetch=original}
});
