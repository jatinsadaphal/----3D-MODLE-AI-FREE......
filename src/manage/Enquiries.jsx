import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Phone, RefreshCw, Search, Trash2 } from 'lucide-react';
import Dialog from '../ui/Dialog';
import { ask } from './server';
import { THEMES, PROJECT } from '../config/site';
import { longDay, phoneText, shortDay, today } from '../lib/format';
import { say } from '../lib/toast';

const STAGES = [
  ['new', 'New'],
  ['called', 'Called'],
  ['visited', 'Visited'],
  ['booked', 'Booked'],
  ['closed', 'Closed'],
];
const when = (ms) =>
  new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const styleName = (id) => THEMES.find((t) => t.id === id)?.name || '';

function toCsv(leads) {
  // a leading ' keeps spreadsheets from running text that starts like a formula
  const cell = (v) =>
    `"${String(v ?? '')
      .replace(/^[=+\-@\t]/, "'$&")
      .replace(/"/g, '""')}"`;
  const rows = [
    ['Received', 'Name', 'Mobile', 'Visit date', 'Unit', 'Interior', 'Message', 'Status', 'Notes'],
    ...leads.map((l) => [
      new Date(l.created).toLocaleString('en-IN'),
      l.name,
      phoneText(l.phone),
      l.visit,
      l.unit,
      styleName(l.style),
      l.message,
      STAGES.find(([s]) => s === l.status)?.[1],
      l.remark,
    ]),
  ];
  return `\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`;
}

