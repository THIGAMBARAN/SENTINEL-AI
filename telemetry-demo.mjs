import http from 'node:http';
import {performance} from 'node:perf_hooks';
import {randomUUID} from 'node:crypto';
import {setTimeout as wait} from 'node:timers/promises';
const endpoint=process.env.SENTINEL_URL||'http://127.0.0.1:3000';
const token=process.env.SENTINEL_TOKEN;
const sample=http.createServer(async(req,res)=>{await wait(40);res.writeHead(req.url==='/fail'?503:200);res.end('demo')});
await new Promise(r=>sample.listen(0,'127.0.0.1',r));
try{
 for(const path of ['/health','/fail','/health']){
 const start=performance.now(),r=await fetch('http://127.0.0.1:'+sample.address().port+path);await r.text();
 const envelope={service:'external-example',status:r.status,durationMs:Number((performance.now()-start).toFixed(2)),traceId:randomUUID()};
 let response;for(let i=0;i<10;i++){response=await fetch(endpoint+'/api/ingest',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(envelope)});if(response.status!==409)break;await wait(250)}
 if(!response.ok)throw Error('Telemetry ingestion failed: '+response.status);
 console.log('Sent measured external request',envelope);
 }
}finally{sample.closeAllConnections();sample.close()}
