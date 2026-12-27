// Shared by the Worker entry point, payment service and scheduled job.
const enc = new TextEncoder();
const epoch = () => Math.floor(Date.now()/1000);
const makeId = () => 'FH-'+crypto.randomUUID().replaceAll('-','');
const validId = ref => typeof ref==='string' && /^FH-[a-f0-9]{32}$/.test(ref);
const emailPattern=/^[a-z0-9][a-z0-9._%+'-]{0,63}@[a-z0-9.-]+\.[a-z]{2,63}$/i;
const assets = {pdf:['Four-Houses-Audit.pdf','application/pdf'], notion:['Four-Houses-Audit.md','text/markdown; charset=utf-8']};
const price = {deposit:12450,balance:12450,audit:10000};
const prices = {deposit:'$124.50 landing page deposit',balance:'$124.50 final payment',audit:'$100 Brand & Growth Audit'};
const sourceOf = v => ['x','email','linkedin','instagram','referral','direct'].includes(v)?v:'other';
const policyVersion='2026-12-22';
const base = env=>env.SITE_URL||'https://fourhouses.casa';
const modeOf = env=>env.PAYSTACK_SECRET_KEY?.startsWith('sk_live_')?'live':'test';
const mailEnabled = env=>Boolean(env.RESEND_API_KEY&&emailPattern.test(env.EMAIL_FROM)&&emailPattern.test(env.OWNER_EMAIL));
const payments = env=>Boolean(env.DB&&env.SITE_URL&&/^https:\/\/[a-z\d.-]+$/i.test(env.SITE_URL)&&
  /^sk_(test|live)_\S+$/.test(env.PAYSTACK_SECRET_KEY||'')&&env.ACCESS_SECRET?.length>=32&&
  (env.PAYSTACK_WEBHOOK_SECRET?.startsWith('whsec_')||env.ALLOW_LEGACY_WEBHOOK==='yes'));
const objectKey=(env,key)=>modeOf(env)==='test'?'test/'+key:key;
async function ready(env){
  if(!payments(env)||!mailEnabled(env)||!env.BUCKET||env.CHECKOUT_MODE!==modeOf(env))return false;
  if(modeOf(env)==='test'&&!emailPattern.test(env.TEST_BUYER_EMAIL||''))return false;
  const files=await Promise.all(Object.values(assets).map(([key])=>env.BUCKET.head(objectKey(env,key))));
  return files.every(item=>item&&item.size>=1000&&item.size<15*1024*1024);
}
class PublicError extends Error{constructor(status,message){super(message);this.status=status}}
function expect(ok,status=400,message='Please check your details and try again.'){
  if(!ok)throw new PublicError(status,message);
}
const queryDB=(env,sql,...values)=>env.DB.prepare(sql).bind(...values);
const one=(env,sql,...values)=>queryDB(env,sql,...values).first();
const run=(env,sql,...values)=>queryDB(env,sql,...values).run();
const findOrder=(env,id)=>one(env,'SELECT * FROM orders WHERE reference=?',id);
function response(data,status=200,headers={}){
  return Response.json(data,{status,headers:{'Cache-Control':'no-store',...headers}});
}
function protect(r,request){
  const h=new Headers(r.headers);
  h.set('X-Content-Type-Options','nosniff');
  h.set('X-Frame-Options','DENY');
  h.set('Referrer-Policy','no-referrer');
  h.set('Permissions-Policy','camera=(),microphone=(),geolocation=(),payment=()');
  h.set('Content-Security-Policy',"default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'");
  h.set('Cross-Origin-Resource-Policy','same-origin');
  if(request.url.startsWith('https:'))h.set('Strict-Transport-Security','max-age=31536000');
  if(!h.has('Cache-Control'))h.set('Cache-Control','no-store');
  return new Response(request.method==='HEAD'?null:r.body,{status:r.status,headers:h});
}
async function rawBody(req,max){
  expect(Number(req.headers.get('Content-Length')||0)<=max,413,'Request too large.');
  const reader=req.body?.getReader();expect(reader);
  let count=0,parts=[];
  while(true){
    const {done,value}=await reader.read();if(done)break;
    count+=value.byteLength;
    if(count>max){await reader.cancel();throw new PublicError(413,'Request too large.')}
    parts.push(value);
  }
  const bytes=new Uint8Array(count);let index=0;
  for(const block of parts){bytes.set(block,index);index+=block.length}
  return bytes;
}
function parse(bytes){
  let data;
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{throw new PublicError(400,'Invalid JSON.')}
  expect(data&&typeof data==='object'&&!Array.isArray(data));return data;
}
function field(value,min,max){
  const text=(typeof value==='string'?value:'').trim();
  expect(text.length>=min&&text.length<=max&&!/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(text));return text;
}
function identity(data,audit=false){
  expect(!data.fax);
  const email=field(data.email,6,200).toLowerCase(),name=field(data.name,2,80);
  const profile=field(data.profile,data.type==='teardown'?2:0,200);
  expect(emailPattern.test(email)&&!email.includes('..')&&!/[\r\n]/.test(name+profile),400,'Enter a valid name, email and profile.');
  return {email,name,profile,brief:audit?'':field(data.message,10,1600),source:sourceOf(data.source)};
}
function hex(bytes){return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('')}
async function hmac(secret,bytes,signature=null,hash='SHA-256'){
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash},false,['sign','verify']);
  if(signature===null)return hex(await crypto.subtle.sign('HMAC',key,bytes));
  if(!/^[a-f0-9]+$/.test(signature)||signature.length!==(hash==='SHA-512'?128:64))return false;
  return crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),b=>parseInt(b,16)),bytes);
}
async function authenticWebhook(env,req,raw){
  // A configured timestamped secret always wins. Never fall back after a failed check.
  if(env.PAYSTACK_WEBHOOK_SECRET){
    const fields=(req.headers.get('Paystack-Signature')||'').split(',').map(v=>v.trim());
    const times=fields.filter(v=>v.startsWith('t='));
    const t=times[0]?.slice(2);
    if(times.length!==1||!/^\d{10}$/.test(t)||Math.abs(epoch()-Number(t))>300)return false;
    const prefix=enc.encode(t+'.'),signed=new Uint8Array(prefix.length+raw.length);signed.set(prefix);signed.set(raw,prefix.length);
    for(const entry of fields){
      const sig=/^v1=whk_[\w-]+:([0-9a-f]{128})$/.exec(entry)?.[1];
      if(sig&&await hmac(env.PAYSTACK_WEBHOOK_SECRET,signed,sig,'SHA-512'))return true;
    }
    return false;
  }
  return env.ALLOW_LEGACY_WEBHOOK==='yes'&&hmac(env.PAYSTACK_SECRET_KEY,raw,req.headers.get('x-paystack-signature')||'','SHA-512');
}
async function signAccess(env,id,purpose,until){
  const signature=await hmac(env.ACCESS_SECRET,enc.encode([purpose,id,until].join('.')));
  return id+'.'+until+'.'+signature;
}
async function verifyAccess(env,id,purpose,token){
  if(typeof token!=='string')return false;
  const parts=token.split('.'),[ref,until,sig]=parts;
  return parts.length===3&&ref===id&&/^\d{10}$/.test(until)&&Number(until)>epoch()&&
     hmac(env.ACCESS_SECRET,enc.encode([purpose,id,until].join('.')),sig);
}
async function cookie(env,id){
  const token=await signAccess(env,id,'session',epoch()+86400);
  return {'Set-Cookie':'__Host-fh-'+id+'='+token+'; Max-Age=86400; HttpOnly; Secure; SameSite=Lax; Path=/'};
}
async function authorize(env,req,{reference,token}){
  const denied='Open your private order email or request a new link below.';
  expect(validId(reference),403,denied);
  const key='__Host-fh-'+reference+'=';
  const session=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(key))?.slice(key.length);
  const fromEmail=await verifyAccess(env,reference,'email',token);
  expect(fromEmail||await verifyAccess(env,reference,'session',session),403,denied);
  const order=await findOrder(env,reference);
  expect(order&&order.mode===modeOf(env)&&order.state!=='revoked',403,denied);
  return {order,headers:fromEmail?await cookie(env,reference):{}};
}
async function limit(env,req,route,max,seconds=600,additional=''){
  const bucket=Math.floor(epoch()/seconds);
  const ip=req.headers.get('CF-Connecting-IP')||'shared';
  const data=[route,bucket,additional||ip].join('|');
  const key=env.ACCESS_SECRET?await hmac(env.ACCESS_SECRET,enc.encode(data)):hex(await crypto.subtle.digest('SHA-256',enc.encode(data)));
  const row=await one(env,'INSERT INTO limits(key,hits,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET hits=hits+1 RETURNING hits',key,(bucket+1)*seconds);
  expect(row.hits<=max,429,'Too many attempts. Please wait a few minutes and try again.');
}
