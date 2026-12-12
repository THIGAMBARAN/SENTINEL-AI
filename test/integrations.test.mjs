import {test} from 'node:test';
import assert from 'node:assert/strict';
import {askAI,github} from '../integrations.mjs';
const output={summary:'Inventory operator reversed',evidence:['CAPACITY_EXCEEDED'],patch:{key:'comparison',value:'>='}};
const response=x=>new Response(JSON.stringify(x),{status:200});
test('OpenAI adapter protocol contract with explicit test stub',async()=>{
 const result=await askAI('OpenAI API',{source:'example',telemetry:[]},'logic',{env:{OPENAI_API_KEY:'fake-test-only'},fetcher:async(url,req)=>{assert.equal(url,'https://api.openai.com/v1/chat/completions');assert.equal(req.headers.Authorization,'Bearer fake-test-only');assert.equal(JSON.parse(req.body).response_format.type,'json_object');return response({choices:[{message:{content:JSON.stringify(output)}}]})}});
 assert.equal(result.patch.value,'>=');assert.equal(result.source,'OpenAI API');
});
test('Ollama local model adapter contract with stub and unsafe patch rejection',async()=>{
 const opts={env:{OLLAMA_MODEL:'test'},fetcher:async(url,req)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');assert.equal(JSON.parse(req.body).stream,false);return response({message:{content:JSON.stringify(output)}})}};
 assert.equal((await askAI('Ollama local model',{},'logic',opts)).patch.value,'>=');
 await assert.rejects(askAI('Ollama local model',{},'logic',{...opts,fetcher:async()=>response({message:{content:JSON.stringify({...output,patch:{key:'comparison',value:'>=;evil()'}})}})}));
});
test('GitHub read-only metadata and source preview contract with stub',async()=>{
 const calls=[];const result=await github('owner/project','src/index.js',{env:{},fetcher:async(url,opts)=>{calls.push(url);assert.equal(opts.method,undefined);if(url.includes('/contents/'))return response({type:'file',encoding:'base64',size:10,path:'src/index.js',sha:'abc',content:Buffer.from('let x = 1;').toString('base64')});if(url.includes('/commits'))return response([{sha:'1234567890',commit:{message:'hello',author:{date:'2026-12-12'}}}]);return response({full_name:'owner/project',html_url:'https://github.com/owner/project',stargazers_count:2})}});
 assert.equal(result.preview.text,'let x = 1;');assert.equal(calls.length,3);
 await assert.rejects(github('owner/project','../secret',{fetcher:()=>{throw Error('network should not be reached')}}),/Invalid repository file path/);
});
