import {createHash} from 'node:crypto';
import {readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync, existsSync, cpSync} from 'node:fs';
import {extname} from 'node:path';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const utf = name => readFileSync(name,'utf8');
const out = 'dist/';
rmSync(out,{recursive:true,force:true});
mkdirSync(out+'server',{recursive:true});
if(existsSync('.openai/hosting.json')){
  cpSync('.openai/hosting.json',out+'.openai/hosting.json');
}
cpSync('drizzle',out+'drizzle',{recursive:true});
const content={};
const mimes={'.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.ttf':'font/ttf','.txt':'text/plain; charset=utf-8'};
for(const name of readdirSync('public',{recursive:true})){
  const f = name.replaceAll('\\','/');
  const ext=extname(f);
  if(!mimes[ext]) continue;
  if(!/^(assets\/[\w.-]+|favicon\.svg|script\.js|quiz\.js|style\.css)$/.test(f))throw Error('Review unexpected public asset '+f);
  const bin=['.webp','.jpg','.ttf'].includes(ext);
  content['/'+f]=[mimes[ext],readFileSync('public/'+f,bin?'base64':'utf8'),bin];
}
// A changed CSS or JS file gets a fresh URL as part of each build.
const assetVersion=createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0,12);
content['/script.js'][1]=content['/script.js'][1].replace("'./quiz.js'","'./quiz.js?v="+assetVersion+"'");
const pages = JSON.parse(utf('pages.json'));
const part = name => utf('views/'+name+'.html').trim();
for(const [url,[name,title,description,layout]] of Object.entries(pages)){
  const noindex=layout==='private'||layout==='demo';
  const head=part('head').replace('/style.css','/style.css?v='+assetVersion).replace('/script.js','/script.js?v='+assetVersion).replaceAll('@@title',title).replaceAll('@@description',description)
        .replaceAll('@@path',url).replace('@@robots', noindex?'noindex,nofollow':'index,follow');
  const body = utf('public/'+name+'.html').replace(/@@include\(([\w-]+)\)/g,(_,n)=>part(n));
  const html=head+(layout==='demo' ? body : part('header')+body+part('footer'))+'</body></html>';
  if(html.includes('@@'))throw Error('Unexpanded page '+name);
  content[url]=['text/html; charset=utf-8',html,false];
}
const indexable=Object.entries(pages).filter(([,p])=>!p[3]).map(([u])=>u);
const worker = ['security','commerce','index'].map(f=>utf('worker/'+f+'.js')).join('\n');
writeFileSync(out+'server/index.js','const ASSETS='+JSON.stringify(content)+';\nconst INDEXABLE='+JSON.stringify(indexable)+';\n'+worker);
console.log('Built the Worker with '+Object.keys(pages).length+' pages and '+Object.keys(content).length+' routes.');
