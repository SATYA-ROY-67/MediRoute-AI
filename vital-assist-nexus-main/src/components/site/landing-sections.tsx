import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";
import {
  Siren, Ambulance, Building2, Droplet, ShieldCheck, Brain, Map, Bell,
  HeartPulse, Activity, ArrowRight, CheckCircle2, Sparkles, Users,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { SectionHeading } from "@/components/common";
import { platformFacts } from "@/constants/facts";

export function Hero() {
  return (
    <section className="relative overflow-hidden pt-32 pb-20 md:pt-40 md:pb-28">
      <div className="absolute inset-0 bg-hero" />
      <div className="absolute inset-0 grid-bg" />

      <div className="relative mx-auto max-w-7xl px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" /> AI-Powered Emergency Response Platform
          </div>

          <h1 className="font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">
            The fastest way from <br className="hidden sm:block" />
            <span className="gradient-text">emergency to care.</span>
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base text-muted-foreground sm:text-lg">
            MediRoute connects patients, hospitals, ambulances and blood banks in one place,
            with SOS requests, symptom triage and nearby care search.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="relative z-10 h-12 bg-gradient-primary px-7 text-base font-semibold text-primary-foreground shadow-glow hover:opacity-95">
              <Link to="/signup">
                Get Started Free <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <SosButton />
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            {["Role-based access", "Encrypted connections", "Live dashboards", "Free for patients"].map((t) => (
              <div key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> {t}</div>
            ))}
          </div>
        </motion.div>

        <HeroVisual />
      </div>
    </section>
  );
}

function SosButton() {
  return (
    <Link to="/dashboard/patient" className="relative inline-flex">
      <span className="absolute inset-0 animate-pulse-ring rounded-full bg-destructive/40" />
      <button className="relative inline-flex h-12 items-center gap-2 rounded-full bg-gradient-emergency px-7 text-base font-bold text-destructive-foreground shadow-emergency transition-transform hover:scale-[1.02]">
        <Siren className="h-5 w-5" /> Emergency SOS
      </button>
    </Link>
  );
}

function HeroVisual() {
  const nodes = [
    { icon: HeartPulse, label: "Patient", pos: "left-4 top-4 sm:left-10 sm:top-10", tone: "from-destructive to-destructive/70" },
    { icon: Ambulance,  label: "Ambulance", pos: "right-4 top-14 sm:right-16 sm:top-24", tone: "from-primary to-primary-glow" },
    { icon: Building2,  label: "Hospital", pos: "right-3 bottom-6 sm:right-24 sm:bottom-16", tone: "from-accent to-primary" },
    { icon: Droplet,    label: "Blood Bank", pos: "left-3 bottom-6 sm:left-20 sm:bottom-20", tone: "from-destructive to-accent" },
  ];
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.3, duration: 0.7 }}
      className="relative mx-auto mt-16 h-[340px] max-w-5xl md:h-[440px]"
    >
      <div className="absolute inset-0 rounded-3xl border border-border glass shadow-lg" />
      <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/5 via-transparent to-accent/5" />

      {/* central AI brain */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative">
          <div className="absolute inset-0 animate-pulse-ring rounded-full bg-primary/30" />
          <div className="relative grid h-24 w-24 place-items-center rounded-full bg-gradient-primary shadow-glow">
            <Brain className="h-10 w-10 text-primary-foreground" strokeWidth={2} />
          </div>
          <div className="mt-3 text-center text-xs font-semibold uppercase tracking-widest text-primary">MediRoute AI</div>
        </div>
      </div>

      {nodes.map((n, i) => (
        <motion.div
          key={n.label}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 + i * 0.15 }}
          className={`absolute ${n.pos} animate-float`}
          style={{ animationDelay: `${i * 0.4}s` }}
        >
          <div className="glass-strong flex items-center gap-2.5 rounded-2xl px-3 py-3 shadow-md sm:px-4">
            <div className={`grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br ${n.tone} text-primary-foreground`}>
              <n.icon className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Node</div>
              <div className="text-sm font-bold">{n.label}</div>
            </div>
          </div>
        </motion.div>
      ))}
    </motion.div>
  );
}

const features = [
  { icon: Brain, title: "AI Triage Engine", desc: "Scores symptoms and vitals, then suggests a severity level and department. Not a diagnosis." },
  { icon: Map, title: "Smart Route Planning", desc: "See Dijkstra's shortest-path algorithm work step by step on a sample hospital network." },
  { icon: Siren, title: "One-Tap SOS", desc: "Save an emergency request with symptoms and location. Dispatch is a simulation for now." },
  { icon: Building2, title: "Hospital Sync", desc: "A hospital dashboard for incoming cases, beds, ICU and specialties." },
  { icon: Droplet, title: "Blood Bank Network", desc: "Raise blood requests by group and urgency, and track stock from the blood bank dashboard." },
  { icon: ShieldCheck, title: "Protected Data", desc: "Encrypted connections, with database rules that limit each role to the data it needs." },
];

