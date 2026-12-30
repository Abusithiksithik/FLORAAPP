// Read-only viewer for any table in the connected database (system admin only).
import { Router, type Request, type Response, type NextFunction } from 'express';
import type pg from 'pg';

const id = (s: string) => `"${s.replace(/"/g, '""')}"`;
const secret = /pass|hash|secret|token/i;
type Col = { s: string; t: string; c: string; type: string };

export function dbView(pool: pg.Pool) {
  const router = Router();
  // Only tables that really exist can be asked for
  const columns = async () => (await pool.query<Col>(`SELECT c.table_schema s, c.table_name t, c.column_name c, c.udt_name type
    FROM information_schema.columns c JOIN information_schema.tables b USING (table_schema, table_name)
    WHERE b.table_type='BASE TABLE' AND c.table_schema NOT IN ('pg_catalog','information_schema','tiger','topology')
    AND c.table_name NOT IN ('app_user','spatial_ref_sys') ORDER BY 1,2,c.ordinal_position`)).rows;
  const find = async (req: Request) => (await columns()).filter(c => `${c.s}.${c.t}` === String(req.query.table));
  const run = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => { fn(req, res).catch(next); };

  router.get('/tables', run(async (_req, res) => {
    res.json([...new Set((await columns()).map(c => `${c.s}.${c.t}`))]);
  }));
  router.get('/rows', run(async (req, res) => {
    const cols = (await find(req)).filter(c => !secret.test(c.c));
    if (!cols.length) return res.status(404).json({ error: 'Table not found.' });
    const table = `${id(cols[0].s)}.${id(cols[0].t)}`;
    const select = cols.map(c => c.type === 'bytea' ? `(${id(c.c)} IS NOT NULL) AS ${id(c.c)}`
      : c.type === 'geometry' ? `ST_AsText(${id(c.c)}) AS ${id(c.c)}` : `left(${id(c.c)}::text, 300) AS ${id(c.c)}`);
    const text = cols.filter(c => c.type !== 'bytea').map(c => `${id(c.c)}::text`);
    const q = String(req.query.q || '');
    const where = q && text.length ? `WHERE concat_ws(' ', ${text.join(',')}) ILIKE $1` : '';
    const vals = where ? [`%${q}%`] : [];
    const offset = Math.max(0, Math.trunc(Number(req.query.offset)) || 0);
    const total = (await pool.query(`SELECT count(*)::int n FROM ${table} ${where}`, vals)).rows[0].n;
    const rows = (await pool.query(`SELECT ctid::text AS "_row", ${select.join(',')} FROM ${table} ${where} ORDER BY ctid LIMIT 25 OFFSET ${offset}`, vals)).rows;
    res.json({ columns: cols.map(c => ({ name: c.c, image: c.type === 'bytea' })), rows, total });
  }));
  router.get('/image', run(async (req, res) => {
    const col = (await find(req)).find(c => c.c === req.query.column && c.type === 'bytea' && !secret.test(c.c));
    const row = String(req.query.row);
    if (!col || !/^\(\d+,\d+\)$/.test(row)) return res.status(404).end();
    const data: Buffer | undefined = (await pool.query(`SELECT ${id(col.c)} d FROM ${id(col.s)}.${id(col.t)} WHERE ctid=$1::tid`, [row])).rows[0]?.d;
    if (!data) return res.status(404).end();
    const type = data[0] === 0xff && data[1] === 0xd8 ? 'image/jpeg' : data.subarray(1, 4).toString() === 'PNG' ? 'image/png'
      : data.subarray(8, 12).toString() === 'WEBP' ? 'image/webp' : null;
    if (!type) return res.status(415).end();
    res.set('Cache-Control', 'private, max-age=300').type(type).send(data);
  }));
  return router;
}
