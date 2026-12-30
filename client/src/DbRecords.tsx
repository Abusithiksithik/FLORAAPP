import { useEffect, useState } from 'react';

type Data = { columns: { name: string; image: boolean }[]; rows: Record<string, any>[]; total: number };
const get = async (url: string) => {
  const r = await fetch('/api/db' + url, { headers: { Authorization: `Bearer ${sessionStorage.getItem('floral_token') || ''}` } });
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || 'Could not read the database.');
  return r;
};

function Photo({ url }: { url: string }) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made = '', live = true;
    get(url).then(r => r.blob()).then(b => { if (live) setSrc(made = URL.createObjectURL(b)); }).catch(() => live && setFailed(true));
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [url]);
  if (failed) return <span className="muted">Cannot show</span>;
  return src ? <a href={src} target="_blank" rel="noreferrer"><img className="db-photo" src={src} alt="Plant" /></a> : <span className="muted">Loading…</span>;
}

export default function DbRecords() {
  const [tables, setTables] = useState<string[]>([]);
  const [table, setTable] = useState('');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [data, setData] = useState<Data>();
  const [err, setErr] = useState('');
  useEffect(() => {
    get('/tables').then(r => r.json()).then((t: string[]) => {
      setTables(t);
      setTable(t.find(x => x === 'public.notes_attachments') || t[0] || '');
    }).catch(e => setErr(e.message));
  }, []);
  useEffect(() => {
    if (!table) return;
    let live = true;
    setData(undefined);
    const timer = setTimeout(() => {
      get(`/rows?${new URLSearchParams({ table, q, offset: String(offset) })}`).then(r => r.json())
        .then(d => { if (live) { setData(d); setErr(''); } }).catch(e => live && setErr(e.message));
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [table, q, offset]);
  return <>
    <div className="page-heading"><div><h2>Database records</h2><p>Live, read-only view of the tables in your database.</p></div></div>
    {err && <div className="error">{err}</div>}
    <div className="panel db-bar">
      <select aria-label="Table" value={table} onChange={e => { setTable(e.target.value); setOffset(0); setQ(''); }}>{tables.map(t => <option key={t}>{t}</option>)}</select>
      <input placeholder="Search this table…" value={q} onChange={e => { setQ(e.target.value); setOffset(0); }} />
    </div>
    <div className="panel">
      <div className="db-bar">
        <span>{data ? `${data.total} records` : 'Loading…'}</span>
        <button disabled={!offset} onClick={() => setOffset(offset - 25)}>Previous</button>
        <button disabled={!data || offset + 25 >= data.total} onClick={() => setOffset(offset + 25)}>Next</button>
      </div>
      <div className="db-scroll"><table>
        <thead><tr>{data?.columns.map(c => <th key={c.name}>{c.name}</th>)}</tr></thead>
        <tbody>{data?.rows.map(row => <tr key={row._row}>{data.columns.map(c => <td key={c.name}>
          {!c.image ? row[c.name] ?? '—' : row[c.name]
            ? <Photo url={`/image?${new URLSearchParams({ table, column: c.name, row: row._row })}`} />
            : <span className="muted">No photo</span>}
        </td>)}</tr>)}</tbody>
      </table></div>
    </div>
  </>;
}
