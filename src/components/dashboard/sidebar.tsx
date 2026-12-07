"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  CreditCard,
  Folder,
  Heart,
  HelpCircle,
  History,
  Image as ImageIcon,
  LayoutDashboard,
  Mic,
  Scale,
  Settings,
  Sparkles,
  Wrench
} from "lucide-react";
import { cn } from "@/lib/utils";

const SIDEBAR_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/enhance", label: "AI Prompt Enhancer", icon: Sparkles },
  { href: "/image-to-prompt", label: "Image-to-Prompt", icon: ImageIcon },
  { href: "/voice-to-prompt", label: "Voice-to-Prompt", icon: Mic },
  { href: "/library", label: "Prompt Library", icon: BookOpen },
  { href: "/history", label: "Prompt History", icon: History },
  { href: "/organize", label: "My Folders & Saved", icon: Folder },
  { href: "/history?favorites=true", label: "Favorites", icon: Heart },
  { href: "/compare", label: "Prompt Comparison", icon: Scale },
  { href: "/builder", label: "Custom Prompt Builder", icon: Wrench },
  { href: "/analytics", label: "Usage & Analytics", icon: BarChart3 },
  { href: "/subscription", label: "Subscription", icon: CreditCard },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/support", label: "Help & Support", icon: HelpCircle }
];

export function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-full shrink-0 rounded-xl border border-border bg-card p-3 lg:w-60">
      <h2 className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        Workspace
      </h2>
      <nav className="mt-2.5 flex flex-wrap gap-1 lg:flex-col" aria-label="Dashboard navigation">
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href.split("?")[0];
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors",
                active
                  ? "bg-secondary font-semibold text-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-brand" : "text-muted-foreground")} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
