"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Menu, Sparkles, X } from "lucide-react";
import { SUPPORTED_LANGUAGES, type SupportedLocale } from "@/config/i18n";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Navbar() {
  const pathname = usePathname();
  const { uiLanguage, setUiLanguage, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/#features", label: "Features" },
    { href: "/#how-it-works", label: "How It Works" },
    { href: "/enhance", label: t.nav.enhancer },
    { href: "/library", label: t.nav.library },
    { href: "/pricing", label: "Pricing" },
    { href: "/dashboard", label: "Dashboard" }
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-bold tracking-tight text-foreground">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand text-brand-foreground">
            <Sparkles className="h-4 w-4" />
          </span>
          <span>PromptX</span>
          <span className="text-xs font-medium text-muted-foreground">AI</span>
        </Link>

        <nav className="hidden items-center gap-5 lg:flex" aria-label="Main navigation">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-colors hover:bg-secondary hover:text-foreground",
                  active ? "bg-secondary text-foreground" : "text-muted-foreground"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-border bg-secondary px-2.5 py-1">
            <Globe className="h-3.5 w-3.5 text-muted-foreground" />
            <select
              aria-label="Interface language"
              value={uiLanguage}
              onChange={(e) => setUiLanguage(e.target.value as SupportedLocale)}
              className="bg-transparent text-xs font-medium text-foreground outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-background text-foreground">
                  {lang.nativeName}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden items-center gap-2 sm:flex">
            <Button variant="outline" size="sm" asChild>
              <Link href="/login">{t.nav.signIn}</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">{t.nav.getStarted}</Link>
            </Button>
          </div>

          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="lg:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-border bg-background px-4 py-4 lg:hidden">
          <nav className="flex flex-col space-y-1" aria-label="Mobile navigation">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" className="flex-1" asChild>
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  {t.nav.signIn}
                </Link>
              </Button>
              <Button size="sm" className="flex-1" asChild>
                <Link href="/signup" onClick={() => setMobileOpen(false)}>
                  {t.nav.getStarted}
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
