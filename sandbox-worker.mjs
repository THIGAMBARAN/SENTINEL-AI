import {parentPort,workerData} from 'node:worker_threads';
import {validatePatch} from './engine.mjs';
import {diff} from './policy.mjs';
import {httpSuite} from './cluster.mjs';
const {scenario,patch,config}=workerData;
const p=validatePatch(patch,scenario),candidate={...config,[p.key]:p.value};
const before=await httpSuite(config),after=await httpSuite(candidate);
parentPort.postMessage({before,after,hash:diff(config,p).hash});
