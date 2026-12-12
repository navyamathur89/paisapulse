import Link from "next/link";
import { ArrowRight, Lock } from "@/components/icons";

/** Hand-drawn circle that draws itself around a word (ref 01). */
function Circled({ children }: { children: React.ReactNode }) {
  return (
    <span className="relative inline-block px-2">
      {children}
      <svg
        viewBox="0 0 300 110"
        preserveAspectRatio="none"
        aria-hidden
        className="pointer-events-none absolute -top-[8%] -left-2.5 h-[116%] w-[calc(100%+20px)] overflow-visible"
      >
        <path
          pathLength={1000}
          d="M40 20C120 2 260 6 288 40c22 30-30 62-140 64C50 106 6 86 10 56 14 30 70 14 160 12"
          fill="none"
          className="stroke-chilli animate-draw [stroke-dasharray:1000]"
          strokeWidth={5}
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}

const CHIPS = [
  { text: "₹40 · auto", pos: "left-[6%] top-[9%] -rotate-[4deg]", dark: false, delay: "[animation-delay:-1.3s]" },
  { text: "₹180 · Swiggy", pos: "right-[6%] top-[30%] rotate-[5deg]", dark: false, delay: "[animation-delay:-2.6s]" },
  { text: "₹120 · chai run", pos: "left-[4%] top-[46%] -rotate-[3deg]", dark: true, delay: "[animation-delay:-3.9s]" },
];

/** Orange panel with the doodle, floating payment chips (ref 11), dot trail (ref 02) and badge. */
function HeroArt() {
  return (
    <div className="relative aspect-square w-full max-w-hero-art overflow-hidden rounded-xl border-2 border-ink bg-chilli">
      <svg
        viewBox="0 0 400 400"
        role="img"
        aria-label="A hand-drawn hand holding a phone that shows where the money went, with payment amounts floating around it"
        className="absolute inset-0 h-full w-full"
      >
        <g fill="none" className="stroke-ink" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="140" y="90" width="130" height="230" rx="22" className="fill-paper" transform="rotate(-8 205 205)" />
          <path d="M175 112h40" transform="rotate(-8 205 205)" />
          <path
            d="M120 400c0-60 6-90 30-112 14-12 24-6 26 8l4 40M176 260c10-18 30-14 30 4l-6 50M206 270c10-16 30-10 28 8l-10 44M232 282c10-12 26-6 24 10l-14 60"
            className="fill-paper"
          />
          <path d="M126 400l12-60" />
        </g>
        <g transform="rotate(-8 205 205)" className="fill-ink">
          <text x="168" y="170" fontSize="34" fontWeight="700" className="font-display">₹</text>
          <text x="168" y="200" fontSize="14" fontWeight="500" className="font-sans">where it went</text>
        </g>
        <g transform="rotate(-8 205 205)" className="stroke-ink" strokeWidth="2">
          <rect x="168" y="214" width="76" height="10" rx="5" className="fill-chilli" />
          <rect x="168" y="232" width="52" height="10" rx="5" className="fill-sunk" />
          <rect x="168" y="250" width="30" height="10" rx="5" className="fill-sunk" />
        </g>
        <g className="fill-ink">
          {[
            [60, 300, 5],
            [80, 262, 7],
            [66, 224, 4],
            [330, 110, 6],
            [352, 76, 4],
          ].map(([cx, cy, r], i) => (
            <circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              className="animate-dot-rise [transform-box:fill-box]"
              style={{ animationDelay: `${(i + 1) * 0.7}s` }}
            />
          ))}
        </g>
      </svg>

      {CHIPS.map((c) => (
        <span
          key={c.text}
          aria-hidden
          className={`absolute ${c.pos} ${c.delay} tabular inline-flex animate-float items-center rounded-md border-2 border-ink px-2.5 py-1.5 text-sm font-semibold md:px-3.5 md:py-2.5 md:text-md ${
            c.dark ? "bg-ink text-on-ink" : "bg-surface text-ink"
          }`}
        >
          {c.text}
        </span>
      ))}

      {/* "Read in memory" badge, spinning slowly (ref 01) */}
      <div aria-hidden className="absolute right-[5%] bottom-[5%] flex size-22 items-center justify-center rounded-pill bg-ink md:size-32">
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full animate-spin-slow">
          <defs>
            <path id="badge-path" d="M60 60m-44 0a44 44 0 1 1 88 0a44 44 0 1 1-88 0" />
          </defs>
          <text fontSize="11" fontWeight="600" letterSpacing="2.4" className="fill-on-ink font-sans">
            <textPath href="#badge-path">READ IN MEMORY · NEVER STORED ·</textPath>
          </text>
        </svg>
        <Lock size={28} className="text-chilli" />
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section id="top" className="flex flex-wrap items-center gap-10 pt-6 pb-16 md:pt-12 md:pb-18">
      <div className="stagger-in flex min-w-0 flex-[1_1_460px] flex-col gap-5 md:gap-6">
        <p className="text-xs font-semibold tracking-[0.08em] text-chilli-text uppercase md:text-sm">
          _/ For India&apos;s UPI generation
        </p>
        <h1 className="font-display text-[clamp(52px,7vw,88px)] leading-[0.98] font-bold tracking-[-0.03em]">
          Paisa gaya <Circled>kahan?</Circled>
        </h1>
        <p className="max-w-prose text-lg text-ink-2 md:text-xl md:leading-normal">
          Upload the UPI statement you already have. In under a minute, see where your money went this month,
          which payments to cut, and whether you&apos;re on track.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
          <Link
            href="/upload"
            className="cta inline-flex h-14 items-center justify-center gap-2.5 rounded-md bg-chilli px-6 text-lg font-semibold text-ink"
          >
            Upload statement
            <ArrowRight />
          </Link>
          <Link
            href="/demo"
            className="inline-flex h-13 items-center justify-center rounded-md border-[1.5px] border-ink bg-surface px-5 text-base font-semibold sm:border-0 sm:bg-transparent sm:px-2 sm:underline sm:underline-offset-[5px]"
          >
            Try with sample data
          </Link>
        </div>
        <p className="flex items-center gap-2 text-md text-ink-2">
          <Lock className="text-ok" />
          Read in memory, never stored. No bank login, no SMS.
        </p>
      </div>
      <div className="flex min-w-0 flex-[1_1_420px] justify-center">
        <HeroArt />
      </div>
    </section>
  );
}
