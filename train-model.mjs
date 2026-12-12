import {BASE} from './policy.mjs';
import {createCluster} from './cluster.mjs';
import {features,classify} from './diagnosis.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
const conditions={
 pool:{key:'pool',train:[1,2,3,4],holdout:[2,3,5]},
 timeout:{key:'timeout',train:[55,80,100,140],holdout:[65,115,165]},
 inventory:{key:'inventory',train:[1,2,2,1],holdout:[1,2,1]},
 logic:{key:'comparison',train:['<=','<','<=','<'],holdout:['<','<=','<']}
};
let config={...BASE};const cluster=await createCluster(()=>config);
const examples=[],holdout=[],raw=[];
try{
 for(const [label,def] of Object.entries(conditions)){
 for(const [split,values] of [['train',def.train],['holdout',def.holdout]]){
 for(let j=0;j<values.length;j++){
 config={...BASE,[def.key]:values[j]};
 const req={load:6+j%3,quantity:3+j%2,delay:split==='train'?260+j*35:280+j*25};
 const trace=await cluster.probe(req);
 if(trace.ok)throw Error('Expected a failing training observation');
 const sample={label,vector:features(trace,config),traceId:trace.traceId};
 (split==='train'?examples:holdout).push(sample);raw.push({split,label,config:{...config},trace});
 }
 }
 }
 const model={algorithm:'weighted 5-nearest-neighbor classifier',createdAt:new Date().toISOString(),featureCount:13,trainingSource:'controlled fault injections across separate HTTP processes',examples};
 const evaluations=raw.filter(r=>r.split==='holdout').map(r=>{const p=classify(r.trace,r.config,model);return {actual:r.label,predicted:p.label,neighborAgreement:p.agreement,traceId:r.trace.traceId}});
 const correct=evaluations.filter(e=>e.actual===e.predicted).length;
 await mkdir('models',{recursive:true});await mkdir('docs',{recursive:true});
 await writeFile('models/diagnostic.json',JSON.stringify(model,null,2));
 await writeFile('docs/MODEL_EVALUATION.json',JSON.stringify({trainCount:examples.length,holdoutCount:holdout.length,correct,accuracy:correct/holdout.length,evaluations,limitations:'Small held-out controlled lab observations, not production generalization. Neighbor agreement is not calibrated confidence.',raw},null,2));
 console.log('Trained '+examples.length+' examples; held-out '+correct+'/'+holdout.length+' correct');
 if(correct!==holdout.length)process.exitCode=1;
}finally{await cluster.close()}
