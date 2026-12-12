import {readFileSync} from 'node:fs';
import {scenarios,validatePatch,fallback} from './engine.mjs';
export function features(trace,cfg){
 const failed=trace.spans?.find(s=>!s.ok);
 return [trace.service==='database'?2:0,trace.service==='payments'?2:0,trace.service==='inventory'?2:0,
 trace.httpStatus===503?1:0,failed?.status===0?1:0,
 Number(cfg.pool)/12,Number(cfg.timeout)/900,Number(cfg.inventory)/20,
 ...['>=','<=','>','<'].map(op=>cfg.comparison===op?1:0),
 Math.min(1,Number(trace.latency||0)/1000)*.25];
}
export function classify(trace,cfg,model){
 if(!model?.examples?.length)throw Error('Missing trained examples');
 const vec=features(trace,cfg);
 const neighbors=model.examples.map(e=>({label:e.label,distance:Math.sqrt(e.vector.reduce((s,x,i)=>s+(x-vec[i])**2,0))})).sort((a,b)=>a.distance-b.distance).slice(0,5);
 const votes={};for(const n of neighbors)votes[n.label]=(votes[n.label]||0)+1/(.05+n.distance);
 const ranked=Object.entries(votes).sort((a,b)=>b[1]-a[1]);
 const [label,weight]=ranked[0];return {label,agreement:neighbors.filter(n=>n.label===label).length/5,weightShare:weight/ranked.reduce((s,x)=>s+x[1],0),neighbors};
}
export function localDiagnosis(state,model){
 const trace=state.telemetry.findLast(t=>!t.ok&&t.traceId);
 if(!trace){const result=fallback(state);result.warning='No real failed HTTP trace available for the local model';return result;}
 const prediction=classify(trace,state.config,model);
 if(prediction.label!==state.incident.scenario||prediction.agreement<.6){const result=fallback(state);result.warning='Local classifier disagreed or had insufficient neighbor agreement; rules fallback';result.model=prediction;return result;}
 const s=scenarios[prediction.label],patch=validatePatch({key:s.key,value:s.fix},state.incident.scenario);
 return {source:'Local trained kNN diagnostic model + guarded repair template',summary:s.reason,evidence:[`Classified ${prediction.label} using measured trace and source features`,`${Math.round(prediction.agreement*5)}/5 nearest training observations agree (not calibrated confidence)`,`Trace ${trace.traceId.slice(0,8)}: HTTP ${trace.httpStatus}, ${trace.latency} ms`,`Observed policy ${s.key}=${state.config[s.key]}`],patch,model:prediction};
}
export function loadModel(){return JSON.parse(readFileSync(new URL('./models/diagnostic.json',import.meta.url),'utf8'))}
