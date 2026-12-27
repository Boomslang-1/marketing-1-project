// The build prepends the static file map, security helpers and commerce module.
const quotas = {event:100,lead:6,checkout:8,balance:8,status:40,recover:6,download:30};
async function api(req,env,ctx,path){
  if(path==='availability'&&req.method==='GET'){
    return response({ready:new URL(req.url).origin===base(env)&&await ready(env),mode:modeOf(env)});
  }
  expect(req.method==='POST',405,'POST required.');
  if(path==='webhooks/paystack')return webhook(req,env,ctx);
  expect(Object.hasOwn(quotas,path),404,'Route unavailable.');
  const origin=new URL(req.url).origin;
  expect(req.headers.get('Origin')===origin&&(!env.SITE_URL||env.SITE_URL===origin),403,'Use the original website to submit this form.');
  expect(req.headers.get('Content-Type')?.split(';')[0].trim()==='application/json',415,'JSON required.');
  const data=parse(await rawBody(req,8192));
  expect(env.DB,503,'Storage is unavailable. Please email hello@fourhouses.casa.');
  await limit(env,req,path,quotas[path]);
  if(path==='lead')return saveLead(env,data,ctx);
  if(path==='event'){
    expect(['home','concept','quiz_started','quiz_completed','audit_view','sprint_view','page_start','audit_start'].includes(data.event));
    await run(env,"INSERT INTO counters(day,event,source,hits) VALUES(date('now'),?,?,1) ON CONFLICT(day,event,source) DO UPDATE SET hits=hits+1",data.event,sourceOf(data.source));
    return response({ok:true});
  }
  expect(payments(env),503,'Online orders are unavailable. Please email hello@fourhouses.casa.');
  if(path==='checkout'){
    expect(['deposit','audit'].includes(data.product)&&data.terms==='on',400,'Select a product and accept the terms.');
    const p=identity(data,data.product==='audit');
    expect(await ready(env),503,'Checkout is closed. No payment was taken.');
    if(modeOf(env)==='test')expect(p.email===env.TEST_BUYER_EMAIL.toLowerCase(),403,'Test purchases are limited to the configured buyer.');
    return initialize(env,p,data.product);
  }
  if(path==='status')return statusOf(env,req,data,ctx);
  if(path==='recover')return recover(env,req,data,ctx);
  if(path==='download')return download(env,req,data);
  if(path==='balance'){
    const {order}=await authorize(env,req,data);
    expect(order.product==='deposit'&&order.state==='paid'&&order.approved_at,403,'Balance opens after preview approval.');
    expect(await ready(env),503,'Checkout is closed.');
    return initialize(env,{email:order.email,name:order.name,source:order.source},'balance',order.reference);
  }
}
function decodeAsset(value){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(value);
  const raw=atob(value),bytes=new Uint8Array(raw.length);
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  return bytes;
}
function serve(request,env,path){
  expect(['GET','HEAD'].includes(request.method),405,'Method not allowed.');
  const url=new URL(request.url);
  const indexable=env.SITE_URL===url.origin&&env.PUBLIC_SITE==='yes';
  const origin=base(env);
  if(path==='/robots.txt')return new Response(indexable?'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /receipt\nSitemap: '+origin+'/sitemap.xml\n':'User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}});
  if(path==='/sitemap.xml')return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+INDEXABLE.map(p=>'<url><loc>'+origin+p+'</loc></url>').join('')+'</urlset>',{headers:{'Content-Type':'application/xml'}});
  if(path==='/index.html'||path.length>1&&path.endsWith('/')&&Object.hasOwn(ASSETS,path.slice(0,-1))){
    url.pathname=path==='/index.html'?'/':path.slice(0,-1);
    return Response.redirect(url.href,301);
  }
  const found=Object.hasOwn(ASSETS,path)&&path!=='/404';
  const [mime,value,bin]=ASSETS[found?path:'/404'];
  const html=mime.startsWith('text/html');
  const headers={'Content-Type':mime,'Cache-Control':html?'no-cache':'public,max-age=3600'};
  if(!indexable||!found||html&&!INDEXABLE.includes(path))headers['X-Robots-Tag']='noindex, nofollow';
  const body=bin?decodeAsset(value):html?value.replaceAll('https://fourhouses.casa',origin):value;
  return new Response(body,{status:found?200:404,headers});
}
export default {
  async fetch(request,env,ctx){
    try{
      const path=new URL(request.url).pathname;
      const result=path.startsWith('/api/')?await api(request,env,ctx,path.slice(5)):serve(request,env,path);
      return protect(result,request);
    }catch(e){
      const known=e instanceof PublicError;
      if(!known)console.error('Request processing failed',e?.name);
      return protect(response({error:known?e.message:'Something went wrong. If charged, check your order email before trying again.'},known?e.status:503),request);
    }
  },
  async scheduled(_event,env,ctx){ctx.waitUntil(maintain(env,ctx))}
};
