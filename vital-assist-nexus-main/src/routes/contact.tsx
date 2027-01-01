import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2, Mail, MapPin, Phone, Send, Siren, UserPlus } from "lucide-react";
import { Navbar } from "@/components/site/Navbar";
import { Footer } from "@/components/site/Footer";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { contact, contactTopics, topicLabel } from "@/constants/contact";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — MediRoute" },
      { name: "description", content: "Get in touch with the MediRoute team." },
      { property: "og:title", content: "Contact MediRoute" },
    ],
  }),
  component: ContactPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100, "Keep your name under 100 characters"),
  email: z.string().trim().email("Enter a valid email address").max(254),
  organization: z.string().trim().max(150, "Keep this under 150 characters"),
  topic: z.enum(["hospital", "ambulance", "blood_bank", "technical", "other"], {
    message: "Choose a topic",
  }),
  message: z
    .string()
    .trim()
    .min(10, "Write at least 10 characters")
    .max(2000, "Keep your message under 2,000 characters"),
});
type ContactForm = z.infer<typeof schema>;

const faqs = [
  {
    q: "Can I use this form in an emergency?",
    a: "No. Messages here are not watched around the clock. Call 112, or 108 for an ambulance.",
  },
  {
    q: "How does my hospital, ambulance service or blood bank join?",
    a: "Create an account and choose your role at sign-up. You start with patient access until an admin approves your request.",
  },
  {
    q: "I found wrong hospital or blood bank details. How do I report it?",
    a: "Choose Technical help in the form and tell us the name of the place and what needs fixing.",
  },
];

function ContactPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ text: string; mailto: string } | null>(null);
  const trap = useRef<HTMLInputElement>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { isSubmitting, errors },
  } = useForm<ContactForm>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", organization: "", message: "" },
  });

  const onSubmit = async (d: ContactForm) => {
    setFailed(null);
    // Hidden field that people never see. Only bots fill it in.
    if (trap.current?.value) return;
    const { error } = await supabase.from("contact_messages").insert({
      name: d.name,
      email: d.email,
      organization: d.organization || null,
      topic: d.topic,
      message: d.message,
    });
    if (error) {
      console.error("[contact] message not saved", error.code);
      const subject = `MediRoute: ${topicLabel(d.topic)}`;
      const body = `${d.message}\n\n${d.name}${d.organization ? `\n${d.organization}` : ""}`;
      setFailed({
        text: error.message.includes("contact_rate_limit")
          ? "You've sent a few messages already. Try again in an hour, or email us."
          : "Your message wasn't sent. Nothing you typed is lost: try again, or email us.",
        mailto: `mailto:${contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
      });
      return;
    }
    setSentTo(d.email);
    reset();
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-28 pb-20">
        <section className="mx-auto max-w-6xl px-6">
          <div
            role="note"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-3"
          >
            <p className="flex items-center gap-2.5 text-sm font-medium">
              <Siren className="h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
              In an emergency, don't use this form. Call now.
            </p>
            <div className="flex gap-2">
              <Button asChild variant="destructive" className="h-11">
                <a href="tel:112">
                  <Phone className="mr-2 h-4 w-4" /> Call 112
                </a>
              </Button>
              <Button asChild variant="outline" className="h-11">
                <a href="tel:108">108 Ambulance</a>
              </Button>
            </div>
          </div>

          <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <div>
              <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">
                Let's build a safer city together.
              </h1>
              <p className="mt-4 max-w-md text-muted-foreground">
                Questions, feedback, or want to bring your hospital, ambulance service or blood bank
                to MediRoute? Write to us.
              </p>

              <ul className="mt-10 divide-y divide-border border-y border-border">
                <ContactRow icon={Mail} label="Email">
                  <a
                    href={`mailto:${contact.email}`}
                    className="break-all font-semibold text-primary hover:underline"
                  >
                    {contact.email}
                  </a>
                </ContactRow>
                <ContactRow icon={MapPin} label="Based in">
                  <span className="font-semibold">{contact.location}</span>
                </ContactRow>
                <ContactRow icon={UserPlus} label="Staff access">
                  <Link to="/signup" className="font-semibold text-primary hover:underline">
                    Create an account
                  </Link>
                </ContactRow>
              </ul>
            </div>

            <Card className="p-6 sm:p-8">
              {sentTo ? (
                <div role="status" className="grid min-h-[420px] place-items-center text-center">
                  <div>
                    <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
                    <h2 className="mt-4 font-display text-2xl font-bold">Message sent</h2>
                    <p className="mx-auto mt-2 max-w-sm text-muted-foreground">
                      Thank you. We'll reply to{" "}
                      <span className="break-all font-medium text-foreground">{sentTo}</span>.
                    </p>
                    <Button variant="outline" className="mt-6 h-11" onClick={() => setSentTo(null)}>
                      Send another message
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
                  <h2 className="font-display text-xl font-bold">Send a message</h2>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field id="name" label="Full name" error={errors.name?.message}>
                      <Input
                        id="name"
                        autoComplete="name"
                        className="h-11"
                        aria-invalid={!!errors.name}
                        aria-describedby={errors.name ? "name-error" : undefined}
                        {...register("name")}
                      />
                    </Field>
                    <Field id="email" label="Email" error={errors.email?.message}>
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="h-11"
                        aria-invalid={!!errors.email}
                        aria-describedby={errors.email ? "email-error" : undefined}
                        {...register("email")}
                      />
                    </Field>
                    <Field id="topic" label="Topic" error={errors.topic?.message}>
                      <Controller
                        control={control}
                        name="topic"
                        render={({ field }) => (
                          <Select value={field.value ?? ""} onValueChange={field.onChange}>
                            <SelectTrigger
                              id="topic"
                              ref={field.ref}
                              onBlur={field.onBlur}
                              className="h-11"
                              aria-invalid={!!errors.topic}
                              aria-describedby={errors.topic ? "topic-error" : undefined}
                            >
                              <SelectValue placeholder="Choose a topic" />
                            </SelectTrigger>
                            <SelectContent>
                              {contactTopics.map((t) => (
                                <SelectItem key={t.value} value={t.value}>
                                  {t.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </Field>
                    <Field
                      id="organization"
                      label="Organization (optional)"
                      error={errors.organization?.message}
                    >
                      <Input
                        id="organization"
                        autoComplete="organization"
                        className="h-11"
                        {...register("organization")}
                      />
                    </Field>
                  </div>
                  <Field id="message" label="Message" error={errors.message?.message}>
                    <Textarea
                      id="message"
                      rows={6}
                      aria-invalid={!!errors.message}
                      aria-describedby={errors.message ? "message-error" : undefined}
                      {...register("message")}
                    />
                  </Field>

                  <div className="absolute -left-[9999px]" aria-hidden="true">
                    <label htmlFor="website">Leave this empty</label>
                    <input
                      ref={trap}
                      id="website"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>

                  {failed && (
                    <div
                      role="alert"
                      className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
                    >
                      {failed.text}{" "}
                      <a href={failed.mailto} className="font-semibold text-primary underline">
                        Open in your email app
                      </a>
                    </div>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    disabled={isSubmitting}
                    className="h-12 w-full bg-gradient-primary text-primary-foreground hover:opacity-95"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        Send message <Send className="ml-2 h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    We use these details only to reply to you.
                  </p>
                </form>
              )}
            </Card>
          </div>

          <div className="mt-20 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
            <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
              Before you write
            </h2>
            <Accordion type="single" collapsible className="border-t border-border">
              {faqs.map((f) => (
                <AccordionItem key={f.q} value={f.q}>
                  <AccordionTrigger className="text-left text-base font-semibold">
                    {f.q}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function ContactRow({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Mail;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 py-4">
      <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-sm text-muted-foreground">{label}</div>
        {children}
      </div>
    </li>
  );
}

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
