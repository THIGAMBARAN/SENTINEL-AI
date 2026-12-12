import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createState,inject,record,fallback,scenarios} from '../engine.mjs';
import {createCluster,httpSuite} from '../cluster.mjs';
import {loadModel,localDiagnosis} from '../diagnosis.mjs';
import {diff} from '../policy.mjs';
test('dashboard rendering contract for detected, investigated, verified, resolved states (DOM stub, not visual browser)',async()=>{
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const js=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
 const elements=new Map();
 function make(){return {style:{},classList:{toggle(){}},dataset:{},value:'',textContent:'',hidden:false,disabled:false,onclick:null,querySelectorAll(){return []},set innerHTML(v){this.content=v;for(const m of v.matchAll(/id="([^"]+)"/g))if(!elements.has(m[1]))elements.set(m[1],make())},get innerHTML(){return this.content||''}}}
 for(const m of html.matchAll(/id="([^"]+)"/g))elements.set(m[1],make());
 const s=createState();inject(s,'logic');const c=await createCluster(()=>s.config);
 try{
 record(s,await c.probe());
 const state={...s,scenarios:Object.entries(scenarios).map(([id,v])=>({id,title:v.title,service:v.service})),integrations:{ai:true,github:false,provider:'Local trained kNN'},modelEvidence:{correct:12,holdoutCount:12},processes:{database:101,payments:102,inventory:103,gateway:104},external:[{service:'example',traceId:'demo',time:new Date().toISOString(),status:503,durationMs:42,ok:false}],busy:false};
 const document={getElementById:id=>elements.get(id)||null,querySelectorAll:()=>[],body:{setAttribute(){},removeAttribute(){}}};
 const ctx=vm.createContext({document,console,fetch:async()=>({ok:true,json:async()=>state}),setInterval:()=>0,setTimeout,clearInterval,Date,Math,JSON});
 vm.runInContext(js,ctx);await new Promise(r=>setImmediate(r));
 assert.match(elements.get('incident-content').innerHTML,/Investigate root cause/);
 assert.match(elements.get('waterfall').innerHTML,/CAPACITY_EXCEEDED/);
 s.incident.analysis=localDiagnosis(s,loadModel());s.incident.patch=s.incident.analysis.patch;s.incident.diff=diff(s.config,s.incident.patch);s.incident.status='investigated';
 vm.runInContext('render()',ctx);
 assert.match(elements.get('incident-content').innerHTML,/PROPOSED SOURCE PATCH/);assert.match(elements.get('incident-content').innerHTML,/LOCAL MODEL INFERENCE/);assert.match(elements.get('external-list').innerHTML,/example/);
 const fixed={...s.config,comparison:'>='};
 s.incident.tests={before:await httpSuite(s.config),after:await httpSuite(fixed),hash:s.incident.diff.hash};s.incident.status='verified';
 vm.runInContext('render()',ctx);assert.match(elements.get('incident-content').innerHTML,/Apply verified fix/);assert.match(elements.get('incident-content').innerHTML,/Exact capacity boundary/);
 s.config=fixed;record(s,await c.probe());state.telemetry=s.telemetry;s.incident.status='resolved';s.incident.recoveryMs=1200;
 vm.runInContext('render()',ctx);assert.match(elements.get('incident-content').innerHTML,/Recovery confirmed/);assert.match(elements.get('history-list').innerHTML,/Inventory comparison bug/);
 }finally{await c.close()}
});
