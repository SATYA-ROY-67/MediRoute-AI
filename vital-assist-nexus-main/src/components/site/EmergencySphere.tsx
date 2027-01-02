import { Phone, PhoneCall } from "lucide-react";
import { ClosingTiles } from "@/components/ui/closing-tiles-sphere";
import { emergencyTiles } from "@/constants/emergency-tiles";

const otherNumbers = [
  { number: "108", label: "Ambulance" },
  { number: "101", label: "Fire" },
  { number: "100", label: "Police" },
];

/** First screen of the home page: call 112, with emergency photos turning behind it. */
export function EmergencySphere() {
  return (
    <ClosingTiles
      tone="page"
      // The same background as the section below, upside down, so the two meet without a line.
      backdrop={
        <div aria-hidden="true" className="absolute inset-0 -scale-y-100">
          <div className="absolute inset-0 bg-hero" />
          <div className="absolute inset-0 grid-bg" />
        </div>
      }
      title={
        <>
          In an emergency, <br />
          <span className="gradient-text">call now.</span>
        </>
      }
      ctaLabel="Call 112"
      ctaSub="India’s emergency number"
      href="tel:112"
      tiles={emergencyTiles}
      rows={13}
      avatar={
        <span className="grid size-full place-items-center bg-white text-emergency">
          <PhoneCall className="size-[42%]" />
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        {otherNumbers.map((n) => (
          <a
            key={n.number}
            href={`tel:${n.number}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm text-foreground shadow-sm transition-colors hover:border-primary/40 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span className="font-bold">{n.number}</span> {n.label}
          </a>
        ))}
      </div>
    </ClosingTiles>
  );
}
