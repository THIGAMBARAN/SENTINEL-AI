import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyVerified} from '../remediation.mjs';
import {createState,inject,record,fallback} from '../engine.mjs';
import {createCluster,httpSuite} from '../cluster.mjs';
import {diff} from '../policy.mjs';
test('failed real HTTP canary restores previous source and prevents false recovery',async()=>{
 const state=createState();inject(state,'logic');const broken={...state.config};
 const c=await createCluster(()=>broken);
 try{
 record(state,await c.probe());const i=state.incident;i.analysis=fallback(state);i.patch=i.analysis.patch;i.diff=diff(state.config,i.patch);i.tests={after:await httpSuite({...state.config,comparison:'>='}),hash:i.diff.hash};i.status='verified';
 await assert.rejects(applyVerified(state,{incidentId:i.id,confirm:true},()=>c.probe()),/Canary probe failed/);
 assert.deepEqual(state.config,broken);assert.equal(i.status,'verified');assert.equal(state.audit.length,0);assert.equal(state.events.at(-1).type,'rollback');
 i.tests.hash='wrong';await assert.rejects(applyVerified(state,{incidentId:i.id,confirm:true},()=>Promise.reject(Error('should never execute'))),/no longer matches/);
 }finally{await c.close()}
});
