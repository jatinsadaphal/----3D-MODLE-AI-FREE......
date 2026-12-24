import { useCallback, useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import Brand from '../ui/Brand';
import Toast from '../ui/Toast';
import { ask } from './server';
import Enquiries from './Enquiries';
import Inventory from './Inventory';
import Interest from './Interest';

const PAGES = [
  ['enquiries', 'Enquiries', Enquiries],
  ['units', 'Units and prices', Inventory],
  ['interest', 'Visitor interest', Interest],
];

function SignIn({ setUp, onDone }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await ask('POST', 'session', { password: new FormData(e.currentTarget).get('password') });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <img src="/img/tower_1600.webp" alt="" className="h-full w-full object-cover max-lg:hidden" />
      <div className="flex flex-col justify-center px-6 py-14 md:px-20">
        <Brand />
        <h1 className="title mt-14">Sales team sign-in</h1>
        {setUp ? (
          <form onSubmit={submit} className="mt-8 max-w-[400px]">
            <input type="text" name="username" autoComplete="username" value="owner" readOnly hidden />
            <label className="font-semibold">
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="field"
                aria-describedby={error ? 'why' : undefined}
              />
            </label>
            {error && (
              <p id="why" role="alert" className="mt-3 text-[15px] font-medium text-[#a8321c]">
                {error}
              </p>
            )}
            <button type="submit" className="btn btn-navy mt-6 w-full" disabled={busy}>
              {busy ? 'Signing in' : 'Sign in'}
            </button>
          </form>
        ) : (
          <p className="mt-6 max-w-[48ch] leading-relaxed">
            No password is set for this site yet. Add the setting ADMIN_PASSWORD, as the README explains, then reload
            this page.
          </p>
        )}
      </div>
    </main>
  );
}

export default function Manage() {
  const [state, setState] = useState(null); // null while asking, then { signedIn, setUp }
  const [problem, setProblem] = useState('');
  const [page, setPage] = useState(() =>
    PAGES.some(([id]) => id === location.hash.slice(1)) ? location.hash.slice(1) : 'enquiries',
  );
  const check = useCallback(() => {
    setProblem('');
    ask('GET', 'session')
      .then(setState)
      .catch((e) => setProblem(e.message));
  }, []);
  useEffect(check, [check]);
  useEffect(() => {
    const f = () => {
      const id = location.hash.slice(1);
      if (PAGES.some(([p]) => p === id)) setPage(id);
    };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  const lost = useCallback((e) => {
    if (e.status === 401) setState({ signedIn: false, setUp: true });
  }, []);

  if (problem)
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <p className="place text-3xl">The dashboard cannot open</p>
          <p className="mx-auto mt-3 max-w-[50ch]">{problem}</p>
          <button type="button" className="btn btn-navy mt-6" onClick={check}>
            Try again
          </button>
        </div>
      </main>
    );
  if (!state)
    return (
      <p className="grid min-h-dvh place-items-center" role="status">
        Opening
      </p>
    );
  if (!state.signedIn) return <SignIn setUp={state.setUp} onDone={check} />;
  const Page = PAGES.find(([id]) => id === page)[2];
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_1fr]">
      <header className="side">
        <Brand light />
        <nav aria-label="Dashboard" className="side-nav scroll-x">
          {PAGES.map(([id, name]) => (
            <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>
              {name}
            </a>
          ))}
          <a href="/" target="_blank" rel="noreferrer">
            View the website
          </a>
        </nav>
        <button
          type="button"
          className="mt-auto flex items-center gap-2 py-2 text-[15px] text-mist hover:text-ivory max-lg:absolute max-lg:right-5 max-lg:top-5"
          onClick={() => ask('DELETE', 'session').finally(() => setState({ signedIn: false, setUp: true }))}
        >
          <LogOut size={16} />
          Sign out
        </button>
      </header>
      <main className="min-w-0 px-5 py-8 md:px-10 md:py-11">
        <Page lost={lost} />
      </main>
      <Toast />
    </div>
  );
}
