import { create } from 'zustand';

export const useToast = create(() => ({ now: null }));
let timer;
export function say(text, tone = 'good') {
  clearTimeout(timer);
  useToast.setState({ now: { id: Date.now(), text, tone } });
  timer = setTimeout(() => useToast.setState({ now: null }), 5200);
}