export default function Enquiries({ lost }) {
  const [leads, setLeads] = useState(null);
  const [stage, setStage] = useState('');
  const [find, setFind] = useState('');
  const [openId, setOpenId] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(
    () =>
      ask('GET', 'leads')
        .then((v) => {
          setLeads(v.leads);
          setError('');
        })
        .catch((e) => {
          lost(e);
          setError(e.message);
        }),
    [lost],
  );
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 60e3);
    return () => clearInterval(t);
  }, [load]);

  const list = useMemo(() => {
    const words = find.trim().toLowerCase();
    return (leads || []).filter(
      (l) =>
        (!stage || l.status === stage) &&
        (!words || `${l.name} ${l.phone} ${l.unit} ${l.message} ${l.remark}`.toLowerCase().includes(words)),
    );
  }, [leads, stage, find]);
  const open = leads?.find((l) => l.id === openId);
  const save = async (id, change) => {
    try {
      const v = await ask('PATCH', `leads/${id}`, change);
      setLeads((all) => all.map((l) => (l.id === id ? { ...l, status: v.status, remark: v.remark } : l)));
      return true;
    } catch (e) {
      lost(e);
      say(e.message, 'bad');
      return false;
    }
  };
  const remove = async (l) => {
    if (!confirm(`Delete the enquiry from ${l.name}? This cannot be undone.`)) return;
    try {
      await ask('DELETE', `leads/${l.id}`);
      setOpenId(null);
      setLeads((all) => all.filter((x) => x.id !== l.id));
      say('Enquiry deleted');
    } catch (e) {
      lost(e);
      say(e.message, 'bad');
    }
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([toCsv(list)], { type: 'text/csv' }));
    a.download = `prisma-enquiries-${today()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  if (!leads) return <p role="status">{error || 'Loading enquiries'}</p>;
  const count = (s) => leads.filter((l) => l.status === s).length;
  const visitsToday = leads.filter((l) => l.visit === today() && l.status !== 'closed');
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="place text-[40px]">Enquiries</h1>
          <p className="mt-1 text-ink/75">
            {leads.length
              ? `${count('new')} new, ${leads.length} in all${visitsToday.length ? `. Visiting today: ${visitsToday.map((l) => l.name.split(' ')[0]).join(', ')}` : ''}`
              : 'Visit requests from the website appear here.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-rule px-4" onClick={load} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
          <button type="button" className="btn btn-rule" disabled={!list.length} onClick={download}>
            <Download size={16} />
            Spreadsheet
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-[#a8321c]">
          {error}
        </p>
      )}
      {leads.length === 0 ? (
        <div className="surface mt-10 max-w-[620px] p-8">
          <p className="place text-2xl">No enquiries yet</p>
          <p className="mt-2 leading-relaxed text-ink/80">
            When someone books a visit you will see their name, number, chosen day and unit. Try it yourself from the
            website to see how it looks.
          </p>
          <a className="btn btn-navy mt-5" href="/#visit" target="_blank" rel="noreferrer">
            Open the visit form
          </a>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <div
              role="group"
              aria-label="Status"
              className="scroll-x flex max-w-full overflow-x-auto border border-rule bg-shell"
            >
              {[['', 'All', leads.length], ...STAGES.map(([id, n]) => [id, n, count(id)])].map(([id, name, n]) => (
                <button key={id} type="button" className="seg" aria-pressed={stage === id} onClick={() => setStage(id)}>
                  {name} <span className="tabular-nums opacity-70">{n}</span>
                </button>
              ))}
            </div>
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Search enquiries</span>
              <Search size={17} className="absolute left-3 top-[15px] text-ink/60" />
              <input
                type="search"
                value={find}
                onChange={(e) => setFind(e.target.value)}
                placeholder="Name, number or unit"
                className="field !mt-0 pl-10"
              />
            </label>
          </div>
          <div className="mt-4 overflow-x-auto border border-rule bg-shell">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Mobile</th>
                  <th scope="col">Visit</th>
                  <th scope="col">Unit</th>
                  <th scope="col">Received</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <button
                        type="button"
                        className="text-left font-semibold underline-offset-4 hover:underline"
                        onClick={() => setOpenId(l.id)}
                      >
                        {l.name}
                      </button>
                      {l.remark && (
                        <span className="block max-w-[34ch] truncate text-[13.5px] text-ink/70">{l.remark}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap tabular-nums">
                      <a href={`tel:${l.phone}`} className="hover:underline">
                        {phoneText(l.phone)}
                      </a>
                    </td>
                    <td className="whitespace-nowrap">{l.visit === today() ? <b>Today</b> : shortDay(l.visit)}</td>
                    <td className="tabular-nums">{l.unit || '-'}</td>
                    <td className="whitespace-nowrap text-ink/75">{when(l.created)}</td>
                    <td>
                      <select
                        aria-label={`Status of ${l.name}`}
                        value={l.status}
                        onChange={(e) => save(l.id, { status: e.target.value })}
                        className="field !mt-0 !h-10 w-[116px]"
                        data-stage={l.status}
                      >
                        {STAGES.map(([id, n]) => (
                          <option key={id} value={id}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="p-6 text-ink/75">Nothing matches. Clear the search or choose All.</p>}
          </div>
        </>
      )}
      <Dialog open={!!open} onClose={() => setOpenId(null)} title={open ? `Enquiry from ${open.name}` : 'Enquiry'}>
        {open && (
          <div className="p-6 pt-7 md:p-9">
            <h2 className="place pr-12 text-[32px]">{open.name}</h2>
            <p className="mt-1 text-ink/75">
              Received {when(open.created)}. Reference {open.id.slice(0, 6).toUpperCase()}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a className="btn btn-navy" href={`tel:${open.phone}`}>
                <Phone size={16} />
                {phoneText(open.phone)}
              </a>
              <a
                className="btn btn-rule"
                target="_blank"
                rel="noreferrer"
                href={`https://wa.me/${open.phone.slice(1)}?text=${encodeURIComponent(`Hello ${open.name.split(' ')[0]}, this is the sales team of ${PROJECT.name}. Thank you for asking to visit on ${longDay(open.visit)}.`)}`}
              >
                <MessageCircle size={16} />
                WhatsApp
              </a>
            </div>
            <dl className="facts mt-6">
              <div>
                <dt>Visit</dt>
                <dd>{longDay(open.visit)}</dd>
              </div>
              <div>
                <dt>Unit</dt>
                <dd>{open.unit || 'Not decided'}</dd>
              </div>
              {open.style && (
                <div>
                  <dt>Interior</dt>
                  <dd>{styleName(open.style)}</dd>
                </div>
              )}
            </dl>
            {open.message && (
              <p className="mt-2 whitespace-pre-wrap border-t border-rule pt-4 leading-relaxed">{open.message}</p>
            )}
            <form
              className="mt-5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await save(open.id, { remark: new FormData(e.currentTarget).get('remark') })) say('Notes saved');
              }}
            >
              <label className="font-semibold">
                Your notes
                <textarea
                  key={open.id}
                  name="remark"
                  rows={4}
                  maxLength={1000}
                  defaultValue={open.remark}
                  className="field h-auto py-2.5"
                />
              </label>
              <div className="mt-4 flex flex-wrap justify-between gap-2">
                <button type="submit" className="btn btn-navy">
                  Save notes
                </button>
                <button type="button" className="btn text-[#a8321c]" onClick={() => remove(open)}>
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </form>
          </div>
        )}
      </Dialog>
    </>
  );
}
