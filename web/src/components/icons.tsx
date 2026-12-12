// Inline stroke icons. Decorative by default (aria-hidden); pass a label to make one meaningful.
type IconProps = { size?: number; className?: string; label?: string };

function a11y(label?: string) {
  return label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
}

export function LogoMark({ size = 32, className }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <circle cx="16" cy="16" r="14" className="fill-chilli stroke-ink" strokeWidth="2" />
      <path d="M7 17h5l2-5 4 10 2-5h5" className="stroke-ink" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowRight({ size = 18, className, label }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} {...a11y(label)}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

export function Lock({ size = 16, className, label }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} {...a11y(label)}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
