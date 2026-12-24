import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, MessageCircle, Phone } from 'lucide-react';
import { loadSite, unitInfo, useSite } from '../lib/site';
import { LEVEL_IDS, LEVEL_NAMES, spacesOn } from '../config/units';
import { inAYear, longDay, phoneText, today } from '../lib/format';
import { PROJECT } from '../config/site';
import { track } from '../lib/track';

const check = (f) => {
  const bad = {};
  if (f.name.trim().length < 2) bad.name = 'Enter your name';
  if (!/^(\+?91|0)?[6-9]\d{9}$/.test(f.phone.replace(/[\s\-().]/g, ''))) bad.phone = 'Enter a 10-digit mobile number';
  if (!f.date || f.date < today() || f.date > inAYear()) bad.date = 'Choose a date from today, within a year';
  return bad;
};
const waLink = (to, text) => `https://wa.me/${to.replace('+', '')}?text=${encodeURIComponent(text)}`;

// The one visit form of the site.
export default function VisitForm({ unit = '', style = '', onDone }) {
  const site = useSite();
  const form = useRef(null);
  const doneRef = useRef(null);
  const [bad, setBad] = useState({});
  const [state, setState] = useState('idle'); // idle, sending, done, failed
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [days, setDays] = useState({}); // set in the browser, because the page itself is built ahead of time
  useEffect(() => {
    loadSite();
    setDays({ min: today(), max: inAYear() });
  }, []);
  useEffect(() => {
    if (state === 'done') doneRef.current?.focus();
  }, [state]);

  const submit = async (e) => {
    e.preventDefault();
    if (state === 'sending') return;
    const f = Object.fromEntries(new FormData(form.current));
    const wrong = check(f);
    setBad(wrong);
    setError('');
    if (Object.keys(wrong).length) return form.current.elements[Object.keys(wrong)[0]].focus();
    setState('sending');
    try {
      const r = await fetch('/api/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...f, style }),
      });
      const v = await r.json().catch(() => null);
      if (!r.ok || !v?.ok) {
        if (v?.fields) {
          setBad(v.fields);
          form.current.elements[Object.keys(v.fields)[0]]?.focus();
        }
        throw new Error(v?.error || 'The request could not be sent.');
      }
      track('action', 'visit_request');
      setDone({ ...f, ref: v.ref });
      setState('done');
      onDone?.();
    } catch (err) {
      setError(
        err instanceof TypeError ? 'The request could not be sent. Check your connection and try again.' : err.message,
      );
      setState('failed');
    }
  };

  const { phone, whatsapp } = site.contact;
  const field = 'field';
  const attr = (k) => ({ 'aria-invalid': !!bad[k], 'aria-describedby': bad[k] ? `v-${k}` : undefined });
  const Err = ({ k }) =>
    bad[k] ? (
      <span id={`v-${k}`} className={`mt-1 block text-[13px] font-semibold text-[#a8321c]`}>
        {bad[k]}
      </span>
    ) : null;

  if (state === 'done')
    return (
      <div ref={doneRef} tabIndex={-1} className="outline-none">
        <p className="place text-2xl">Your visit is requested</p>
        <p className="mt-3 max-w-[44ch] leading-relaxed opacity-85">
          Thank you, {done.name.trim().split(' ')[0]}. We have your request for {longDay(done.date)}
          {done.unit ? `, unit ${done.unit}` : ''}. The sales team will call you on {phoneText(done.phone)} to fix the
          time.
        </p>
        <p className="mt-3 text-sm opacity-70">
          Your reference is <b className="tabular-nums">{done.ref}</b>.
        </p>
        <div className="mt-6 flex flex-wrap gap-2">
          {whatsapp && (
            <a
              className="btn btn-gold"
              target="_blank"
              rel="noreferrer"
              href={waLink(
                whatsapp,
                `Hello, I have asked for a site visit to ${PROJECT.name} on ${longDay(done.date)}${done.unit ? ` for unit ${done.unit}` : ''}. Reference ${done.ref}.`,
              )}
            >
              <MessageCircle size={17} />
              Confirm on WhatsApp
            </a>
          )}
          <button
            type="button"
            className={'btn btn-rule'}
            onClick={() => {
              setState('idle');
              setDone(null);
            }}
          >
            Request another visit
          </button>
        </div>
      </div>
    );

  return (
    <form ref={form} noValidate onSubmit={submit} className="grid gap-4">
      <div>
        <label className="font-semibold">
          Name
          <input name="name" autoComplete="name" maxLength={80} className={field} {...attr('name')} />
        </label>
        <Err k="name" />
      </div>
      <div>
        <label className="font-semibold">
          Mobile number
          <input
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            className={field}
            {...attr('phone')}
          />
        </label>
        <Err k="phone" />
      </div>
      <div className="grid gap-4 min-[400px]:grid-cols-2">
        <div>
          <label className="font-semibold">
            Visit date
            <input name="date" type="date" min={days.min} max={days.max} className={field} {...attr('date')} />
          </label>
          <Err k="date" />
        </div>
        <label className="font-semibold">
          Unit
          <select key={unit} name="unit" defaultValue={unit} className={field}>
            <option value="">Not decided yet</option>
            {LEVEL_IDS.filter((l) => spacesOn(l).length).map((l) => (
              <optgroup key={l} label={LEVEL_NAMES[l]}>
                {spacesOn(l).map(({ code, use }) => {
                  const sold = unitInfo(code, site).status === 'sold';
                  return (
                    <option key={code} value={code} disabled={sold}>
                      {code}, {use.toLowerCase()}
                      {sold ? ' (sold)' : ''}
                    </option>
                  );
                })}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <label className="font-semibold">
        Message <span className="font-medium opacity-65">(optional)</span>
        <textarea name="message" rows={3} maxLength={600} className={`${field} h-auto resize-y py-2.5`} />
      </label>
      <div className="hidden" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {error && (
        <div role="alert" className={`px-4 py-3 font-semibold bg-[#f6e0d8] text-[#8a2411]`}>
          {error}
          {(phone || whatsapp) && (
            <span className="mt-2 flex flex-wrap gap-4">
              {phone && (
                <a className="underline" href={`tel:${phone}`}>
                  Call {phoneText(phone)}
                </a>
              )}
              {whatsapp && (
                <a
                  className="underline"
                  target="_blank"
                  rel="noreferrer"
                  href={waLink(whatsapp, `Hello, I would like to visit ${PROJECT.name}.`)}
                >
                  Send a WhatsApp message
                </a>
              )}
            </span>
          )}
        </div>
      )}
      <button type="submit" className="btn btn-navy min-h-[52px]" disabled={state === 'sending'}>
        {state === 'sending' ? (
          <>
            <LoaderCircle size={18} className="animate-spin" />
            Sending
          </>
        ) : (
          'Request a site visit'
        )}
      </button>
      <p className="text-[13px] leading-relaxed opacity-70">
        We use your details only to arrange this visit.{' '}
        <a href="/privacy" className="underline">
          How we handle them
        </a>
      </p>
      {phone && (
        <a
          href={`tel:${phone}`}
          onClick={() => track('action', 'call')}
          className="flex items-center gap-2 font-semibold"
        >
          <Phone size={16} />
          Prefer to talk? {phoneText(phone)}
        </a>
      )}
    </form>
  );
}
