// Optional browser smoke test; requires playwright and a local Chromium installation.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.SENTINEL_URL||'http://127.0.0.1:3000');
 await page.getByText('● LIVE DEMO').waitFor();
 await page.screenshot({path:'/tmp/sentinel-desktop.png',fullPage:true});
 await page.locator('#inject').click();
 await page.getByRole('button',{name:'Database pool exhaustion'}).click();
 await page.getByRole('button',{name:'Investigate root cause'}).click();
 await page.getByRole('button',{name:'Run isolated test suite'}).click();
 await page.locator('#approval').check();
 await page.getByRole('button',{name:'Apply verified fix'}).click();
 await page.getByText('Recovery confirmed',{exact:false}).waitFor();
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#report').click()]);
 assert.ok(download.suggestedFilename().endsWith('.json'));
 await page.locator('[data-service="database"]').click();
 assert.match(await page.locator('#node-detail').textContent(),/Connection pool: 12/);
 await page.locator('#replay-btn').click();
 await page.screenshot({path:'/tmp/sentinel-resolved.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'/tmp/sentinel-mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile horizontal overflow');
 assert.deepEqual(errors,[]);
 console.log('PASS: Chromium desktop and mobile, incident flow, node interaction, report download, no page errors, no mobile overflow');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
