const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const jobs=require('../data/jobs.json').jobs;
(async()=>{
const server=createServer(async(req,res)=>{
const url=new URL(req.url,'http://localhost');
const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return}
try{const b=await readFile(file);res.setHeader('Content-Type',({'html':'text/html','js':'text/javascript','css':'text/css','json':'application/json'})[file.split('.').at(-1)]||'text/plain');res.end(b)}catch{res.writeHead(404).end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
browser=await chromium.launch({headless:true});
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
const page=await browser.newPage({viewport,colorScheme:'light'});let errors=[];
page.on('pageerror',e=>errors.push(e.message));
// Public UI does not require Supabase; test it independently of the CDN.
await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
await page.goto('http://127.0.0.1:'+server.address().port);
await page.locator('#view .metric').first().getByText(String(jobs.length),{exact:true}).waitFor();
assert.equal(await page.locator('#view .metric').count(),12);
const fold=page.locator('#view details.fold').first();if(await fold.count()){assert.equal(await fold.getAttribute('open'),null);await fold.locator('summary').click();assert.notEqual(await fold.getAttribute('open'),null);await fold.locator('summary').click();assert.equal(await fold.getAttribute('open'),null);}
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'dashboard overflow');
await page.getByRole('button',{name:'Opportunities',exact:true}).click();
assert.equal(await page.locator('#view article.job-row').count(),Math.min(jobs.length,12));
assert.equal(await page.locator('#privateJobStatus').count(),0);
assert.equal(await page.locator('.job-row').first().evaluate(e=>getComputedStyle(e).display),viewport.width>740?'grid':'flex');
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'job list overflow');
await page.locator('#query').fill(jobs[0].id);
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>JSON.stringify(j).toLowerCase().includes(jobs[0].id.toLowerCase())).length));
await page.locator('#query').fill('');
await page.locator('#jobStatus').selectOption('unverified');
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>j.status==='unverified').length));
await page.locator('#jobStatus').selectOption('');
await page.getByRole('button',{name:'Details',exact:true}).first().click();
assert.equal(await page.locator('dialog').isVisible(),true);
const detailModal=page.locator('dialog.job-detail-modal');
assert.equal(await detailModal.count(),1);
assert.equal(await detailModal.locator('table').count(),0);
assert.equal(await detailModal.getByRole('heading',{name:'Eligibility and skills'}).count(),1);
assert.ok(await detailModal.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'detail modal horizontal overflow');
assert.ok(await detailModal.locator('.job-detail-body').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'detail body horizontal overflow');
assert.ok(await detailModal.locator('.job-detail-body').evaluate(e=>{const d=e.getBoundingClientRect(),f=e.nextElementSibling.getBoundingClientRect();return d.bottom<=f.top+2&&f.bottom<=innerHeight+2}),'detail footer remains accessible');
if(viewport.width<=740){
 assert.ok(await detailModal.evaluate(e=>e.getBoundingClientRect().width>=innerWidth-2),'mobile detail full width');
 await page.setViewportSize({width:320,height:568});
 assert.ok(await detailModal.locator('.job-detail-body').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'320px detail overflow');
 await page.setViewportSize(viewport);
}

