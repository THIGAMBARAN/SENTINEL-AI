import {validatePatch} from './engine.mjs';
export async function askAI(provider,input,scenario,{fetcher=fetch,env=process.env}={}){
 const prompt='You are a reliability engineer. Return JSON only: summary string, evidence array of strings, patch object with key and value. Analyze supplied HTTP traces and source. Change only allowedPatchKey. Numeric fields require bounded integers. comparison may be one of >=, <=, >, <. Target peak load 10, gateway delay 650ms, bulk quantity 12, exact capacity 20. Never output arbitrary executable code.';
 const messages=[{role:'system',content:prompt},{role:'user',content:JSON.stringify(input)}];
 const isOpen=provider==='OpenAI API';
 const response=await fetcher(isOpen?'https://api.openai.com/v1/chat/completions':'http://127.0.0.1:11434/api/chat',{method:'POST',headers:{...(isOpen?{Authorization:'Bearer '+env.OPENAI_API_KEY}:{}),'Content-Type':'application/json'},body:JSON.stringify(isOpen?{model:env.OPENAI_MODEL||'gpt-4.1-mini',response_format:{type:'json_object'},messages}:{model:env.OLLAMA_MODEL,format:'json',stream:false,messages}),signal:AbortSignal.timeout(60000)});
 if(!response.ok)throw Error('AI HTTP '+response.status);
 const result=await response.json();const data=JSON.parse(isOpen?result.choices[0].message.content:result.message.content);
 if(typeof data.summary!=='string'||!Array.isArray(data.evidence)||!data.evidence.every(x=>typeof x==='string'))throw Error('Invalid AI response');
 return {source:provider,summary:data.summary.slice(0,2000),evidence:data.evidence.slice(0,8).map(x=>x.slice(0,300)),patch:validatePatch(data.patch,scenario)};
}
export async function github(repo,file,{fetcher=fetch,env=process.env}={}){
 if(typeof repo!=='string'||!/^[-\w.]+\/[-\w.]+$/.test(repo)||repo.length>160||repo.split('/').some(x=>x==='.'||x==='..'))throw Error('Use owner/repository format');
 if(file&&(typeof file!=='string'||file.length>180||!file.split('/').every(x=>/^[-\w.]+$/.test(x)&&x!=='.'&&x!=='..')))throw Error('Invalid repository file path');
 const headers={'User-Agent':'Sentinel-AI','Accept':'application/vnd.github+json'};if(env.GITHUB_TOKEN)headers.Authorization='Bearer '+env.GITHUB_TOKEN;
 const get=async path=>{const r=await fetcher('https://api.github.com/repos/'+repo+path,{headers,signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('GitHub HTTP '+r.status);return r.json()};
 const info=await get('');const commits=await get('/commits?per_page=5');let preview=null;if(file){if(typeof file!=='string'||file.length>180||!file.split('/').every(x=>/^[-\w.]+$/.test(x)&&x!=='.'&&x!=='..'))throw Error('Invalid repository file path');const f=await get('/contents/'+file.split('/').map(encodeURIComponent).join('/'));if(f.type!=='file'||f.encoding!=='base64'||f.size>32000)throw Error('Select a text file under 32 KB');preview={path:f.path,sha:f.sha,text:Buffer.from(f.content,'base64').toString('utf8').slice(0,12000)}}return {preview,name:info.full_name,url:info.html_url,description:info.description,language:info.language,stars:info.stargazers_count,branch:info.default_branch,commits:commits.map(c=>({sha:c.sha.slice(0,7),message:c.commit.message.split('\n')[0],date:c.commit.author.date}))};
}
