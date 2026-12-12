import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {Worker} from 'node:worker_threads';
import {timingSafeEqual,randomUUID} from 'node:crypto';
import {BASE,scenarios,createState,event,record,inject,fallback,validatePatch} from './engine.mjs';
import {createCluster} from './cluster.mjs';
import {source,diff} from './policy.mjs';
import {askAI,github} from './integrations.mjs';
import {loadModel,localDiagnosis} from './diagnosis.mjs';
import {applyVerified} from './remediation.mjs';
import {storage} from './persistence.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
const host=process.env.HOST||'127.0.0.1',port=Number(process.env.PORT||3000);
const secret=process.env.SENTINEL_TOKEN||'';
if(!['127.0.0.1','localhost','::1'].includes(host)&&!secret)throw Error('Set SENTINEL_TOKEN before binding to a public interface.');
const store=storage();
let state=await store.load()||createState(),busy=false;
const cluster=await createCluster(()=>state.config);
async function probe(){const r=await cluster.probe();record(state,r);await store.save(state);return r}
await probe();
setInterval(async()=>{if(busy)return;busy=true;try{await probe()}catch(e){console.error('Probe failed:',e.message)}finally{busy=false}},3000).unref();
const diagnosticModel=loadModel();
const evaluation=JSON.parse(await readFile(new URL('./docs/MODEL_EVALUATION.json',import.meta.url),'utf8'));
const modelEvidence={trainCount:evaluation.trainCount,holdoutCount:evaluation.holdoutCount,correct:evaluation.correct,algorithm:diagnosticModel.algorithm};
const provider=process.env.OPENAI_API_KEY?'OpenAI API':process.env.OLLAMA_MODEL?'Ollama local model':null;
const json=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const safeError=e=>String(e.message||e).slice(0,300);
function auth(req){if(!secret)return true;const got=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+secret);return got.length===expected.length&&timingSafeEqual(got,expected)}
async function body(req){let chunks=[],n=0;for await(const c of req){n+=c.length;if(n>16384)throw Error('Request too large');chunks.push(c)}return JSON.parse(Buffer.concat(chunks).toString()||'{}')}
function requireIncident(status){const i=state.incident;if(!i||i.status!==status)throw Error('Expected incident status: '+status);return i}
function snapshot(){return {...state,scenarios:Object.entries(scenarios).map(([id,s])=>({id,title:s.title,service:s.service})),modelEvidence,processes:Object.fromEntries(Object.entries(cluster.nodes).map(([name,node])=>[name,node.pid])),integrations:{ai:true,provider:provider||'Local trained kNN',github:!!process.env.GITHUB_TOKEN,auth:!!secret},busy}}
async function investigate(){
 const i=requireIncident('detected');let analysis=localDiagnosis(state,diagnosticModel);
 if(provider){
 const input={incident:i.title,telemetry:state.telemetry.slice(-5),config:state.config,source:source(state.config),allowedPatchKey:scenarios[i.scenario].key};
 try{
 analysis=await askAI(provider,input,i.scenario);
 }catch(e){analysis.warning='External AI request failed; local investigation fallback used: '+safeError(e)}
 }
 i.analysis=analysis;i.patch=analysis.patch;i.diff=diff(state.config,i.patch);i.status='investigated';event(state,'analysis','Investigation completed via '+analysis.source);
}
function workerTest(i){return new Promise((resolve,reject)=>{
 const w=new Worker(new URL('./sandbox-worker.mjs',import.meta.url),{workerData:{scenario:i.scenario,patch:i.patch,config:state.config},resourceLimits:{maxOldGenerationSizeMb:32,maxYoungGenerationSizeMb:8,stackSizeMb:2}});
 const timer=setTimeout(()=>{w.terminate();reject(Error('Test worker timed out'))},30000);
 w.once('message',v=>{clearTimeout(timer);w.terminate();resolve(v)});w.once('error',e=>{clearTimeout(timer);reject(e)});w.once('exit',code=>{clearTimeout(timer);reject(Error('Worker exited: '+code))});
 })}
