import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac,randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {localDB} from '../scripts/local-db.mjs';
import worker from '../dist/server/index.js';
import {questions,score} from '../public/quiz.js';

const origin='https://example.org', buyer='qa@example.org';
const form={product:'deposit',name:'Sample Customer',message:'One coaching service for new managers',email:buyer,terms:'on',source:'x'};
const secret=()=>randomBytes(32).toString('hex');
const epoch=()=>Math.floor(Date.now()/1000);
const payload=(body)=>JSON.stringify(body);
function fixture(t){
  const env={DB:localDB(),BUCKET:{
    head:async key=>({size:2048,key}),
    get:async key=>({body:key})
  },SITE_URL:origin,OWNER_EMAIL:'owner@example.org',EMAIL_FROM:'orders@example.org',ACCESS_SECRET:secret(),RESEND_API_KEY:secret(),
    PAYSTACK_SECRET_KEY:'sk_test_'+secret(),PAYSTACK_WEBHOOK_SECRET:'whsec_'+secret(),CHECKOUT_MODE:'test',TEST_BUYER_EMAIL:buyer,PUBLIC_SITE:'yes'};
  const jobs=[],mail=[],charges=new Map(),sent=[];
  const ctx={waitUntil:p=>jobs.push(p)};
  const drain=async()=>{while(jobs.length)await jobs.shift()};
  const opts={failMail:false,changes:{},initURL:'https://checkout.paystack.com/test',failVerify:false};
  const get=(sql,...params)=>env.DB.prepare(sql).bind(...params).first();
  const run=(sql,...params)=>env.DB.prepare(sql).bind(...params).run();
  const old=globalThis.fetch;
  t.after(()=>{globalThis.fetch=old;env.DB.close()});
  globalThis.fetch=async(url,init)=>{
    const args=JSON.parse(init.body||'{}');
    if(url==='https://api.resend.com/emails'){
      if(opts.failMail)return Response.json({error:'mail failed'},{status:503});
      mail.push(args);sent.push(init.headers['Idempotency-Key']);return Response.json({id:secret()});
    }
    assert.equal(init.headers.Authorization,'Bearer '+env.PAYSTACK_SECRET_KEY);
    if(url==='https://api.paystack.co/transaction/initialize'){
      charges.set(args.reference,args);
      return Response.json({status:true,data:{authorization_url:opts.initURL,reference:args.reference}});
    }
    assert.match(url,/^https:\/\/api\.paystack\.co\/transaction\/verify\//);
    if(opts.failVerify)return Response.json({status:false},{status:503});
    const d=charges.get(url.split('/').pop());
    return Response.json({status:true,data:{reference:d.reference,domain:'test',status:'success',currency:d.currency,amount:+d.amount,customer:{email:d.email},...opts.changes}});
  };
  async function send(path,data,headers={}){
    const req=new Request(origin+path,data===undefined?{}:{method:'POST',body:typeof data==='string'?data:payload(data),
      headers:{Origin:origin,'Content-Type':'application/json',...headers}});
    const res=await worker.fetch(req,env,ctx);await drain();return res;
  }
  async function start(product='deposit'){
    const res=await send('/api/checkout',{...form,product,amount:1,currency:'NGN'});
    assert.equal(res.status,201,await res.clone().text());const id=[...charges.keys()].at(-1);
    const cookie=res.headers.get('set-cookie');assert.match(cookie,/HttpOnly; Secure; SameSite=Lax; Path=\//);
    return {reference:id,auth:{Cookie:cookie.split(';')[0]}};
  }
  function hook(id,options={}){
    const body=payload({event:options.event||'charge.success',data:{reference:id}}),time=options.time??epoch();
    const sig=createHmac('sha512',options.secret||env.PAYSTACK_WEBHOOK_SECRET).update(time+'.'+body).digest('hex');
    return send('/api/webhooks/paystack',body,{'Paystack-Signature':'t='+time+',v1=whk_first:'+'0'.repeat(128)+',v1=whk_next:'+sig});
  }
  return {env,ctx,drain,mail,sent,charges,send,opts,get,run,start,hook};
}

test('Every route builds. Internal links and anchors exist, images have alt attributes, no public paid assets',async t=>{
  const {send}=fixture(t),pages=JSON.parse(readFileSync('pages.json','utf8')),docs={};
  for(const path in pages){
    const r=await send(path);assert.equal(r.status,path==='/404'?404:200);
    const html=docs[path]=await r.text();
    assert.equal((html.match(/<h1[> ]/g)||[]).length,1,path);
    assert.match(html,/lang="en"/);assert.match(html,/id="main"/);
    assert.doesNotMatch(html,/notion\.site|paystack\.shop|sk_live_|whsec_|@@|\/Four-Houses-Audit\./);
    for(const img of html.matchAll(/<img [^>]+>/g))assert.match(img[0],/ alt="/);
    assert.match(r.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
    assert.equal(r.headers.get('x-content-type-options'),'nosniff');
  }
  for(const [path,html] of Object.entries(docs)){
    for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      const url=new URL(href,origin+path);if(url.origin!==origin)continue;
      if(!docs[url.pathname])assert.equal((await send(url.pathname)).status,200,path+' '+href);
      if(url.hash)assert.ok(docs[url.pathname].includes('id="'+url.hash.slice(1)+'"'),path+' '+href);
    }
  }
  for(const old of ['/audit-unlocked.html','/Four-Houses-Audit.pdf','/four-houses-BA-v1.pdf','/Four-Houses-Audit.md','/.env','/worker/security.js','/drizzle/0001_store.sql','/_qa'])assert.equal((await send(old)).status,404);
  assert.equal((await send('/receipt')).headers.get('X-Robots-Tag'),'noindex, nofollow');
  assert.match(await (await send('/sitemap.xml')).text(),/\/sprint/);
  assert.doesNotMatch(await (await send('/sitemap.xml')).text(),/receipt|\/work\//);
});
test('All 256 quiz paths including four-way ties, perfect scores and each sole low score',()=>{
  for(let i=0;i<256;i++){
    const answers=[i>>6,(i>>4)&3,(i>>2)&3,i&3],r=score(answers);
    assert.equal(r.total,answers.reduce((a,b)=>a+b));
    const lowest=answers.slice().sort()[0];
    assert.deepEqual(r.focus,questions.flatMap(([name],j)=>answers[j]===lowest&&lowest<3?[name]:[]));
  }
  assert.throws(()=>score([1,2,3]));assert.throws(()=>score([0,1,2,4]));
});
test('Server price, consent, test restrictions, checkout host and fail-closed configuration',async t=>{
  const {start,charges,send,env,opts}=fixture(t);
  assert.equal((await send('/api/checkout',{...form,terms:'off'})).status,400);
  assert.equal((await send('/api/checkout',{...form,email:'other@example.org'})).status,403);
  const {reference}=await start();const c=charges.get(reference);
  assert.equal(c.amount,'12450');assert.equal(c.currency,'USD');assert.equal(c.callback_url,origin+'/receipt');
  opts.initURL='https://wrong.example.com/';assert.equal((await send('/api/checkout',form)).status,502);
  env.BUCKET.head=async()=>null;
  assert.equal((await (await send('/api/availability')).json()).ready,false);
  assert.equal((await send('/api/checkout',form)).status,503);
  delete env.PAYSTACK_SECRET_KEY;assert.equal((await send('/api/checkout',form)).status,503);
});
test('Deposit, approval, balance reuse and final handover',async t=>{
  const {start,charges,send,run,get,mail}=fixture(t);
  const {reference,auth}=await start();
  assert.equal((await send('/api/download',{reference,file:'pdf'},auth)).status,403);
  assert.equal((await send('/api/status',{reference})).status,403);
  const data=await (await send('/api/status',{reference},auth)).json();
  assert.ok(data.paid&&data.files&&!data.balance);
  assert.equal((await send('/api/balance',{reference},auth)).status,403);
  run('UPDATE orders SET approved_at=unixepoch() WHERE reference=?',reference);
  assert.equal((await (await send('/api/status',{reference},auth)).json()).balance,true);
  const second=await send('/api/balance',{reference},auth);
  assert.equal(second.status,201);
  assert.equal((await send('/api/balance',{reference},auth)).status,200);
  assert.equal(charges.size,2);
  const child=get('SELECT * FROM orders WHERE parent=?',reference);
  assert.equal(child.amount,12450);
  const session={Cookie:second.headers.get('set-cookie').split(';')[0]};
  const final=await (await send('/api/status',{reference:child.reference},session)).json();assert.ok(final.paid&&!final.files);
  assert.equal((await send('/api/balance',{reference},auth)).status,409);
  assert.equal(get("SELECT sum(amount) AS total FROM orders WHERE state='paid'").total,24900);assert.equal(mail.length,4);
});
test('Standalone audit, separate test files, email access, replay-safe webhook and session renewal',async t=>{
  const {start,charges,send,hook,mail,sent}=fixture(t);
  const {reference,auth}=await start('audit');assert.equal(charges.get(reference).amount,'10000');
  assert.equal((await hook(reference)).status,200);assert.equal((await hook(reference)).status,200);
  assert.equal((await send('/api/status',{reference},auth)).status,200);
  assert.equal(mail.length,2);assert.equal(new Set(sent).size,2);
  const token=mail.find(m=>m.to[0]===buyer).text.split('#')[1].split('\n')[0];
  assert.equal((await send('/api/status',{reference,token:token+'1'})).status,403);
  const verified=await send('/api/status',{reference,token});assert.equal(verified.status,200);
  const headers={Cookie:verified.headers.get('set-cookie').split(';')[0]};
  for(const file of ['notion','pdf']){
    assert.equal((await send('/api/download',{reference,file})).status,403);
    const d=await send('/api/download',{reference,file},headers);assert.equal(d.status,200);
    assert.equal(d.headers.get('cache-control'),'private, no-store');
    assert.match(await d.text(),/^test\/Four-Houses-Audit\./);
  }
  assert.equal((await send('/api/download',{reference,file:'other'},headers)).status,404);
  await send('/api/recover',{reference,email:'wrong@example.com'});assert.equal(mail.length,2);
  await send('/api/recover',{reference,email:buyer});assert.equal(mail.length,3);
  await hook(reference,{event:'refund.processed'});await hook(reference);
  assert.equal((await send('/api/download',{reference,file:'pdf'},headers)).status,403);
});
test('Reject wrong verification values, including live/test mismatch, and never grant pending payments',async t=>{
  const {start,send,opts,mail}=fixture(t);
  const {reference,auth}=await start('audit');
  for(const changes of [{reference:'other'},{amount:1},{currency:'NGN'},{customer:{email:'another@example.com'}},{domain:'live'}]){
    opts.changes=changes;assert.equal((await send('/api/status',{reference},auth)).status,409);
  }
  opts.changes={status:'failed'};assert.equal((await (await send('/api/status',{reference},auth)).json()).paid,false);
  assert.equal((await send('/api/download',{reference,file:'pdf'},auth)).status,403);assert.equal(mail.length,0);
});
test('Webhook timestamp, wrong signature, opt-in legacy signature and recoverable verification outage',async t=>{
  const {start,hook,send,env,opts,mail}=fixture(t);
  const {reference}=await start();
  assert.equal((await hook(reference,{time:epoch()-600})).status,401);
  assert.equal((await hook(reference,{secret:secret()})).status,401);
  opts.failVerify=true;assert.equal((await hook(reference)).status,502);assert.equal(mail.length,0);
  const body=payload({event:'charge.success',data:{reference}});
  const headers={'x-paystack-signature':createHmac('sha512',env.PAYSTACK_SECRET_KEY).update(body).digest('hex')};
  env.ALLOW_LEGACY_WEBHOOK='yes';assert.equal((await send('/api/webhooks/paystack',body,headers)).status,401);
  delete env.PAYSTACK_WEBHOOK_SECRET;opts.failVerify=false;assert.equal((await send('/api/webhooks/paystack',body,headers)).status,200);assert.equal(mail.length,2);
});
test('Contact validation, rate limits, acquisition source and queued owner mail',async t=>{
  const {send,get,mail}=fixture(t);
  const d={...form,type:'teardown',profile:'@studio'};
  assert.equal((await send('/api/lead',d,{Origin:'https://other.example'})).status,403);
  assert.equal((await send('/api/lead',{...d,fax:'trap'})).status,400);
  assert.equal((await send('/api/lead',{...d,profile:''})).status,400);
  assert.equal((await send('/api/lead',d)).status,201);assert.equal(mail.length,1);
  assert.equal(get('SELECT source FROM leads').source,'x');
  assert.equal((await send('/api/event',{event:'home',source:'linkedin'})).status,200);
  assert.equal((await send('/api/event',{event:'paid'})).status,400);
  for(let i=0;i<3;i++)await send('/api/lead',d);
  assert.equal((await send('/api/lead',d)).status,429);
  assert.equal((await send('/api/event','x'.repeat(8193))).status,413);
});
test('A failed email leaves a durable job and the scheduled worker retries',async t=>{
  const {env,opts,mail,send,get,run,ctx,drain}=fixture(t);
  opts.failMail=true;
  await send('/api/lead',{...form,type:'sprint'});assert.equal(mail.length,0);
  assert.equal(get('SELECT attempts FROM mail').attempts,1);
  opts.failMail=false;run('UPDATE mail SET next_try=0');
  await worker.scheduled({},env,ctx);await drain();assert.equal(mail.length,1);assert.ok(get('SELECT sent FROM mail').sent);
});
test('Missed webhook and closed browser recovered through scheduled verification',async t=>{
  const {env,ctx,drain,start,get,run,mail}=fixture(t);
  const {reference}=await start('audit');
  run('UPDATE orders SET verify_after=0');
  await worker.scheduled({},env,ctx);await drain();
  assert.equal(get('SELECT state FROM orders WHERE reference=?',reference).state,'paid');
  assert.equal(mail.length,2);
  await worker.scheduled({},env,ctx);await drain();assert.equal(mail.length,2);
});
test('Access expires, a different order cannot reuse a session and disputes block files',async t=>{
  const {start,send,env,hook}=fixture(t);
  const first=await start('audit'),second=await start('deposit');
  await hook(first.reference);await hook(second.reference);
  assert.equal((await send('/api/download',{reference:second.reference,file:'pdf'},first.auth)).status,403);
  const exp=epoch()-30;
  const sig=createHmac('sha256',env.ACCESS_SECRET).update('email.'+first.reference+'.'+exp).digest('hex');
  assert.equal((await send('/api/status',{reference:first.reference,token:first.reference+'.'+exp+'.'+sig})).status,403);
  await hook(first.reference,{event:'charge.dispute.create'});
  assert.equal((await send('/api/download',{reference:first.reference,file:'pdf'},first.auth)).status,403);
});
