import Link from "next/link";
import { LogoMark } from "@/components/icons";

export const SUPPORT_EMAIL = "navyamathur89@gmail.com";

export function Nav() {
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center justify-between gap-4 py-4 md:py-6">
      <Link href="/" className="flex min-h-11 items-center gap-2.5 font-display text-xl font-bold md:text-2xl">
        <LogoMark />
        PaisaPulse
      </Link>
      <div className="flex flex-wrap items-center gap-2 text-md font-medium">
        <a href="#how" className="hidden px-3.5 py-3 hover:text-chilli-text md:inline-block">
          How it works
        </a>
        <a href="#privacy" className="hidden px-3.5 py-3 hover:text-chilli-text md:inline-block">
          Privacy
        </a>
        <Link
          href="/account"
          className="inline-flex h-11 items-center rounded-pill border-[1.5px] border-ink px-4 font-semibold transition-colors duration-200 hover:bg-ink hover:text-on-ink"
        >
          Sign in
        </Link>
      </div>
    </nav>
  );
}

const PROOF = [
  { n: "90%", text: "of students we asked get surprised by month-end spending" },
  { n: "59%", text: "of spending in one real statement went to people's names, not shops" },
  { n: "51", text: "students surveyed and 6 interviewed in Mumbai before we built this" },
];

export function Proof() {
  return (
    <section
      aria-label="What students told us"
      className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-12 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-24"
    >
      {PROOF.map((p) => (
        <div key={p.n} className="lift flex min-w-55 snap-start flex-col gap-1.5 rounded-lg bg-surface p-5 md:p-6">
          <span className="tabular font-display text-4xl font-bold md:text-[44px]">{p.n}</span>
          <span className="text-md text-ink-2">{p.text}</span>
        </div>
      ))}
    </section>
  );
}

const STEPS = [
  {
    n: "01 / Download",
    title: "Get the statement from Google Pay or PhonePe",
    body: "It's already in the app. We show you where, tap by tap.",
  },
  {
    n: "02 / Upload",
    title: "Drop the PDF here",
    body: "We read it in memory and check our totals against yours.",
  },
  {
    n: "03 / See",
    title: "Where it went, and where to cut",
    body: "Categories, small payments to people, and budgets that nudge before you go over.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" className="flex scroll-mt-6 flex-col gap-6 pb-12 md:gap-8 md:pb-24">
      <div className="flex flex-col gap-2.5">
        <p className="text-xs font-semibold tracking-[0.08em] text-chilli-text uppercase md:text-sm">How it works</p>
        <h2 className="font-display text-3xl font-bold tracking-[-0.02em] md:text-5xl">Three steps. About a minute.</h2>
      </div>
      <ol className="grid gap-4 md:grid-cols-3 md:gap-5">
        {STEPS.map((s, i) => (
          <li key={s.n} className="relative">
            <div className="lift flex h-full flex-col gap-2 rounded-lg border-[1.5px] border-dashed border-ink p-5 md:gap-3 md:p-7">
              <span className="tabular text-sm font-semibold text-chilli-text">{s.n}</span>
              <span className="font-display text-xl font-medium md:text-2xl">{s.title}</span>
              <span className="text-md text-ink-2">{s.body}</span>
            </div>
            {i < STEPS.length - 1 && (
              <span aria-hidden className="ml-8 block h-4 border-l-2 border-dashed border-ink md:hidden" />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

const PROMISES = [
  { title: "Read in memory", body: "The file is read and thrown away. Never saved." },
  { title: "Nothing kept as a guest", body: "Close the tab and it's gone." },
  { title: "No bank login", body: "We never ask for it." },
  { title: "No SMS access", body: "Just the file you choose to share." },
];

export function PrivacyBand() {
  return (
    <section id="privacy" className="scroll-mt-6 bg-ink text-on-ink">
      <div className="mx-auto flex max-w-page flex-wrap items-start gap-8 px-5 py-12 md:gap-12 md:px-12 md:py-20">
        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
          <p className="text-xs font-semibold tracking-[0.08em] text-chilli-soft uppercase md:text-sm">Our privacy promise</p>
          <h2 className="font-display text-3xl leading-[1.05] font-bold tracking-[-0.02em] md:text-5xl">
            Your statement stays yours.
          </h2>
          <p className="text-lg text-on-ink-2">
            No account needed. Sign in only if you want your history saved, and delete it all in one tap.
          </p>
        </div>
        <ul className="grid min-w-0 flex-[1_1_420px] gap-3 sm:grid-cols-2 md:gap-4">
          {PROMISES.map((p) => (
            <li key={p.title} className="flex flex-col gap-1.5 rounded-lg border-[1.5px] border-ink-2 p-4 md:p-5">
              <b className="text-base">{p.title}</b>
              <span className="text-md text-on-ink-2">{p.body}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SampleBand() {
  return (
    <section className="my-10 flex flex-wrap items-center justify-between gap-5 rounded-xl border-2 border-ink bg-chilli p-7 md:my-24 md:p-14">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-2.5">
        <h2 className="font-display text-[26px] font-bold tracking-[-0.02em] md:text-4xl">Not ready to upload? Fair.</h2>
        <p className="text-lg">Look around with a made-up month of a Mumbai student&apos;s spending first.</p>
      </div>
      <Link
        href="/demo"
        className="inline-flex h-13 w-full items-center justify-center rounded-md bg-ink px-6 text-base font-semibold text-on-ink transition-transform duration-120 active:scale-[0.97] sm:w-auto"
      >
        Try with sample data
      </Link>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="flex flex-col gap-2 border-t border-line pt-5 pb-10 text-md text-ink-2 sm:flex-row sm:items-center sm:justify-between">
      <span>PaisaPulse · Built in Mumbai · Not financial advice</span>
      <div className="flex flex-wrap gap-2">
        <a href="#privacy" className="py-3 pr-2.5 hover:text-ink">Privacy note</a>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="px-2.5 py-3 hover:text-ink">Help</a>
        <a href="#top" className="px-2.5 py-3 hover:text-ink">Back to top</a>
      </div>
    </footer>
  );
}
