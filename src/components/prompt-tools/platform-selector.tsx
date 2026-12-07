"use client";

import { SUPPORTED_PLATFORMS } from "@/config/platforms";
import type { PlatformId } from "@/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

interface PlatformSelectorProps {
  value: PlatformId;
  onChange: (platformId: PlatformId) => void;
}

export function PlatformSelector({ value, onChange }: PlatformSelectorProps) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {SUPPORTED_PLATFORMS.filter((p) => p.enabled).map((platform) => {
        const selected = platform.id === value;
        return (
          <button
            key={platform.id}
            type="button"
            onClick={() => onChange(platform.id)}
            aria-pressed={selected}
            className={cn(
              "flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors",
              selected
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-card hover:bg-accent/50"
            )}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="text-sm font-semibold">{platform.name}</span>
              <Badge variant="muted">{platform.modality}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{platform.description}</p>
          </button>
        );
      })}
    </div>
  );
}
