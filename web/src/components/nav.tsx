"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { LogoMark } from "./icons";

const ITEMS = [
  { href: "/dashboard", label: "Overview", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/fix", label: "Fix", long: "Fix categories", icon: "M20 12 12 20 4 12V4h8zM8.5 8.5h.01" },
  { href: "/budgets", label: "Budgets", icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 3v9l6 4" },
  { href: "/account", label: "Account", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c1-4 4-6 8-6s7 2 8 6" },
];

/** Desktop: logo + pill navigation with a sliding active pill. */
export function TopNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden flex-wrap items-center justify-between gap-4 py-5 md:flex">
      <Link href="/" className="flex min-h-11 items-center gap-2.5 font-display text-2xl font-bold">
        <LogoMark size={30} />
        PaisaPulse
      </Link>
      <ul className="flex gap-1 rounded-pill border border-line bg-surface p-1 text-md font-medium">
        {ITEMS.map((it) => {
          const on = path === it.href;
          return (
            <li key={it.href} className="relative">
              {on && (
                <motion.span
                  layoutId="top-nav-pill"
                  className="absolute inset-0 rounded-pill bg-ink"
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                />
              )}
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`relative inline-flex h-11 items-center rounded-pill px-4.5 transition-colors duration-200 ${on ? "text-on-ink" : "hover:text-chilli-text"}`}
              >
                {it.long ?? it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Phone: tab bar fixed to the bottom of the screen. */
export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="flex justify-around px-3 pt-2 pb-3 text-xs font-semibold">
        {ITEMS.map((it) => {
          const on = path === it.href;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={on ? "page" : undefined}
                className={`flex min-w-16 flex-col items-center gap-1 py-1.5 transition-colors duration-200 ${on ? "text-chilli-text" : ""}`}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={it.icon} />
                </svg>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
