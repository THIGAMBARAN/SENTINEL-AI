import http from 'node:http';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
import {DatabaseSync} from 'node:sqlite';
import {loadPolicy,source} from './policy.mjs';
const role=process.argv[2],now=()=>performance.now(),ms=n=>Math.round(n*10)/10;
let cfg=null,urls={},server=null,db=null;
const output=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','X-Sentinel-Service':role});res.end(JSON.stringify({...data,pid:process.pid}))};
if(['database','inventory'].includes(role)){
 db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE IF NOT EXISTS limits (name TEXT PRIMARY KEY, amount INTEGER NOT NULL);');
}
async function configure(config){source(config);cfg=await loadPolicy(config);if(db){db.prepare('INSERT OR REPLACE INTO limits VALUES (?,?)').run(role,role==='database'?cfg.pool:cfg.inventory)}}
async function handler(req,res){
 const url=new URL(req.url,'http://127.0.0.1'),p=url.searchParams;
 if(url.pathname==='/health')return output(res,200,{code:'HEALTHY',role});
 if(url.pathname!=='/work')return output(res,404,{code:'NOT_FOUND'});
 if(role==='database'){const load=Number(p.get('load'));await wait(12);const {amount}=db.prepare('SELECT amount FROM limits WHERE name=?').get(role);const ok=amount>=load;return output(res,ok?200:503,{code:ok?'DB_READY':'POOL_EXHAUSTED',sqlExecuted:true,available:amount,requested:load})}
 if(role==='inventory'){const quantity=Number(p.get('quantity'));await wait(8);const {amount}=db.prepare('SELECT amount FROM limits WHERE name=?').get(role);const ok=cfg.allowsInventory(amount,quantity);return output(res,ok?200:409,{code:ok?'INVENTORY_AVAILABLE':'CAPACITY_EXCEEDED',sqlExecuted:true,available:amount,requested:quantity})}
 if(role==='payments'){await wait(Math.max(0,Math.min(750,Number(p.get('delay'))||320)));return output(res,200,{code:'PAYMENT_AUTHORIZED'})}
 const start=now(),traceId=randomUUID(),spans=[];
 let service='checkout',code='ORDER_ACCEPTED',ok=true;
 const steps=[['database',urls.database+'/work?load='+Number(p.get('load')||6),2000],['payments',urls.payments+'/work?delay='+Number(p.get('delay')||320),cfg.timeout],['inventory',urls.inventory+'/work?quantity='+Number(p.get('quantity')||3),2000]];
 for(const [name,target,timeout] of steps){
 const t=now();let status=0,result='NETWORK_ERROR',body={};
 try{const r=await fetch(target,{signal:AbortSignal.timeout(timeout)});status=r.status;body=await r.json();result=body.code}catch(e){result=name==='payments'?'GATEWAY_TIMEOUT':'NETWORK_ERROR'}
 spans.push({service:name,start:ms(t-start),duration:ms(now()-t),status,code:result,ok:status===200,pid:body.pid||null,sqlExecuted:!!body.sqlExecuted,available:body.available,requested:body.requested});
 if(status!==200){service=name;code=result;ok=false;break}
 }
 return output(res,ok?200:503,{ok,service,code,traceId,spans,latency:ms(now()-start)});
}
process.on('message',async msg=>{
 try{
 if(msg.type==='init'){
 urls=msg.urls||{};await configure(msg.config);
 server=http.createServer((req,res)=>handler(req,res).catch(()=>output(res,500,{code:'INTERNAL_ERROR'})));
 await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r)});
 process.send({id:msg.id,url:'http://127.0.0.1:'+server.address().port,pid:process.pid});
 }else if(msg.type==='config'){await configure(msg.config);process.send({id:msg.id,ok:true})}
 }catch(e){process.send?.({id:msg.id,error:e.message})}
});
const shutdown=()=>{server?.closeAllConnections();server?.close();db?.close();process.exit(0)};
process.on('disconnect',shutdown);process.on('SIGTERM',shutdown);
