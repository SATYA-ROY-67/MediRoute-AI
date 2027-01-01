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
      title="In an emergency, call now"
      ctaLabel="Call 112"
      ctaSub="India’s emergency number"
      href="tel:112"
      tiles={emergencyTiles}
      rows={13}
      avatar={
        <span className="grid size-full place-items-center bg-gradient-emergency text-white">
          <PhoneCall className="size-[42%]" />
        </span>
      }
    >
      <div className="flex flex-wrap items-center justify-center gap-2">
        {otherNumbers.map((n) => (
          <a
            key={n.number}
            href={`tel:${n.number}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-black/70 px-4 text-sm text-white transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-bold">{n.number}</span> {n.label}
          </a>
        ))}
      </div>
    </ClosingTiles>
  );
}