export function Features() {
  return (
    <section id="features" className="relative py-24">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading
          eyebrow="Features"
          title="Built for the moments that matter most"
          description="Tools for each side of an emergency, from the patient's first tap to the hospital dashboard."
        />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ delay: i * 0.05 }}
            >
              <Card className="group h-full overflow-hidden border-border/60 p-6 transition-all hover:-translate-y-1 hover:shadow-lg">
                <div className="mb-4 inline-grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/10 text-primary transition-transform group-hover:scale-110">
                  <f.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 font-display text-lg font-bold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Stats() {
  return (
    <section className="py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="glass-strong grid grid-cols-2 gap-6 rounded-3xl p-8 shadow-lg md:grid-cols-4 md:p-10">
          {platformFacts.map((s, i) => (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="text-center"
            >
              <div className="font-display text-3xl font-bold gradient-text md:text-4xl lg:text-5xl">{s.value}</div>
              <div className="mt-1 text-xs font-medium uppercase tracking-wider text-muted-foreground md:text-sm">{s.label}</div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorks() {
  const steps = [
    { icon: Siren, title: "Tap SOS", desc: "A signed-in patient taps SOS, then picks the severity and symptoms." },
    { icon: Brain, title: "AI Triage", desc: "The triage tool suggests a severity level and the right department." },
    { icon: Ambulance, title: "Dispatch", desc: "The request appears on the ambulance dashboard. Dispatch is simulated today." },
    { icon: Building2, title: "Hospital Ready", desc: "Hospital staff see the incoming case and its severity on their dashboard." },
  ];
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading eyebrow="How it works" title="From SOS to hospital in four steps" />
        <div className="relative grid gap-6 md:grid-cols-4">
          <div className="pointer-events-none absolute left-0 right-0 top-9 hidden h-px bg-gradient-to-r from-transparent via-border to-transparent md:block" />
          {steps.map((s, i) => (
            <motion.div
              key={s.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="relative text-center"
            >
              <div className="relative z-10 mx-auto grid h-18 w-18 place-items-center rounded-2xl bg-gradient-primary p-4 text-primary-foreground shadow-glow">
                <s.icon className="h-7 w-7" />
              </div>
              <div className="mt-3 text-xs font-bold uppercase tracking-widest text-primary">Step {i + 1}</div>
              <h3 className="mt-1 font-display text-lg font-bold">{s.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{s.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Audience() {
  const items = [
    { icon: HeartPulse, name: "Patients", role: "Patient dashboard", text: "Keep medical records, appointments and emergency contacts together, and raise an SOS request." },
    { icon: Ambulance, name: "Ambulance teams", role: "Ambulance dashboard", text: "See active requests with pickup, destination and status in one list." },
    { icon: Building2, name: "Hospitals and blood banks", role: "Staff dashboards", text: "Follow incoming cases, bed capacity, blood stock and open blood requests." },
  ];
  return (
    <section className="py-24">
      <div className="mx-auto max-w-7xl px-6">
        <SectionHeading eyebrow="Who it's for" title="Built for patients, dispatchers and hospitals" />
        <div className="grid gap-6 md:grid-cols-3">
          {items.map((t, i) => (
            <motion.div key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
            >
              <Card className="h-full p-6">
                <div className="mb-3 text-primary"><Users className="h-4 w-4" /></div>
                <p className="text-sm leading-relaxed">{t.text}</p>
                <div className="mt-5 flex items-center gap-3 border-t border-border pt-4">
                  <div className="grid h-9 w-9 place-items-center rounded-full bg-gradient-primary text-xs font-bold text-primary-foreground">
                    <t.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.role}</div>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function FAQ() {
  const items = [
    { q: "Does MediRoute send a real ambulance?", a: "Not yet. The SOS flow is a simulation while MediRoute is in development. In a real emergency, call 112 or 108." },
    { q: "Is MediRoute available across India?", a: "Nearby Care finds hospitals, clinics and blood banks across India using OpenStreetMap. The hospital directory inside the app currently holds sample data for Ludhiana." },
    { q: "How does triage work?", a: "It scores the symptoms and vitals you enter, then suggests a severity level and department. It supports decisions and does not replace a doctor." },
    { q: "How is patient data protected?", a: "Connections are encrypted, and database access rules limit each role to the data it needs." },
    { q: "Can I sign up as a hospital, ambulance or blood bank?", a: "Yes. Choose your role at sign-up. You start with patient access until an admin approves your request." },
    { q: "Is there a cost for patients?", a: "No. Patients can use MediRoute for free." },
  ];
  return (
    <section className="py-24">
      <div className="mx-auto max-w-3xl px-6">
        <SectionHeading eyebrow="FAQ" title="Frequently asked questions" />
        <Accordion type="single" collapsible className="glass-strong overflow-hidden rounded-2xl">
          {items.map((it, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border-b border-border/60 px-5 last:border-0">
              <AccordionTrigger className="text-left text-base font-semibold">{it.q}</AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">{it.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

export function ContactCTA() {
  return (
    <section id="contact" className="py-24">
      <div className="mx-auto max-w-6xl px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-primary p-8 text-primary-foreground shadow-glow md:p-14">
          <div className="absolute inset-0 grid-bg opacity-20" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid gap-10 md:grid-cols-2">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <MessageSquare className="h-3.5 w-3.5" /> Talk to us
              </div>
              <h2 className="font-display text-3xl font-bold leading-tight md:text-4xl">
                Bring your hospital or fleet to MediRoute
              </h2>
              <p className="mt-3 text-sm opacity-90 md:text-base">
                Hospitals, ambulance teams and blood banks can create an account and request staff access.
              </p>
              <div className="mt-6 space-y-2 text-sm opacity-90">
                <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Staff access is approved by an admin</div>
                <div className="flex items-center gap-2"><Activity className="h-4 w-4" /> A dashboard for each role</div>
                <div className="flex items-center gap-2"><Bell className="h-4 w-4" /> In-app notifications</div>
              </div>
            </div>
            <div className="glass-strong space-y-3 rounded-2xl p-6 text-foreground">
              <h3 className="font-display text-lg font-bold">Request staff access</h3>
              <p className="text-sm text-muted-foreground">
                Create an account and choose Hospital, Ambulance or Blood Bank. Your request goes to an admin for approval.
              </p>
              <Button asChild className="w-full bg-gradient-primary text-primary-foreground hover:opacity-95">
                <Link to="/signup">Create an account <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild variant="outline" className="w-full">
                <Link to="/nearby">Find care near you</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
