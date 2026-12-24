import { start } from './start';
import Header from '../ui/Header';

start(
  <>
    <Header />
    <main className="grid lg:min-h-[calc(100svh-72px)] lg:grid-cols-2">
      <img src="/img/aerial_1600.webp" alt="" className="h-[40svh] w-full object-cover lg:h-full" />
      <div className="self-center px-6 py-16 md:px-16">
        <h1 className="title">There is no floor here</h1>
        <p className="mt-5 max-w-[42ch] text-[17px] leading-relaxed">
          The page you asked for does not exist, or it has moved.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <a href="/" className="btn btn-navy">
            Go to the home page
          </a>
          <a href="/tour" className="btn btn-rule">
            Open the floor tour
          </a>
        </div>
      </div>
    </main>
  </>,
);
