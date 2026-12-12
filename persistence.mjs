import {mkdir,writeFile,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {source} from './policy.mjs';
export function storage(dir=process.env.SENTINEL_DATA_DIR||'data'){
 const root=resolve(dir);let db;
 async function connection(){if(!db){await mkdir(root,{recursive:true});db=new DatabaseSync(resolve(root,'sentinel.sqlite'));db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS snapshot (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL);')}return db}
 return {async load(){const conn=await connection(),row=conn.prepare('SELECT payload FROM snapshot WHERE id=1').get();if(!row)return null;const s=JSON.parse(row.payload);source(s.config);if(!Array.isArray(s.telemetry)||!Array.isArray(s.events)||!Array.isArray(s.audit)||!Array.isArray(s.history))throw Error('Invalid state');s.external??=[];return s},async save(state){const conn=await connection();const generated=source(state.config);const tmp=resolve(root,'live-policy.mjs.tmp');await writeFile(tmp,generated,{mode:0o600});await rename(tmp,resolve(root,'live-policy.mjs'));conn.prepare('INSERT OR REPLACE INTO snapshot (id,payload) VALUES (1,?)').run(JSON.stringify(state))}}
}
