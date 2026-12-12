import { SUPPORT_EMAIL } from "./ui";

/** What is and isn't stored, in the brand voice (DPDP Act 2023 consent principles). */
export function PrivacyNote() {
  return (
    <section id="privacy-note" aria-labelledby="privacy-title" className="flex scroll-mt-6 flex-col gap-3 rounded-lg bg-ink p-5 text-on-ink md:p-7">
      <h2 id="privacy-title" className="font-display text-xl font-bold md:text-2xl">
        Privacy note, in plain words
      </h2>
      <ul className="flex list-disc flex-col gap-2 pl-5 text-md text-on-ink-2">
        <li>Your PDF is read in memory and thrown away. We never store the file.</li>
        <li>As a guest, nothing is saved anywhere. Close the tab and it&apos;s gone.</li>
        <li>If you sign in, we keep only the parsed payments, your category fixes and your budgets. Never your email, name, account numbers or UPI IDs.</li>
        <li>Usage stats are anonymous and never include amounts, names or dates.</li>
        <li>You can delete everything, any time, in one step.</li>
        <li>
          Questions? Write to{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-chilli-soft underline underline-offset-4">
            {SUPPORT_EMAIL}
          </a>
          .
        </li>
      </ul>
    </section>
  );
}
