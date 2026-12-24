// The tower's own outline: straight left side, right side leaning out, floor lines between. Swap in the official logo here.
export default function Mark({ className = '', light = false }) {
  const line = light ? '#f5f0e6' : '#0c1830';
  return (
    <svg viewBox="0 0 30 38" className={className} aria-hidden="true" fill="none">
      <path d="M3 36V2h14.5L27 36z" stroke={line} strokeWidth="1.8" strokeLinejoin="miter" />
      <path d="M3 9h16.4M3 16h18.4M3 23h20.3" stroke="#c4a56c" strokeWidth="1.8" />
      <path d="M3 30h22.3" stroke={line} strokeWidth="1.8" />
    </svg>
  );
}
