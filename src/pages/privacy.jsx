import { useEffect } from 'react';
import { start } from './start';
import Header from '../ui/Header';
import Footer from '../ui/Footer';
import { PROJECT } from '../config/site';
import { loadSite, useSite } from '../lib/site';
import { phoneText } from '../lib/format';

function Privacy() {
  const { phone, email } = useSite((s) => s.contact);
  useEffect(() => void loadSite(), []);
  const parts = [
    [
      'When you book a visit',
      'We keep your name, mobile number, the date you chose, the unit and interior you were looking at, and any message you write. The sales team uses them to call you and arrange the visit. We do not sell them or use them for anything else.',
    ],
    [
      'When you look around',
      'We count how often each floor, unit and interior is opened, so we know what interests visitors. These are plain totals. They are not linked to you, and this site sets no advertising or tracking cookies.',
    ],
    ['Saved units', 'Units you save stay in your own browser. We do not receive them unless you book a visit to one.'],
    [
      'Protection against misuse',
      'To stop automated spam, the site keeps a scrambled form of your internet address for a short time. It changes every day and cannot be turned back into the address.',
    ],
    [
      'Other companies',
      'The map on the home page comes from Google, and links to WhatsApp and Google Maps open those services. Their own privacy terms apply there.',
    ],
  ];
  return (
    <>
      <Header />
      <main className="px-5 py-16 md:px-10 md:py-24">
        <div className="mx-auto max-w-[760px]">
          <h1 className="title">Privacy</h1>
          <p className="mt-5 text-[17px] leading-relaxed text-ink/75">
            What the {PROJECT.name} website keeps about you, and why.
          </p>
          {parts.map(([h, p]) => (
            <section key={h} className="mt-10">
              <h2 className="place text-2xl">{h}</h2>
              <p className="mt-3 text-[16.5px] leading-relaxed text-ink/80">{p}</p>
            </section>
          ))}
          <section className="mt-10">
            <h2 className="place text-2xl">See, correct or delete your details</h2>
            <p className="mt-3 text-[16.5px] leading-relaxed text-ink/80">
              Ask {PROJECT.developer}
              {phone || email ? (
                <>
                  :{' '}
                  {phone && (
                    <a className="font-semibold underline" href={`tel:${phone}`}>
                      {phoneText(phone)}
                    </a>
                  )}
                  {phone && email ? ' or ' : ''}
                  {email && (
                    <a className="font-semibold underline" href={`mailto:${email}`}>
                      {email}
                    </a>
                  )}
                </>
              ) : (
                ' at the sales office'
              )}
              . Please give the mobile number you booked with, so we can find your request.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}
start(<Privacy />);
