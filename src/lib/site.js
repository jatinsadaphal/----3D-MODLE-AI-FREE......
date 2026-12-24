// Prices, availability and contact details: read from the server, with the values in src/config/site.js until they arrive.
import { create } from 'zustand';
import { THEMES, UNITS } from '../config/site';
import { LEVEL_NAMES, SPACES, TELL, spaceByCode } from '../config/units';
import { inr, num, rupees } from './format';

const base = Object.fromEntries(THEMES.map((t) => [t.id, t.rate]));
export const useSite = create(() => ({ loaded: false, online: false, contact: {}, rates: base, units: {} }));

let asked;
export function loadSite() {
  return (asked ??= fetch('/api/site')
    .then((r) =>
      r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : Promise.reject(new Error('no server')),
    )
    .then((v) =>
      useSite.setState({
        loaded: true,
        online: true,
        contact: v.contact,
        rates: { ...base, ...v.rates },
        units: v.units,
      }),
    )
    .catch(() => useSite.setState({ loaded: true, online: false })));
}

// ---- units, known by their number: G-01, 1-05, 804. Whatever the owner has not entered stays empty, and the page then asks
// people to contact the developer.
export const isUnit = (code) => !!spaceByCode(code);
export const ALL_UNITS = SPACES.map((s) => s.code);
export function unitInfo(code, site) {
  const s = spaceByCode(code),
    live = site.units[s.code] || {};
  return {
    ...s,
    levelName: LEVEL_NAMES[s.level],
    area: live.area || s.area || null,
    status: live.status || '',
    price: live.price || null,
  };
}
export const STATUS_TEXT = { '': '', available: 'Available', hold: 'On hold', sold: 'Sold' };
export const priceText = (u) => (u.status === 'sold' ? 'Sold' : u.price ? rupees(u.price) : TELL);
export const areaText = (u) => (u.area ? `${num(u.area)} sq.ft.` : TELL);
export const statusText = (u) => STATUS_TEXT[u.status] || TELL;
// a style's cost for one unit: a total once its carpet area is known, the rate until then
export const fitoutText = (u, rate) => (u.area ? inr(u.area * rate) : `${inr(rate)} per sq.ft.`);

// the office floors: suite 804 is plan 104 on floor 8
export const codeOf = (floor, plan) => `${floor}${plan.slice(1)}`;

// one line about a whole office floor, for the tags on the tower
export function floorSummary(floor, site) {
  const list = UNITS.map((u) => unitInfo(codeOf(floor, u.id), site));
  const known = list.filter((u) => u.status);
  const free = list.filter((u) => u.status === 'available');
  const prices = list.filter((u) => u.price && u.status !== 'sold').map((u) => u.price);
  const soldOut = list.every((u) => u.status === 'sold');
  return {
    soldOut,
    state: soldOut ? 'Sold' : known.length ? `${free.length} of ${list.length} available` : '',
    price: soldOut ? '' : prices.length ? `From ${rupees(Math.min(...prices))}` : TELL,
  };
}
