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
const page=await browser.newPage({viewport});let errors=[];
page.on('pageerror',e=>errors.push(e.message));
// Public UI does not require Supabase; test it independently of the CDN.
await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
await page.goto('http://127.0.0.1:'+server.address().port);
await page.locator('#view .metric b').first().filter({hasText:new RegExp('^'+jobs.length+'
assert.equal(await page.locator('#view .metric').count(),12);
await page.getByRole('button',{name:'Opportunities',exact:true}).click();
assert.equal(await page.locator('#view article').count(),Math.min(jobs.length,12));
await page.locator('#query').fill(jobs[0].id);
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>JSON.stringify(j).toLowerCase().includes(jobs[0].id.toLowerCase())).length));
await page.locator('#query').fill('');
await page.locator('#jobStatus').selectOption('unverified');
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>j.status==='unverified').length));
await page.locator('#jobStatus').selectOption('');
await page.getByRole('button',{name:'Details',exact:true}).first().click();
assert.equal(await page.locator('dialog').isVisible(),true);
await page.getByRole('button',{name:'×',exact:true}).click();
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
console.log('Public desktop/mobile browser tests passed');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});)}).waitFor();
assert.equal(await page.locator('#view .metric').count(),12);
await page.getByRole('button',{name:'Opportunities',exact:true}).click();
assert.equal(await page.locator('#view article').count(),Math.min(jobs.length,12));
await page.locator('#query').fill(jobs[0].id);
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>JSON.stringify(j).toLowerCase().includes(jobs[0].id.toLowerCase())).length));
await page.locator('#query').fill('');
await page.locator('#jobStatus').selectOption('unverified');
assert.equal(await page.locator('#view article').count(),Math.min(12,jobs.filter(j=>j.status==='unverified').length));
await page.locator('#jobStatus').selectOption('');
await page.getByRole('button',{name:'Details',exact:true}).first().click();
assert.equal(await page.locator('dialog').isVisible(),true);
await page.getByRole('button',{name:'×',exact:true}).click();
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
console.log('Public desktop/mobile browser tests passed');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});