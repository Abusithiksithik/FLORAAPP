import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
const {Pool}=pg;
const here=path.dirname(fileURLToPath(import.meta.url));
const sql=fs.readFileSync(path.resolve(here,'../sql/001_init.sql'),'utf8');
const pool=new Pool({connectionString:process.env.DATABASE_URL});
try{await pool.query(sql);console.log('Floral ID schema created/verified. Existing public tables were not changed.');}finally{await pool.end();}
