import { CircleAlert, CircleCheck } from 'lucide-react';
import { useToast } from '../lib/toast';

export default function Toast() {
  const now = useToast((s) => s.now);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-20 z-[90] flex justify-center px-4">
      {now && (
        <p
          key={now.id}
          className="flex max-w-md items-start gap-3 bg-navy px-5 py-4 text-[15px] font-medium leading-snug text-ivory"
        >
          {now.tone === 'bad' ? (
            <CircleAlert size={20} className="shrink-0 text-[#ff9d8a]" />
          ) : (
            <CircleCheck size={20} className="shrink-0 text-gold" />
          )}
          {now.text}
        </p>
      )}
    </div>
  );
}
