import { useId } from "react";
import { Link } from "@tanstack/react-router";
import { motion, MotionConfig } from "motion/react";
import { ArrowRight, IndianRupee, MapPinned, PhoneCall } from "lucide-react";
import { ScrollFilm, type ScrollScene } from "@/components/ui/scroll-film";
import filmLarge from "@/assets/journey/hospital-1920.mp4";
import filmSmall from "@/assets/journey/hospital-1280.mp4";
import poster from "@/assets/journey/poster.webp";
import emergency from "@/assets/journey/emergency.webp";
import care from "@/assets/journey/care.webp";
import bloodBank from "@/assets/journey/blood-bank.webp";

// The phone film, 000.webp to 119.webp, in order.
const phoneFrames = Object.entries(
  import.meta.glob<string>("../../assets/journey/phone/*.webp", {
    eager: true,
    query: "?url",
    import: "default",
  }),
)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, url]) => url);

// The hospital in the film is a 3D illustration made for MediRoute, not a real place.

const TRAVEL = [
  [0, 0],
  [0.2, 1.15], // behind the ambulance, under the opening line
  [0.32, 2.45], // up to the entrance, film only
  [0.44, 2.85], // almost still under the canopy, while the note is read
  [0.54, 4.1], // through the doors, film only
  [0.74, 5.48], // slowly along the corridor, under the statement
  [0.84, 6.87], // on to the room, film only
  [0.95, 7.89], // settling on the last frame, under the invitation
] as const;

const headline =
  "font-display font-extrabold tracking-[-0.035em] leading-[0.98] text-white text-balance";

const SCENES: ScrollScene[] = [
  {
    key: "opening",
    exit: [0.15, 0.21],
    className: "top-[13svh]",
    still: true,
    content: (
      <>
        <h2 className={`${headline} text-[clamp(3rem,6.6vw,6.5rem)]`}>Every minute matters.</h2>
        <p className="mt-4 text-balance text-base text-white/80 md:text-lg">
          Follow the blue line from the road to the right care.
        </p>
      </>
    ),
  },
  {
    key: "entrance",
    enter: [0.315, 0.35],
    exit: [0.405, 0.455],
    className: "bottom-[13svh] text-center",
    content: (
      <p className="mx-auto max-w-[22ch] font-display text-[clamp(1.5rem,2.6vw,2.4rem)] font-bold leading-tight tracking-tight text-balance text-white">
        Know where to go before you leave.
      </p>
    ),
  },
  ...["One clear line", "from the road", "to the right care."].map((text, i) => ({
    key: text,
    enter: [0.545 + i * 0.025, 0.57 + i * 0.025] as const,
    exit: [0.71, 0.748] as const,
    className: [
      "top-[30svh]",
      "top-[calc(30svh+clamp(2.7rem,7vw,6.6rem))]",
      "top-[calc(30svh+2*clamp(2.7rem,7vw,6.6rem))]",
    ][i],
    content: <p className={`${headline} text-[clamp(2.5rem,6.6vw,6.2rem)]`}>{text}</p>,
  })),
  {
    key: "invitation",
    enter: [0.85, 0.89],
    className: "top-[12svh] text-center",
    content: (
      <>
        <h3 className={`${headline} text-[clamp(2.6rem,7vw,6.4rem)]`}>Find care near you.</h3>
        <p className="mx-auto mt-4 max-w-md text-balance md:max-w-none text-base text-white/85 md:text-lg">
          Hospitals, clinics and blood banks across India, on one map.
        </p>
        <RingLink />
      </>
    ),
  },
];

/** Round link with its label turning around the arrow. */
function RingLink() {
  const id = `ring-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <Link
      to="/nearby"
      aria-label="Find care near you"
      className="group relative mx-auto mt-10 grid h-32 w-32 place-items-center rounded-full border border-white/40 bg-[rgb(4_9_24/0.45)] text-white transition-colors duration-500 hover:border-white hover:bg-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
    >
      <svg
        viewBox="0 0 132 132"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full animate-[spin_30s_linear_infinite] motion-reduce:animate-none"
      >
        <defs>
          <path id={id} d="M 66,15 a 51,51 0 1,1 -0.1,0" fill="none" />
        </defs>
        <text className="fill-white/85 text-[10.5px] font-semibold">
          <textPath href={`#${id}`} textLength="316" lengthAdjust="spacing">
            Open the map • Open the map •{" "}
          </textPath>
        </text>
      </svg>
      <ArrowRight className="h-7 w-7 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  );
}