await page.getByRole('button',{name:'Close',exact:true}).click();
await page.locator('#theme').click();
assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
await page.locator('#lang').click();
assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
assert.equal(await page.getByRole('heading',{name:'岗位数据库'}).count(),1);
await page.getByRole('button',{name:'申请管理',exact:true}).click();
assert.equal(await page.getByText('登录后查看或修改私人数据。',{exact:true}).count(),1);
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal page overflow');
assert.deepEqual(errors,[]);
await page.close();
}
// Authenticated interface test with an entirely local fake client; never reads or writes live private data.
const sample=require('../core.js').initial();
const statuses=['interested','preparing','waiting','interview','offer','submitted'];
for(let n=0;n<Math.min(jobs.length,20);n++)sample.applications[jobs[n].id]={status:n<12?'interested':statuses[n%statuses.length],priority:'P2',history:[]};
for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
const page=await browser.newPage({viewport,colorScheme:'light'});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const mock='window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:"test-only",email:"test@example.invalid"}}}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{state:'+JSON.stringify(sample)+',revision:0}})})})})})};';
await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({contentType:'application/javascript',body:mock}));
await page.goto('http://127.0.0.1:'+server.address().port);
await page.getByText('Private cloud connected · revision 0',{exact:true}).waitFor();
assert.equal(await page.locator('.dash-section').count(),4);
const pipeline=page.locator('.dash-section[data-section=pipeline]');
assert.equal(await pipeline.locator('.dashboard-grid > .card').count(),3);
assert.ok(await pipeline.evaluate(e=>{const cards=e.querySelectorAll('.card');return innerWidth<=740?cards[1].getBoundingClientRect().top>=cards[0].getBoundingClientRect().bottom:Math.abs(cards[1].getBoundingClientRect().left-cards[2].getBoundingClientRect().left)<2&&cards[2].getBoundingClientRect().top>=cards[1].getBoundingClientRect().bottom;}),'adaptive pipeline layout');
await page.getByRole('button',{name:'Opportunities',exact:true}).click();
const personal=page.locator('#privateJobStatus');
for(const status of ['interested','preparing','submitted','waiting','untracked']){
 await personal.selectOption(status);
 const expected=jobs.filter(j=>status==='untracked'?!sample.applications[j.id]:sample.applications[j.id]?.status===status).map(j=>j.id);
 const shown=await page.locator('.job-row').evaluateAll(es=>es.map(e=>e.dataset.jobId));
 assert.equal(shown.length,Math.min(expected.length,12));
 assert.ok(shown.every(id=>expected.includes(id)));
}
await personal.selectOption('interested');
await page.locator('#query').fill(jobs[0].id);
assert.deepEqual(await page.locator('.job-row').evaluateAll(es=>es.map(e=>e.dataset.jobId)),[jobs[0].id]);
await page.locator('#query').fill('');
await page.locator('#region').selectOption(jobs[0].region);
assert.equal(await page.locator('.job-row').count(),Math.min(12,jobs.filter(j=>sample.applications[j.id]?.status==='interested'&&j.region===jobs[0].region).length));
await page.locator('#region').selectOption('');
await personal.selectOption('');
assert.equal(await page.locator('.job-row').count(),Math.min(jobs.length,12));
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'private filter overflow');
await page.getByRole('button',{name:'Applications',exact:true}).click();
assert.equal(await page.locator('.app-item').count(),Object.keys(sample.applications).length);
assert.ok(await page.locator('.app-lane').count()<=4);
// The exact same shared detail modal must open from Opportunities, the submitted application card and the table.
const submittedId=Object.keys(sample.applications).find(id=>sample.applications[id].status==='submitted');
assert.ok(submittedId,'sample must include a submitted application');
await page.getByRole('button',{name:'Opportunities',exact:true}).click();
await page.locator('#query').fill(submittedId);
await page.locator('.job-row').getByRole('button',{name:'Details',exact:true}).click();
const expectedDetails=await page.locator('dialog').innerHTML();
await page.getByRole('button',{name:'Close',exact:true}).click();
await page.locator('#query').fill('');
await page.getByRole('button',{name:'Applications',exact:true}).click();
await page.locator('#appFilter').selectOption('submitted');
await page.locator('.app-item .app-title-link').first().click();
assert.equal(await page.locator('dialog').innerHTML(),expectedDetails);
await page.getByRole('button',{name:'Close',exact:true}).click();
await page.locator('.app-item').getByRole('button',{name:'Details',exact:true}).first().click();
assert.equal(await page.locator('dialog').innerHTML(),expectedDetails);
await page.getByRole('button',{name:'Close',exact:true}).click();
await page.getByRole('button',{name:'Table',exact:true}).click();
await page.locator('.app-table').getByRole('button',{name:'Details',exact:true}).first().click();
assert.equal(await page.locator('dialog').innerHTML(),expectedDetails);
await page.getByRole('button',{name:'Close',exact:true}).click();
await page.getByRole('button',{name:'Kanban',exact:true}).click();
await page.locator('#appFilter').selectOption('');

const lane=page.locator('.app-lane').first(),list=lane.locator('.lane-list');
assert.equal(await list.evaluate(e=>getComputedStyle(e).display),'flex');
assert.ok(await list.evaluate(e=>e.scrollWidth>e.clientWidth),'long application stage should scroll horizontally');
assert.ok(await list.evaluate(e=>e.scrollHeight<=e.clientHeight+2),'no vertical card pile');
await lane.getByRole('button',{name:'Scroll right',exact:true}).click();
// Poll from Node instead of using waitForFunction, which evaluates a string
// in the document and violates the production Content Security Policy.
let didScroll=false;
for(let attempt=0;attempt<40;attempt++){
  if(await list.evaluate(e=>e.scrollLeft>10)){didScroll=true;break;}
  await new Promise(resolve=>setTimeout(resolve,50));
}
assert.ok(didScroll,'right arrow should move the application lane');
await lane.getByRole('button',{name:'Scroll left',exact:true}).click();
assert.ok(await page.locator('.app-lane').first().evaluate(e=>e.getBoundingClientRect().width>=e.parentElement.getBoundingClientRect().width-2),'full-width swimlane');
await page.locator('#appFilter').selectOption('interested');
assert.equal(await page.locator('.app-item').count(),Object.values(sample.applications).filter(a=>a.status==='interested').length);
assert.equal(await page.locator('.app-lane').count(),1);
await page.getByRole('button',{name:'Table',exact:true}).click();
assert.equal(await page.locator('.app-table tbody tr').count(),Object.values(sample.applications).filter(a=>a.status==='interested').length);
await page.getByRole('button',{name:'Kanban',exact:true}).click();
await page.locator('#appFilter').selectOption('');
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'application overflow');
assert.deepEqual(errors,[]);
await page.close();
}
console.log('Public and mocked authenticated desktop/mobile browser tests passed');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
