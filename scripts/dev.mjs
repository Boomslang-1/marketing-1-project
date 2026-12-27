import {createServer} from 'node:http';
import {mkdirSync} from 'node:fs';
import {localDB} from './local-db.mjs';
import './build.mjs';
const worker=(await import('../dist/server/index.js')).default;
mkdirSync('.local',{recursive:true});
const env={DB:localDB('.local/preview.sqlite')};
const port=Number(process.env.PORT||process.argv.find((v,i,a)=>a[i-1]==='--port')||5173);
createServer(async (req,res)=>{
  try{
    const {headers,method}=req;
    if(req.url==='/_qa'){
      res.setHeader('Content-Type','text/html');
      res.end('<title>Local responsive checks</title><style>body{margin:0;background:#bbb}iframe{border:none;vertical-align:top;margin:3px;height:880px}</style>'+[320,390,768,1024].map(w=>'<iframe width="'+w+'" src="/" title="Width '+w+'"></iframe>').join(''));return;
    }
    const origin=headers.origin;
    const proto=origin?.startsWith('https:')?'https':'http';
    const request=new Request(proto+'://'+headers.host+req.url,{method,headers,...(['GET','HEAD'].includes(method)?{}:{body:req,duplex:'half'})});
    const r=await worker.fetch(request,env,{waitUntil:p=>p.catch(()=>{})});
    const filtered=new Headers(r.headers);
    if(headers['sec-fetch-dest']==='iframe'&&headers['sec-fetch-site']==='same-origin'){
      filtered.set('X-Frame-Options','SAMEORIGIN');
      filtered.set('Content-Security-Policy',filtered.get('Content-Security-Policy').replace("frame-ancestors 'none'","frame-ancestors 'self'"));
    }
    res.writeHead(r.status,Object.fromEntries(filtered));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500);res.end('Preview failed')}
}).listen(port,'127.0.0.1',()=>console.log('Local preview at http://localhost:'+port+' with SQLite. Payments and email disabled.'));