const facts = [
  { icon: MapPinned, title: "Coverage", value: "All of India" },
  { icon: IndianRupee, title: "For patients", value: "Free" },
  { icon: PhoneCall, title: "In an emergency", value: "Call 112", href: "tel:112" },
];

const places = [
  {
    image: emergency,
    alt: "Illustration of an ambulance under the lit entrance of an emergency department at night",
    title: "Emergency",
    text: "See hospitals around you, then call ahead to check before you travel.",
    to: "/nearby",
    link: "Find a hospital",
  },
  {
    image: care,
    alt: "Illustration of a hospital bed with a drip stand and a patient monitor",
    title: "Patient care",
    text: "Keep medical records, appointments and emergency contacts in one account.",
    to: "/signup",
    link: "Create an account",
  },
  {
    image: bloodBank,
    alt: "Illustration of a hospital corridor with a blood bank sign above a door",
    title: "Blood bank",
    text: "Find blood banks on the map, or raise a request by blood group once you sign in.",
    to: "/nearby",
    link: "Find a blood bank",
  },
] as const;

const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "0px 0px -10% 0px" },
  transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] as const },
});

/** Scroll-driven hospital film on the home page, and the dark section it leads into. */
export function HospitalJourney() {
  return (
    <MotionConfig reducedMotion="user">
      <section className="dark bg-background text-foreground">
        <ScrollFilm
          large={filmLarge}
          small={filmSmall}
          poster={poster}
          frames={phoneFrames}
          fps={24}
          travel={TRAVEL}
          scenes={SCENES}
          label="Illustrated film: an ambulance reaches a hospital at night, and a blue line leads through the emergency entrance and along a corridor to a patient bed"
        />

        <div className="mx-auto max-w-7xl px-6 pb-28 pt-16 md:pb-36 md:pt-24">
          <motion.div {...rise()} className="mx-auto max-w-3xl text-center">
            <h3 className="font-display text-4xl font-bold leading-[1.05] tracking-tight text-balance md:text-6xl">
              Know the way before you need it.
            </h3>
            <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Search your city or PIN code, or share your location, and Nearby Care shows hospitals,
              clinics and blood banks around you. MediRoute doesn't send ambulances yet, so in an
              emergency always call 112.
            </p>
          </motion.div>

          <motion.dl
            {...rise(0.1)}
            className="mx-auto mt-16 flex flex-wrap justify-center gap-x-20 gap-y-10 text-center"
          >
            {facts.map((f) => (
              <div key={f.title}>
                <dt className="flex items-center justify-center gap-2 text-sm text-primary">
                  <f.icon className="h-4 w-4" aria-hidden="true" /> {f.title}
                </dt>
                <dd className="mt-2 font-display text-2xl font-bold">
                  {f.href ? (
                    <a
                      href={f.href}
                      className="underline decoration-primary/50 underline-offset-4 hover:decoration-primary"
                    >
                      {f.value}
                    </a>
                  ) : (
                    f.value
                  )}
                </dd>
              </div>
            ))}
          </motion.dl>

          <ul className="mt-24 grid gap-14 md:grid-cols-3 md:gap-8 lg:gap-12">
            {places.map((p, i) => (
              <motion.li key={p.title} {...rise(i * 0.12)}>
                <Link
                  to={p.to}
                  className="group block rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-primary"
                >
                  <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-card">
                    <img
                      src={p.image}
                      alt={p.alt}
                      width={960}
                      height={720}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                    />
                  </div>
                  <h4 className="mt-6 font-display text-2xl font-bold tracking-tight">{p.title}</h4>
                  <p className="mt-2 max-w-[38ch] leading-relaxed text-muted-foreground">
                    {p.text}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-2 font-semibold text-primary">
                    {p.link}
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              </motion.li>
            ))}
          </ul>
        </div>
      </section>
    </MotionConfig>
  );
}
