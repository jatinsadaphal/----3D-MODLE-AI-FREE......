// One way to talk to the server: answers come back as data, problems as an Error with a readable message.
export async function ask(method, path, data) {
  let r;
  try {
    r = await fetch(`/api/${path}`, {
      method,
      headers: data ? { 'Content-Type': 'application/json' } : {},
      body: data ? JSON.stringify(data) : undefined,
    });
  } catch {
    throw new Error('No connection to the server. Check your internet and try again.');
  }
  const v = await r.json().catch(() => null);
  if (!r.ok || !v) {
    const e = new Error(v?.error || 'The server did not answer properly. Try again in a moment.');
    e.status = r.status;
    e.fields = v?.fields || {};
    throw e;
  }
  return v;
}
