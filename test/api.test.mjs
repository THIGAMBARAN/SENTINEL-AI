import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';
import net from 'node:net';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('HTTP complete incident lifecycle and authentication',async()=>{
 const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
 const dir=await mkdtemp(join(tmpdir(),'sentinel-test-'));
 const start=()=>spawn(process.execPath,['server.mjs'],{env:{...process.env,HOST:'127.0.0.1',PORT:String(port),OPENAI_API_KEY:'',OLLAMA_MODEL:'',GITHUB_TOKEN:'',SENTINEL_DATA_DIR:dir,SENTINEL_TOKEN:'test-secret'},stdio:'ignore'});
 let child=start();
 const base='http://127.0.0.1:'+port;
 const call=async(path,body,auth=true,retries=10)=>{const r=await fetch(base+'/api/'+path,{method:body===undefined?'GET':'POST',headers:{...(auth?{Authorization:'Bearer test-secret'}:{}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});if(r.status===409&&retries>0){await wait(150);return call(path,body,auth,retries-1)}return {status:r.status,data:await r.json()}};
 try{
 let ready=false;for(let j=0;j<100;j++){try{await call('health');ready=true;break}catch{await wait(50)}}assert.ok(ready);assert.equal((await call('health',undefined,false)).status,200);
 assert.equal((await call('state',undefined,false)).status,401);
 for(const asset of ['/','/styles.css','/app.js','/favicon.svg'])assert.equal((await fetch(base+asset)).status,200);
 for(const scenario of ['pool','timeout','inventory','logic']){
 assert.equal((await call('reset',{})).status,200);
 let r=await call('inject',{scenario});assert.equal(r.status,200);assert.equal(r.data.incident.status,'detected');assert.equal(r.data.telemetry.at(-1).httpStatus,503);assert.ok(r.data.telemetry.at(-1).spans.length);assert.equal(new Set(Object.values(r.data.processes)).size,4);const id=r.data.incident.id;
 assert.equal((await call('approve',{incidentId:id,confirm:true})).status,400);
 r=await call('investigate',{});assert.match(r.data.incident.analysis.source,/Local trained kNN/);assert.equal(r.data.incident.analysis.model.label,scenario);
 if(scenario==='logic'){
 r=await call('challenge',{});assert.equal(r.data.incident.patch.value,'>');
 r=await call('test',{});assert.equal(r.data.incident.status,'investigated');assert.equal(r.data.incident.tests.after[4].passed,false);assert.equal((await call('approve',{incidentId:id,confirm:true})).status,400);
 r=await call('fallback',{});assert.equal(r.data.incident.patch.value,'>=');
 }
 r=await call('test',{});assert.equal(r.data.incident.status,'verified');assert.ok(r.data.incident.tests.before.some(t=>!t.passed));assert.ok(r.data.incident.tests.after.every(t=>t.passed));assert.equal(r.data.incident.tests.after.length,6);assert.equal(r.data.incident.tests.hash,r.data.incident.diff.hash);
 assert.equal((await call('approve',{incidentId:id,confirm:false})).status,400);assert.equal((await call('approve',{incidentId:'wrong',confirm:true})).status,400);
 r=await call('approve',{incidentId:id,confirm:true});assert.equal(r.data.incident.status,'resolved');assert.equal(r.data.telemetry.at(-1).ok,true);assert.equal(r.data.audit.length,1);assert.equal(r.data.telemetry.at(-1).httpStatus,200);assert.ok((await readFile(join(dir,'live-policy.mjs'),'utf8')).includes('capacity >= requested'));
 }
 child.kill();await once(child,'exit');child=start();let restarted=false;for(let j=0;j<100;j++){try{const r=await call('state');assert.equal(r.data.incident.status,'resolved');restarted=true;break}catch{await wait(60)}}assert.ok(restarted);
 assert.equal((await call('ingest',{service:'external-demo',status:503,durationMs:45.2,traceId:'trace-test'})).status,202);
 assert.equal((await call('state')).data.external.at(-1).service,'external-demo');assert.equal((await call('ingest',{service:'bad/service',status:503,durationMs:5,traceId:'bad'})).status,400);
 assert.equal((await call('github',{repo:'https://evil.com'})).status,400);
 }finally{child.kill();await once(child,'exit');await rm(dir,{recursive:true,force:true})}
});
