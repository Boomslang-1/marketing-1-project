import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
const ref=process.argv[2];
if(!/^FH-[a-f0-9]{32}$/.test(ref)||process.argv[3]!=='--client-approved')throw Error('After written sign-off use npm run approve -- FH-reference --client-approved');
const mode=readFileSync('wrangler.toml','utf8').match(/^CHECKOUT_MODE\s*=\s*"(test|live)"/m)?.[1];
if(!mode)throw Error('The configured checkout mode must be test or live.');
// The reference and mode are strictly validated before insertion. Owner runs this via authenticated Wrangler only.
const sql=[
  "UPDATE orders SET approved_at=COALESCE(approved_at,unixepoch()) WHERE reference='"+ref+"' AND mode='"+mode+"' AND state='paid' AND product='deposit'",
  "INSERT OR IGNORE INTO mail(id,kind,item,created) SELECT 'approved-'||reference,'approved',reference,unixepoch() FROM orders WHERE reference='"+ref+"' AND mode='"+mode+"' AND state='paid' AND product='deposit' AND approved_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM orders b WHERE b.parent='"+ref+"' AND b.state='paid')",
  "SELECT reference,state,approved_at FROM orders WHERE reference='"+ref+"' AND mode='"+mode+"' AND product='deposit'"
].join('; ');
const windows=process.platform==='win32';
const args=['wrangler@4','d1','execute','DB','--remote','--command',windows?'"'+sql+'"':sql];
const p=spawnSync('npx',args,{stdio:'inherit',shell:windows});
if(p.error)throw p.error;
process.exitCode=p.status??1;
