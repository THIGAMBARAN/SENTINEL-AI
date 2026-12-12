import {randomUUID} from 'node:crypto';
import {validatePatch,record,event} from './engine.mjs';
import {diff} from './policy.mjs';
export async function applyVerified(state,approval,probe){
 const i=state.incident;
 if(!i||i.status!=='verified'||approval.incidentId!==i.id||approval.confirm!==true)throw Error('Explicit confirmation and matching verified incident required');
 const patch=validatePatch(i.patch,i.scenario),candidate=diff(state.config,patch);
 if(candidate.hash!==i.tests?.hash||candidate.hash!==i.diff?.hash||!i.tests.after.every(t=>t.passed))throw Error('Candidate no longer matches tested source');
 const prior={...state.config};state.config={...prior,[patch.key]:patch.value};
 try{
 const canary=await probe();
 if(!canary.ok)throw Error('Canary probe failed: '+canary.code);
 record(state,canary);i.status='resolved';i.resolved=new Date().toISOString();i.recoveryMs=Date.parse(i.resolved)-Date.parse(i.created);
 state.audit.push({id:randomUUID(),event:'human-approved source repair',incident:i.id,patch,hash:candidate.hash,time:i.resolved});event(state,'resolved','Verified source applied; HTTP canary succeeded');return canary;
 }catch(e){state.config=prior;event(state,'rollback','Canary failure: previous source restored');throw e}
}
