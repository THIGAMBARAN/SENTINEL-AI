import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASE,scenarios,createState,checkout,inject,sample,fallback,verifySuite,validatePatch} from '../engine.mjs';
test('healthy config passes all four cases',()=>assert.ok(verifySuite(BASE).every(t=>t.passed)));
for(const [key,s] of Object.entries(scenarios)){
 test(key+' fault detected, proposal restores suite',()=>{
 const state=createState();inject(state,key);sample(state);assert.equal(state.incident.scenario,key);assert.equal(checkout(state.config).code,s.evidence);assert.ok(verifySuite(state.config).some(t=>!t.passed));const p=validatePatch(fallback(state).patch,key);assert.ok(verifySuite({...state.config,[p.key]:p.value}).every(t=>t.passed));
 });
}
test('rejects out-of-bounds and unrelated patches',()=>{for(const p of [{key:'timeout',value:900},{key:'pool',value:0},{key:'pool',value:101},{key:'pool',value:'12'},{key:'pool',value:1.5}])assert.throws(()=>validatePatch(p,'pool'))});
test('rejects duplicate active incident',()=>{const s=createState();inject(s,'pool');sample(s);assert.throws(()=>inject(s,'timeout'))});
