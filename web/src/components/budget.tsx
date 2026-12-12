import type { BudgetLevel, BudgetStatus } from "@/lib/budgets";

const TONE: Record<BudgetLevel, { text: string; border: string }> = {
  ok: { text: "text-ok", border: "border-ok" },
  warn: { text: "text-warn", border: "border-warn" },
  over: { text: "text-over", border: "border-over" },
  pace: { text: "text-pace", border: "border-pace" },
};

/** Status is never colour alone: icon + text label + bar pattern. */
export function StatusIcon({ level, size = 20 }: { level: BudgetLevel; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (level === "ok")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="m8 12 3 3 5-6" />
      </svg>
    );
  if (level === "warn")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6M12 16.5v.5" />
      </svg>
    );
  if (level === "over")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12h8M12 8v8" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M3 17l6-6 4 4 8-8M15 7h6v6" />
    </svg>
  );
}

export function StatusLabel({ s }: { s: BudgetStatus }) {
  return (
    <span className={`flex items-center gap-2 text-md font-semibold ${TONE[s.level].text}`}>
      <StatusIcon level={s.level} size={18} />
      {s.label}
    </span>
  );
}

export function BudgetBar({ s, delay = 0 }: { s: BudgetStatus; delay?: number }) {
  const width = `${Math.min(100, Math.max(2, s.ratio * 100))}%`;
  const fill =
    s.level === "over"
      ? "bg-[repeating-linear-gradient(135deg,var(--color-over-bar)_0_6px,var(--color-over-bar-2)_6px_12px)]"
      : s.level === "warn"
        ? "bg-warn-bar"
        : s.level === "pace"
          ? "bg-pace-bar"
          : "bg-ok-bar";
  const paceTail = s.level === "pace" ? Math.min(100, (s.projected / s.limit) * 100) - Math.min(100, s.ratio * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(s.ratio * 100)}
      aria-label={`${s.category}: ${Math.round(s.ratio * 100)}% of budget, ${s.label.toLowerCase()}`}
      className="relative h-2.5 overflow-hidden rounded-pill bg-sunk"
    >
      <div
        className={`h-full origin-left animate-grow-x rounded-pill transition-[width] duration-[360ms] ease-out ${fill}`}
        style={{ width, animationDelay: `${delay}ms` }}
      />
      {paceTail > 0 && (
        <div
          aria-hidden
          className="absolute top-0 h-full bg-[repeating-linear-gradient(90deg,var(--color-pace-bar)_0_4px,transparent_4px_8px)] opacity-60"
          style={{ left: width, width: `${paceTail}%` }}
        />
      )}
    </div>
  );
}

/** A dashboard alert: what happened, then what to do next. */
export function BudgetAlert({ s, action }: { s: BudgetStatus; action?: React.ReactNode }) {
  return (
    <div className={`flex animate-rise-in gap-3 rounded-lg border-[1.5px] bg-surface p-4 md:p-5 ${TONE[s.level].border}`}>
      <span className={`mt-0.5 flex-none ${TONE[s.level].text}`}>
        <StatusIcon level={s.level} size={22} />
      </span>
      <div className="flex flex-col gap-1 text-md">
        <b className={`text-sm ${TONE[s.level].text}`}>
          {s.label} · {s.category}
        </b>
        <span className="text-base">{s.copy}</span>
        {action}
      </div>
    </div>
  );
}
