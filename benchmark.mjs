import {BASE,scenarios} from './engine.mjs';
import {httpSuite,createCluster} from './cluster.mjs';
import {diff} from './policy.mjs';
import {writeFile} from 'node:fs/promises';
const results=[];
for(const [scenario,s] of Object.entries(scenarios)){
 const config={...BASE,[s.key]:s.bad},fixed={...config,[s.key]:s.fix};
 const before=await httpSuite(config),after=await httpSuite(fixed);
 const row={scenario,title:s.title,baselinePassed:before.filter(r=>r.passed).length,candidatePassed:after.filter(r=>r.passed).length,total:after.length,sourceHash:diff(config,{key:s.key,value:s.fix}).hash,before,after};
 results.push(row);console.log(row.title+': '+row.baselinePassed+'/'+row.total+' → '+row.candidatePassed+'/'+row.total+' cases passed');
 if(!after.every(r=>r.passed))process.exitCode=1;
}
const report={generatedAt:new Date().toISOString(),node:process.version,environment:'controlled local HTTP service cluster; real monotonic timings; not production traffic',results};
if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2));
