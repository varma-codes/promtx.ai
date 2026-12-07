import { SEED_TEMPLATES, type PromptTemplateItem } from "@/config/templates-seed";

export interface TemplateQueryFilter {
  q?: string;
  category?: string;
  platformId?: string;
  featuredOnly?: boolean;
  sortBy?: "popular" | "recent";
  page?: number;
  pageSize?: number;
}

export function filterAndPaginateTemplates(
  items: readonly PromptTemplateItem[],
  filter: TemplateQueryFilter
): { items: PromptTemplateItem[]; total: number; page: number; pageSize: number } {
  const q = filter.q?.trim().toLowerCase() || "";
  const page = Math.max(1, filter.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filter.pageSize ?? 12));

  let filtered = items.filter((tpl) => {
    if (filter.category && filter.category !== "all" && tpl.category !== filter.category) {
      return false;
    }
    if (filter.platformId && filter.platformId !== "all" && tpl.platformId !== filter.platformId) {
      return false;
    }
    if (filter.featuredOnly && !tpl.isFeatured) {
      return false;
    }
    if (q) {
      const haystack = [
        tpl.title,
        tpl.description,
        tpl.category,
        tpl.platformId,
        tpl.promptContent,
        ...tpl.tags
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (filter.sortBy === "popular") {
    filtered = [...filtered].sort((a, b) => b.usageCount - a.usageCount);
  } else {
    filtered = [...filtered].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const total = filtered.length;
  const start = (page - 1) * pageSize;
  return {
    items: filtered.slice(start, start + pageSize),
    total,
    page,
    pageSize
  };
}

export function getSeedTemplateById(id: string): PromptTemplateItem | undefined {
  return SEED_TEMPLATES.find((t) => t.id === id);
}
