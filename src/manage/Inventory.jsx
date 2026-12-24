import { useCallback, useEffect, useState } from 'react';
import { THEMES } from '../config/site';
import { LEVEL_IDS, LEVEL_NAMES, TELL, spacesOn } from '../config/units';
import { num, phoneText, rupees } from '../lib/format';
import { say } from '../lib/toast';
import { ask } from './server';

const STATUS = [
  ['', 'Not shown'],
  ['available', 'Available'],
  ['hold', 'On hold'],
  ['sold', 'Sold'],
];
const digits = (v) => v.replace(/[^\d]/g, '');

// Everything the public pages read: availability, prices, fit-out rates and contact details
export default function Inventory({ lost }) {
  const [site, setSite] = useState(null);
  const [saved, setSaved] = useState('');
  const [bad, setBad] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const take = useCallback((v) => {
    const s = {
      ...v,
      contact: {
        ...v.contact,
        ...(v.contact.phone ? { phone: phoneText(v.contact.phone) } : {}),
        ...(v.contact.whatsapp ? { whatsapp: phoneText(v.contact.whatsapp) } : {}),
      },
    };
    setSite(s);
    setSaved(JSON.stringify(s));
  }, []);
  useEffect(() => {
    ask('GET', 'site')
      .then(take)
      .catch((e) => {
        lost(e);
        setError(e.message);
      });
  }, [lost, take]);
  const dirty = site && JSON.stringify(site) !== saved;
  useEffect(() => {
    if (!dirty) return;
    const f = (e) => e.preventDefault();
    addEventListener('beforeunload', f);
    return () => removeEventListener('beforeunload', f);
  }, [dirty]);
  if (!site) return <p role="status">{error || 'Loading units'}</p>;

  const unit = (code, change) =>
    setSite((s) => {
      const u = { ...s.units[code], ...change };
      const units = { ...s.units, [code]: u };
      if (!u.status && !u.price && !u.area) delete units[code];
      return { ...s, units };
    });
  const level = (id, status) => spacesOn(id).forEach((u) => unit(u.code, { status }));
  const amount = (v, max) => (digits(v) ? +digits(v).slice(0, max) : null);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setBad({});
    try {
      take(await ask('PUT', 'settings', site));
      say('Saved. The website now shows these details.');
    } catch (err) {
      lost(err);
      setBad(err.fields || {});
      say(err.message, 'bad');
    }
    setBusy(false);
  };
  const Err = ({ k }) =>
    bad[k] ? <span className="mt-1 block text-[14px] font-medium text-[#a8321c]">{bad[k]}</span> : null;
  const text = (k, label, type, hint) => (
    <label key={k} className="font-semibold">
      {label}
      <input
        type={type}
        value={site.contact[k] || ''}
        onChange={(e) => setSite((s) => ({ ...s, contact: { ...s.contact, [k]: e.target.value } }))}
        className="field"
        aria-invalid={!!bad[k]}
      />
      <span className="mt-1 block text-[14px] font-normal text-ink/70">{hint}</span>
      <Err k={k} />
    </label>
  );
  return (
    <form onSubmit={save} className="pb-28">
      <h1 className="place text-[40px]">Units and prices</h1>
      <p className="mt-1 max-w-[70ch] text-ink/75">
        Visitors see changes within a minute of saving. Until you fill in a carpet area, a status or a price, the
        website says {TELL}. Enter carpet areas from the approved plan only.
      </p>
      {LEVEL_IDS.filter((l) => spacesOn(l).length).map((l) => (
        <section key={l} className="mt-9 border-t border-rule pt-4" aria-label={LEVEL_NAMES[l]}>
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="place text-[25px]">{LEVEL_NAMES[l]}</h2>
            <select
              aria-label={`Set all of ${LEVEL_NAMES[l]}`}
              value="-"
              onChange={(e) => level(l, e.target.value)}
              className="bg-transparent text-[14px] text-ink/75 underline"
            >
              <option value="-" disabled>
                Set all to
              </option>
              {STATUS.map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div className="spaces">
            {spacesOn(l).map(({ code, use }) => {
              const x = site.units[code] || {};
              return (
                <div key={code} className="space">
                  <p>
                    <b className="tabular-nums">{code}</b> <span className="text-[14px] text-ink/70">{use}</span>
                  </p>
                  <select
                    aria-label={`Status of ${code}`}
                    value={x.status || ''}
                    onChange={(e) => unit(code, { status: e.target.value })}
                    className="field !mt-1.5 !h-10"
                    data-stage={x.status}
                  >
                    {STATUS.map(([id, n]) => (
                      <option key={id} value={id}>
                        {n}
                      </option>
                    ))}
                  </select>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    <input
                      inputMode="numeric"
                      aria-label={`Carpet area of ${code} in sq.ft.`}
                      value={x.area ? num(x.area) : ''}
                      onChange={(e) => unit(code, { area: amount(e.target.value, 6) })}
                      placeholder="Sq.ft."
                      className="field !mt-0 !h-10 tabular-nums"
                    />
                    <input
                      inputMode="numeric"
                      aria-label={`Price of ${code} in rupees`}
                      value={x.price ? num(x.price) : ''}
                      onChange={(e) => unit(code, { price: amount(e.target.value, 10) })}
                      placeholder="Price ₹"
                      className="field !mt-0 !h-10 tabular-nums"
                    />
                  </div>
                  <span className="block min-h-5 text-[13px] text-ink/70">{x.price ? rupees(x.price) : ''}</span>
                  <Err k={`unit_${code}`} />
                </div>
              );
            })}
          </div>
        </section>
      ))}
      <div className="mt-12 grid gap-x-12 gap-y-10 xl:grid-cols-2">
        <section>
          <h2 className="place text-[27px]">Contact details</h2>
          <p className="mt-1 text-ink/75">Empty ones stay off the website.</p>
          <div className="mt-5 grid gap-5">
            {text('phone', 'Sales phone', 'tel', 'Shown in the header, on the visit form and in the footer')}
            {text('whatsapp', 'WhatsApp number', 'tel', 'Lets visitors confirm their request on WhatsApp')}
            {text('email', 'Email', 'email', 'Shown on the privacy page')}
          </div>
        </section>
        <section>
          <h2 className="place text-[27px]">Fit-out rates</h2>
          <p className="mt-1 text-ink/75">
            Rupees per sq.ft. Once a suite has a carpet area, the site works out its total from these.
          </p>
          <div className="mt-5 grid gap-5">
            {THEMES.map((t) => (
              <label key={t.id} className="font-semibold">
                {t.name}
                <input
                  inputMode="numeric"
                  value={site.rates[t.id] ?? ''}
                  placeholder={String(t.rate)}
                  onChange={(e) =>
                    setSite((s) => {
                      const rates = { ...s.rates };
                      const v = digits(e.target.value);
                      if (v) rates[t.id] = +v;
                      else delete rates[t.id];
                      return { ...s, rates };
                    })
                  }
                  className="field tabular-nums"
                  aria-invalid={!!bad[`rate_${t.id}`]}
                />
                <Err k={`rate_${t.id}`} />
              </label>
            ))}
          </div>
        </section>
      </div>
      {dirty && (
        <div className="savebar">
          <span>You have changes that are not on the website yet.</span>
          <span className="flex gap-2">
            <button
              type="button"
              className="btn btn-light"
              onClick={() => {
                setSite(JSON.parse(saved));
                setBad({});
              }}
            >
              Undo
            </button>
            <button type="submit" className="btn btn-gold" disabled={busy}>
              {busy ? 'Saving' : 'Save and publish'}
            </button>
          </span>
        </div>
      )}
    </form>
  );
}
