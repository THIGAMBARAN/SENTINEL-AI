import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadModel,classify,localDiagnosis} from '../diagnosis.mjs';
import {createCluster} from '../cluster.mjs';
import {BASE,createState,inject,record,scenarios} from '../engine.mjs';
import {readFile} from 'node:fs/promises';
test('trained classifier reproduces held-out evaluation without looking at incident label',async()=>{
 const model=loadModel(),evalData=JSON.parse(await readFile(new URL('../docs/MODEL_EVALUATION.json',import.meta.url),'utf8'));
 const observations=evalData.raw.filter(r=>r.split==='holdout');
 assert.equal(model.examples.length,16);assert.equal(observations.length,12);
 assert.ok(observations.every(r=>classify(r.trace,r.config,model).label===r.label));
 assert.ok(observations.every(r=>!model.examples.some(e=>e.traceId===r.trace.traceId)));
});
test('real service processes expose distinct PIDs and SQLite-backed query evidence',async()=>{
 const cluster=await createCluster(()=>BASE);
 try{const trace=await cluster.probe();assert.equal(trace.httpStatus,200);assert.equal(new Set(Object.values(trace.processes)).size,4);assert.ok(!Object.values(trace.processes).includes(process.pid));
 assert.equal(trace.spans.find(s=>s.service==='database').sqlExecuted,true);assert.equal(trace.spans.find(s=>s.service==='inventory').sqlExecuted,true);
 assert.equal(trace.spans.find(s=>s.service==='inventory').available,20);
 assert.ok(trace.spans.every(s=>s.pid&&s.duration>0))}
 finally{await cluster.close()}
});
test('local classifier diagnoses a fresh measured fault and returns a guarded proposal',async()=>{
 const state=createState();inject(state,'logic');const cluster=await createCluster(()=>state.config);
 try{record(state,await cluster.probe());const a=localDiagnosis(state,loadModel());assert.match(a.source,/Local trained kNN/);assert.equal(a.model.label,'logic');assert.equal(a.patch.value,'>=');assert.ok(a.model.agreement>=.6)}
 finally{await cluster.close()}
});
