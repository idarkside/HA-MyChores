// MyChores logo: today's checklist (morning, afternoon, evening) with a broom
// sweeping the last line away. Same artwork as src/app/icon.svg.
export default function Logo({ size = 28, className, title = "MyChores" }: { size?: number; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}>
      <rect width="64" height="64" rx="15" fill="#4f6bed" />
      <rect x="15" y="12" width="34" height="43" rx="6" fill="#fff" />
      <rect x="25" y="8.5" width="14" height="7" rx="3" fill="#22252b" />
      <circle cx="23" cy="26" r="3.6" fill="#e0a43a" />
      <circle cx="23" cy="36" r="3.6" fill="#3b9bd6" />
      <circle cx="23" cy="46" r="3.6" fill="#6b6bdc" />
      <path d="M30 26 H42 M30 36 H42" stroke="#c9cdd8" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M30 46 H33" stroke="#c9cdd8" strokeWidth="3.5" strokeLinecap="round" opacity=".5" />
      <circle cx="36" cy="47.5" r="1.2" fill="#c9cdd8" />
      <circle cx="33.5" cy="50" r="1" fill="#c9cdd8" />
      <g transform="translate(35 36) scale(.75)">
        <path d="M18 1.5 L10.5 10" stroke="#8b5e3c" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M7.5 8.5 L13.5 12.5 L10.5 19 L1.5 14 Z" fill="#f5a524" stroke="#f5a524" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M5.5 14.5 L8.5 16.3 M8 11.8 L11 13.6" stroke="#b7700a" strokeWidth="1.1" strokeLinecap="round" />
      </g>
      <path d="M45 15 L46.2 18.3 L49.5 19.5 L46.2 20.7 L45 24 L43.8 20.7 L40.5 19.5 L43.8 18.3 Z" fill="#f5a524" />
    </svg>
  );
}
