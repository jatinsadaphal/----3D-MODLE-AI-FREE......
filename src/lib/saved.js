// Units a visitor has saved, kept in their own browser and shared between the pages of the site.
import { create } from 'zustand';
import { isUnit } from './site';

const KEY = 'prisma-saved-units';
const read = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(v) ? v.map(String).filter(isUnit).slice(0, 12) : [];
  } catch {
    return [];
  }
};
const keep = (codes) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(codes));
  } catch {
    /* private window: the list still lasts for this page */
  }
};
export const useSaved = create((set, get) => ({
  codes: [],
  toggle: (code) => {
    const codes = get().codes.includes(code)
      ? get().codes.filter((c) => c !== code)
      : [...get().codes, code].slice(-12);
    set({ codes });
    keep(codes);
  },
}));

// Call once when a page has started. A shared link such as /?saved=604_G-03 adds its units to the list (older ones used a dash).
export function loadSaved() {
  const link = new URLSearchParams(location.search).get('saved') || '';
  const extra = link.split(/^[\d-]+$/.test(link) ? '-' : '_').filter(isUnit);
  const codes = [...new Set([...read(), ...extra])].slice(-12);
  useSaved.setState({ codes });
  if (extra.length) keep(codes);
  addEventListener('storage', (e) => e.key === KEY && useSaved.setState({ codes: read() }));
  return extra.length > 0;
}
