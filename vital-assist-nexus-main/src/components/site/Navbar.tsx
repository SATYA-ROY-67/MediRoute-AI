import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X, Siren, User as UserIcon } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Logo } from "@/components/brand/Logo";
import { ThemeToggle } from "@/components/brand/ThemeToggle";
import { Button } from "@/components/ui/button";
import { siteNav } from "@/constants/nav";
import { useAuth, roleHome } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function Navbar({ overDarkHero = false }: { overDarkHero?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  // The home page opens on a dark full-height screen, so the bar uses the dark theme until it is passed.
  const [overDark, setOverDark] = useState(overDarkHero);
  const { user } = useAuth();

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      setOverDark(overDarkHero && window.scrollY < window.innerHeight - 60);
    };
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [overDarkHero]);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-300",
        scrolled ? "py-2" : "py-4",
        overDark && "dark text-foreground",
      )}
    >
      <div className="mx-auto max-w-7xl px-4">
        <div
          className={cn(
            "flex items-center justify-between rounded-2xl px-4 py-2.5 transition-all",
            scrolled || overDark ? "glass-strong shadow-md" : "bg-transparent",
          )}
        >
          <Logo />
          <nav className="hidden items-center gap-1 md:flex">
            {siteNav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeProps={{ className: "text-foreground bg-muted/60" }}
                inactiveProps={{ className: "text-muted-foreground" }}
                activeOptions={{ exact: true }}
                className="rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:text-foreground hover:bg-muted/60"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {user ? (
              <Button asChild size="sm" className="hidden bg-gradient-primary text-primary-foreground shadow-glow hover:opacity-95 sm:inline-flex">
                <Link to={roleHome(user.role)}><UserIcon className="mr-1 h-4 w-4" /><span className="max-w-32 truncate">{user.name}</span></Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link to="/login">Login</Link>
                </Button>
                <Button asChild size="sm" className="hidden bg-gradient-primary text-primary-foreground shadow-glow hover:opacity-95 sm:inline-flex">
                  <Link to="/signup">Get Started</Link>
                </Button>
              </>
            )}
            <Button
              asChild
              size="sm"
              variant="destructive"
              className="hidden shadow-emergency md:inline-flex"
            >
              <Link to="/dashboard/patient">
                <Siren className="mr-1 h-4 w-4" /> SOS
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setOpen((o) => !o)}
              aria-label="Menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="glass-strong mt-2 overflow-hidden rounded-2xl p-3 md:hidden"
            >
              <div className="flex flex-col gap-1">
                {siteNav.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
                  >
                    {item.label}
                  </Link>
                ))}
                {user ? (
                  <Button asChild size="sm" className="mt-2 bg-gradient-primary text-primary-foreground">
                    <Link to={roleHome(user.role)} onClick={() => setOpen(false)}><UserIcon className="mr-1 h-4 w-4" />{user.name}</Link>
                  </Button>
                ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link to="/login" onClick={() => setOpen(false)}>Login</Link>
                  </Button>
                  <Button asChild size="sm" className="bg-gradient-primary text-primary-foreground">
                    <Link to="/signup" onClick={() => setOpen(false)}>Sign Up</Link>
                  </Button>
                </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
