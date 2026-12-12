// Controlled source generator. AI supplies only allowed fields, never executable text.
import {createHash} from 'node:crypto';
export const BASE={pool:12,timeout:900,inventory:20,comparison:'>='};
export function source(config){
 const {pool,timeout,inventory,comparison}=config;
 for(const [v,max] of [[pool,100],[timeout,5000],[inventory,1000]])if(!Number.isInteger(v)||v<1||v>max)throw Error('Invalid numeric policy');
 if(!['>=','<=','>','<'].includes(comparison))throw Error('Invalid comparison');
 return `// Generated from validated policy.\nexport const pool = ${pool};\nexport const timeout = ${timeout};\nexport const inventory = ${inventory};\nexport function allowsInventory(capacity, requested) {\n  return capacity ${comparison} requested;\n}\n`;
}
export const digest=code=>createHash('sha256').update(code).digest('hex');
const cache=new Map();
export async function loadPolicy(config){const code=source(config),hash=digest(code);if(!cache.has(hash)){if(cache.size>=100)cache.delete(cache.keys().next().value);cache.set(hash,import('data:text/javascript;base64,'+Buffer.from(code).toString('base64')))}return cache.get(hash)}
export function diff(config,p){const before=source(config),after=source({...config,[p.key]:p.value});const a=before.split('\n'),b=after.split('\n');const changes=a.flatMap((line,i)=>line!==b[i]?[{line:i+1,before:line,after:b[i]}]:[]);return {file:'data/live-policy.mjs',changes,before,after,hash:digest(after)}}
