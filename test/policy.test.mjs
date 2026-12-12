import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BASE,source,loadPolicy,diff} from '../policy.mjs';
import {httpSuite} from '../cluster.mjs';
import {validatePatch} from '../engine.mjs';
test('source generation rejects executable injection',()=>{assert.throws(()=>source({...BASE,comparison:'>=; process.exit()'}));assert.throws(()=>validatePatch({key:'comparison',value:'>=;evil()'},'logic'));assert.throws(()=>source({...BASE,pool:'12;evil()'}))});
test('candidate hash and literal one-line source diff',async()=>{const p=diff({...BASE,comparison:'<='},{key:'comparison',value:'>='});assert.equal(p.changes.length,1);assert.match(p.changes[0].before,/capacity <= requested/);assert.match(p.changes[0].after,/capacity >= requested/);assert.equal(p.hash.length,64);const loaded=await loadPolicy(BASE);assert.equal(loaded.allowsInventory(20,20),true);assert.equal(loaded.allowsInventory(20,21),false)});
test('HTTP regression suite accepts exact boundary and rejects excess',async()=>{const results=await httpSuite(BASE);assert.equal(results.length,6);assert.ok(results.every(r=>r.passed));assert.equal(results.at(-1).httpStatus,503);assert.equal(results.at(-1).code,'CAPACITY_EXCEEDED');assert.ok(results.every(r=>r.traceId&&r.latency>0))});
test('strict greater-than repair fails boundary even when ordinary probe passes',async()=>{const results=await httpSuite({...BASE,comparison:'>'});assert.equal(results[0].passed,true);assert.equal(results[4].passed,false)});
