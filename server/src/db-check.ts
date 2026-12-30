// Read-only report: which database, which tables, how many rows. Changes nothing.
import 'dotenv/config';
import pg from 'pg';
const client=new pg.Client({connectionString:process.env.DATABASE_URL});
await client.connect();
try{
  await client.query('BEGIN READ ONLY');
  console.table((await client.query(`SELECT current_database() database, current_user db_user, inet_server_addr() server, (SELECT rolsuper FROM pg_roles WHERE rolname=current_user) superuser`)).rows);
  const t=await client.query(`SELECT table_schema s, table_name t, string_agg(column_name,', ' ORDER BY ordinal_position) cols FROM information_schema.columns WHERE table_schema NOT IN ('pg_catalog','information_schema') GROUP BY 1,2 ORDER BY 1,2`);
  for(const {s,t:name,cols} of t.rows){
    const q=`"${s.replace(/"/g,'""')}"."${name.replace(/"/g,'""')}"`;
    await client.query('SAVEPOINT c');
    let rows='no permission';
    try{rows=(await client.query(`SELECT count(*) n FROM ${q}`)).rows[0].n;}catch{await client.query('ROLLBACK TO SAVEPOINT c');}
    console.log(`\n${s}.${name}  rows: ${rows}\n  ${cols}`);
  }
}finally{await client.query('ROLLBACK');await client.end();}
