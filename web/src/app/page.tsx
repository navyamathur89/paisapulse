import { Hero } from "@/components/landing/Hero";
import { Footer, HowItWorks, Nav, PrivacyBand, Proof, SampleBand } from "@/components/landing/Sections";

export default function Landing() {
  return (
    <div className="paper-dots min-h-dvh">
      <div className="mx-auto flex max-w-page flex-col px-5 md:px-12">
        <Nav />
        <main>
          <Hero />
          <Proof />
          <HowItWorks />
        </main>
      </div>
      <PrivacyBand />
      <div className="mx-auto max-w-page px-5 md:px-12">
        <SampleBand />
        <Footer />
      </div>
    </div>
  );
}
