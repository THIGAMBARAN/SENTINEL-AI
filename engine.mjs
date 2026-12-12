import { randomUUID } from 'node:crypto';
import {BASE} from './policy.mjs';
export {BASE};
export const scenarios={
 pool:{title:'Database pool exhaustion',service:'database',key:'pool',bad:2,fix:12,reason:'Concurrent checkout queries exceed the configured connection pool.',evidence:'POOL_EXHAUSTED'},
 timeout:{title:'Payment gateway timeout',service:'payments',key:'timeout',bad:100,fix:900,reason:'The configured payment deadline is shorter than the observed gateway latency.',evidence:'GATEWAY_TIMEOUT'},
 logic:{title:'Inventory comparison bug',service:'inventory',key:'comparison',bad:'<=',fix:'>=',reason:'The inventory guard uses the reversed comparison operator; sufficient stock is rejected.',evidence:'CAPACITY_EXCEEDED'},
 inventory:{title:'Inventory capacity regression',service:'inventory',key:'inventory',bad:1,fix:20,reason:'The inventory batch limit is below the requested order quantity.',evidence:'CAPACITY_EXCEEDED'}
};
export function checkout(config,load=6,quantity=3,delay=320){
 if(config.pool<load)return {ok:false,service:'database',code:'POOL_EXHAUSTED',latency:18};
 if(config.timeout<delay)return {ok:false,service:'payments',code:'GATEWAY_TIMEOUT',latency:config.timeout};
 if((config.comparison==='<=')?!(config.inventory<=quantity):(config.comparison==='>')?!(config.inventory>quantity):(config.comparison==='<')?!(config.inventory<quantity):config.inventory<quantity)return {ok:false,service:'inventory',code:'CAPACITY_EXCEEDED',latency:delay+12};
 return {ok:true,service:'checkout',code:'ORDER_ACCEPTED',latency:delay+24};
}
export function validatePatch(p,scenario){
 const s=scenarios[scenario];
 if(s?.key==='comparison'){if(p?.key!=='comparison'||!['>=','<=','>','<'].includes(p.value))throw Error('Invalid comparator patch');return {key:p.key,value:p.value}}
 if(!s||!p||p.key!==s.key||!Number.isInteger(p.value)||p.value<1||p.value>({pool:100,timeout:5000,inventory:1000}[p.key]))throw Error('Patch must change only the affected config key within safe integer bounds.');
 return {key:p.key,value:p.value};
}
export function verifySuite(config){
 const cases=[['Standard checkout',6,3,320],['Peak concurrency',10,3,320],['Slow gateway',6,3,650],['Bulk order',6,12,320]];
 return cases.map(([name,load,quantity,delay])=>{const result=checkout(config,load,quantity,delay);return {name,passed:result.ok,code:result.code}});
}
export function createState(){return {config:{...BASE},incident:null,telemetry:[],events:[],audit:[],history:[],external:[]}}
export function event(state,type,message){state.events.push({id:randomUUID(),time:new Date().toISOString(),type,message});state.events=state.events.slice(-150)}
export function record(state,r){
 state.telemetry.push({time:new Date().toISOString(),...r});state.telemetry=state.telemetry.slice(-90);
 if(!r.ok&&(!state.incident||state.incident.status==='resolved')){
 const scenario=r.code==='CAPACITY_EXCEEDED'&&state.config.comparison!=='>='?'logic':Object.keys(scenarios).filter(k=>k!=='logic').find(k=>scenarios[k].evidence===r.code);
 if(!scenario)return r;
 state.incident={id:randomUUID(),scenario,title:scenarios[scenario].title,status:'detected',created:new Date().toISOString(),originalValue:state.config[scenarios[scenario].key],analysis:null,patch:null,tests:null};
 event(state,'alert',r.code+' detected in '+r.service);
 }
 return r;
}
export function inject(state,key){
 if(!Object.hasOwn(scenarios,key))throw Error('Unknown scenario');
 if(state.incident&&state.incident.status!=='resolved')throw Error('Resolve or reset the current incident first.');
 if(state.incident?.status==='resolved'){state.history.push({incident:state.incident,events:state.events,telemetry:state.telemetry});state.history=state.history.slice(-20)}
 state.config={...BASE,[scenarios[key].key]:scenarios[key].bad};state.events=[];state.telemetry=[];state.incident=null;
 event(state,'fault','Injected '+scenarios[key].title+' into the live local policy');
}
export function sample(state){return record(state,checkout(state.config))}
export function fallback(state){
 const s=scenarios[state.incident.scenario];
 const last=state.telemetry.findLast(t=>!t.ok);
 return {source:'deterministic rules (not AI)',summary:s.reason,evidence:[s.evidence,'Observed policy '+s.key+'='+state.config[s.key],...(last?.traceId?['Trace '+last.traceId.slice(0,8)+' · HTTP '+last.httpStatus+' · '+last.latency+' ms']:[])],patch:{key:s.key,value:s.fix}};
}