const assets={'/':'index.html','/app.js':'app.js','/styles.css':'styles.css','/favicon.svg':'favicon.svg'};
const server=http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Frame-Options','DENY');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'");
 if(req.method==='GET'&&assets[path]){try{const content=await readFile(root+assets[path]);res.writeHead(200,{'Content-Type':path==='/'?'text/html; charset=utf-8':path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'image/svg+xml'});return res.end(content)}catch{return json(res,500,{error:'Asset missing'})}}
 if(!path.startsWith('/api/'))return json(res,404,{error:'Not found'});
 if(req.method==='GET'&&path==='/api/health')return json(res,200,{ok:true});
 if(!auth(req))return json(res,401,{error:'Enter the server access token in Settings.'});
 if(req.method==='GET'&&path==='/api/state')return json(res,200,snapshot());
 if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});
 if(!String(req.headers['content-type']).startsWith('application/json'))return json(res,415,{error:'JSON required'});
 if(busy)return json(res,409,{error:'Another action is running'});
 busy=true;
 try{
 const b=await body(req);
 switch(path){
 case '/api/inject':inject(state,b.scenario);await probe();break;
 case '/api/reset':state=createState();await probe();event(state,'system','Demo reset');break;
 case '/api/probe':await probe();break;
 case '/api/investigate':await investigate();break;
 case '/api/challenge':{const i=requireIncident('investigated');if(i.scenario!=='logic')throw Error('Challenge available for comparison defect only');i.analysis={source:'operator-selected challenge (not AI)',summary:'A plausible but incomplete > comparison repairs normal orders and fails exact-capacity demand.',evidence:['Boundary case: capacity and requested quantity both equal 20'],patch:{key:'comparison',value:'>'}};i.patch=i.analysis.patch;i.diff=diff(state.config,i.patch);i.tests=null;event(state,'analysis','Operator selected intentionally incomplete candidate to challenge verification');break}
 case '/api/fallback':{const i=requireIncident('investigated');i.analysis=fallback(state);i.patch=i.analysis.patch;i.diff=diff(state.config,i.patch);i.tests=null;event(state,'analysis','Operator selected deterministic rules candidate');break}
 case '/api/test':{const i=requireIncident('investigated');i.tests=await workerTest(i);i.status=i.tests.after.every(t=>t.passed)?'verified':'investigated';event(state,'test',i.tests.after.filter(t=>t.passed).length+'/'+i.tests.after.length+' candidate tests passed');break}
 case '/api/approve':{try{await applyVerified(state,b,()=>cluster.probe())}catch(e){await cluster.sync();await store.save(state);throw e}break}
 case '/api/ingest':{
 if(typeof b.service!=='string'||!/^[-a-zA-Z0-9_.]{1,60}$/.test(b.service)||!Number.isInteger(b.status)||b.status<100||b.status>599||!Number.isFinite(b.durationMs)||b.durationMs<0||b.durationMs>600000||typeof b.traceId!=='string'||!/^[-a-zA-Z0-9_]{1,100}$/.test(b.traceId))throw Error('Invalid telemetry envelope');
 state.external??=[];state.external.push({service:b.service,status:b.status,durationMs:b.durationMs,traceId:b.traceId,time:new Date().toISOString(),ok:b.status<400});state.external=state.external.slice(-100);
 await store.save(state);return json(res,202,{accepted:true,traceId:b.traceId})}
 case '/api/github':return json(res,200,await github(b.repo,b.file));
 default:return json(res,404,{error:'Unknown action'});
 }
 await store.save(state);return json(res,200,snapshot());
 }catch(e){return json(res,400,{error:safeError(e)})}finally{busy=false}
});
async function shutdown(){await cluster.close();server.close();process.exit(0)}
process.once('SIGTERM',shutdown);process.once('SIGINT',shutdown);
server.listen(port,host,()=>console.log('SENTINEL AI running at http://'+host+':'+port));
