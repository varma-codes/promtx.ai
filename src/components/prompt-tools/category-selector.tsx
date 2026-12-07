"use client";

import { USER_CATEGORIES } from "@/config/categories";
import type { UserCategoryId } from "@/types";
import { cn } from "@/lib/utils";

interface CategorySelectorProps {
  value: UserCategoryId;
  onChange: (categoryId: UserCategoryId) => void;
}

export function CategorySelector({ value, onChange }: CategorySelectorProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {USER_CATEGORIES.filter((c) => c.enabled).map((category) => {
        const selected = category.id === value;
        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onChange(category.id)}
            aria-pressed={selected}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card text-foreground hover:bg-accent"
            )}
          >
            {category.name}
          </button>
        );
      })}
    </div>
  );
}
