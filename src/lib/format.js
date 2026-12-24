export const num = (n) => Math.round(n).toLocaleString('en-IN');
export const inr = (n) => `₹${num(n)}`;

// ₹48 lakh, ₹1.25 crore: the way prices are said here
export function rupees(n) {
  const short = (v) => v.toFixed(2).replace(/\.?0+$/, '');
  if (n >= 1e7) return `₹${short(n / 1e7)} crore`;
  if (n >= 1e5) return `₹${short(n / 1e5)} lakh`;
  return inr(n);
}

const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60e3).toISOString().slice(0, 10);
export const today = () => local(new Date());
export const inAYear = () => local(new Date(Date.now() + 365 * 864e5));
export const longDay = (iso) =>
  new Date(`${iso}T00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (iso) =>
  new Date(`${iso}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const phoneText = (p) => p.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
