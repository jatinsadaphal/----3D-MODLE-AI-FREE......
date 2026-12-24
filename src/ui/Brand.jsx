import Mark from '../components/Mark';
import { PROJECT } from '../config/site';

export default function Brand({ light = false }) {
  return (
    <a href="/" className="flex shrink-0 items-center gap-3" aria-label={`${PROJECT.name}, home`}>
      <Mark className="h-[38px] w-[30px]" light={light} />
      <span className="leading-none">
        <span className="place block text-[25px] tracking-[0.055em]">Prisma</span>
        <span className="mt-[3px] block text-[11.5px] font-medium tracking-[0.02em] opacity-75">
          Business Centre, Indore
        </span>
      </span>
    </a>
  );
}
