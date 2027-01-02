import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { EmergencySphere } from "@/components/site/EmergencySphere";
import { HospitalJourney } from "@/components/site/HospitalJourney";
import {
  Hero,
  Features,
  Stats,
  HowItWorks,
  Audience,
  FAQ,
  ContactCTA,
} from "@/components/site/landing-sections";

export const Route = createFileRoute("/")({
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar overDarkHero />
      <main>
        <EmergencySphere />
        <Hero />
        <Stats />
        <HospitalJourney />
        <Features />
        <HowItWorks />
        <Audience />
        <FAQ />
        <ContactCTA />
      </main>
      <Footer />
    </div>
  );
}
