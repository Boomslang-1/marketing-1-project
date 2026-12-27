import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
// Small D1-compatible adapter for local previews and tests. No network access.
export function localDB(file=':memory:'){
  const db=new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON;CREATE TABLE IF NOT EXISTS _local_migrations (name TEXT PRIMARY KEY)');
  for(const f of readdirSync('drizzle').filter(v=>v.endsWith('.sql')).sort()){
    if(db.prepare('SELECT 1 FROM _local_migrations WHERE name=?').get(f))continue;
    db.exec('BEGIN;'+readFileSync('drizzle/'+f,'utf8'));
    db.prepare('INSERT INTO _local_migrations(name) VALUES(?)').run(f);db.exec('COMMIT');
  }
  const prepare=sql=>({bind(...params){
    const q=db.prepare(sql);
    return {first:()=>q.get(...params)||null,all:()=>({results:q.all(...params)}),run:()=>({meta:q.run(...params)})};
  }});
  return {prepare,batch(queries){
    db.exec('BEGIN');
    try{const res=queries.map(q=>q.run());db.exec('COMMIT');return res}
    catch(e){db.exec('ROLLBACK');throw e}
  },close:()=>db.close()};
}
