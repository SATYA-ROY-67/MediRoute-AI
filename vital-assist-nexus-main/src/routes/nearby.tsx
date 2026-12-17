import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { SectionHeading } from "@/components/common";
import { NearbyFinder } from "@/components/maps/NearbyFinder";

export const Route = createFileRoute("/nearby")({
  head: () => ({
    meta: [
      { title: "Nearby Hospitals & Blood Banks — MediRoute" },
      { name: "description", content: "Find the nearest hospitals, clinics, blood banks and pharmacies anywhere in India. Free, no sign-in needed." },
    ],
  }),
  component: NearbyPage,
});

function NearbyPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-32">
        <section className="relative overflow-hidden py-10">
          <div className="absolute inset-0 bg-hero" />
          <div className="relative mx-auto max-w-4xl px-6 text-center">
            <SectionHeading
              eyebrow="Nearby care"
              title="Hospitals near you, anywhere in India"
              description="Share your location or type a city or PIN code to see the closest hospitals, clinics, blood banks and pharmacies — with distance, phone and directions. No sign-in needed."
            />
          </div>
        </section>
        <section className="mx-auto max-w-7xl px-4 pb-16 md:px-6">
          <NearbyFinder />
        </section>
      </main>
      <Footer />
    </div>
  );
}
