import {fork} from 'node:child_process';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {source,digest} from './policy.mjs';
const file=fileURLToPath(new URL('./service-process.mjs',import.meta.url));
const ms=n=>Math.round(n*10)/10;
function rpc(child,type,payload){
 return new Promise((resolve,reject)=>{
 const id=randomUUID(),clean=()=>{clearTimeout(timer);child.off('message',message);child.off('exit',exit)};
 const message=m=>{if(m.id!==id)return;clean();m.error?reject(Error(m.error)):resolve(m)};
 const exit=()=>{clean();reject(Error('Service process exited'))};
 const timer=setTimeout(()=>{clean();reject(Error('Service IPC timed out'))},5000);
 child.on('message',message);child.once('exit',exit);child.send({id,type,...payload},e=>{if(e){clean();reject(e)}});
 })
}
export async function createCluster(getConfig){
 const children=[],nodes={};
 async function launch(role,urls={}){
 const child=fork(file,[role],{stdio:['ignore','ignore','ignore','ipc'],execArgv:[],env:{...process.env,NODE_NO_WARNINGS:'1'}});
 children.push(child);
 const result=await rpc(child,'init',{config:getConfig(),urls});nodes[role]={url:result.url,pid:result.pid};return result.url;
 }
 let hash=digest(source(getConfig())),syncing=null;
 const close=async()=>{await Promise.all(children.map(c=>new Promise(r=>{if(c.exitCode!==null||c.signalCode!==null)return r();c.once('exit',r);c.kill();setTimeout(()=>{if(c.exitCode===null)c.kill('SIGKILL');r()},2000).unref()})))};
 try{
 // Independent process listeners. Every cluster, including the test cluster, has unique PIDs.
 const roles=['database','payments','inventory'];const values=await Promise.all(roles.map(r=>launch(r)));
 const gateway=await launch('gateway',Object.fromEntries(roles.map((r,i)=>[r,values[i]])));
 async function sync(){
 const cfg=getConfig(),next=digest(source(cfg));
 if(next===hash)return;
 if(syncing)return syncing;
 syncing=Promise.all(children.map(c=>rpc(c,'config',{config:cfg}))).then(()=>{hash=next}).finally(()=>{syncing=null});
 return syncing;
 }
 async function probe({load=6,quantity=3,delay=320}={}){
 await sync();const t=performance.now();
 const r=await fetch(gateway+'/work?'+new URLSearchParams({load,quantity,delay}),{signal:AbortSignal.timeout(7000)});
 const data=await r.json();return {...data,httpStatus:r.status,latency:ms(performance.now()-t),time:new Date().toISOString(),request:{load,quantity,delay},processes:Object.fromEntries(Object.entries(nodes).map(([k,v])=>[k,v.pid]))}
 }
 return {probe,close,nodes,sync};
 }catch(e){await close();throw e}
}
export const CASES=[['Standard checkout',6,3,320],['Peak concurrency demand',10,3,320],['Slow gateway',6,3,650],['Bulk order',6,12,320],['Exact capacity boundary',6,20,320,true],['Reject excess demand',6,21,320,false]];
export async function httpSuite(config){
 const cluster=await createCluster(()=>config);
 try{return await Promise.all(CASES.map(async([name,load,quantity,delay,expected=true])=>{const r=await cluster.probe({load,quantity,delay});return {name,passed:expected?r.ok:!r.ok&&r.code==='CAPACITY_EXCEEDED',expected:expected?'accept':'reject',code:r.code,latency:r.latency,traceId:r.traceId,httpStatus:r.httpStatus,processes:r.processes}}))}
 finally{await cluster.close()}
}
