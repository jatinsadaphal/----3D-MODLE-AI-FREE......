import { say } from './toast';
import { track } from './track';

// The phone's own share sheet where there is one; otherwise the link is copied.
export async function share({ title, text, path }) {
  const url = new URL(path, location.origin).href;
  track('action', 'share');
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, text, url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    say('Link copied. Paste it into WhatsApp, email or a message.');
  } catch {
    window.prompt('Copy this link', url);
  }
}
