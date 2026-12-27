import {existsSync, readFileSync,writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline/promises';
import {stdin as input, stdout as output} from 'node:process';
const cli=createInterface({input,output});
try{
  if(existsSync('wrangler.toml'))throw Error('wrangler.toml already exists. Edit its settings directly.');
  const uuid=(await cli.question('D1 database ID from wrangler d1 create: ')).trim();
  if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(uuid))throw Error('Enter the full D1 UUID.');
  const sub=(await cli.question('Your workers.dev subdomain only (without .workers.dev): ')).trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9-]{0,60}$/.test(sub))throw Error('Use the short subdomain label.');
  const config=readFileSync('wrangler.example.toml','utf8').replace('D1_DATABASE_UUID',uuid).replace('your-subdomain',sub);
  writeFileSync('wrangler.toml',config,{flag:'wx'});
  console.log('Created wrangler.toml. Checkout is disabled. Verify the email addresses and URL.');
}finally{cli.close()}
