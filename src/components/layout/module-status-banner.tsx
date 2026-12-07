import { Badge } from "@/components/ui/badge";

interface ModuleStatusBannerProps {
  moduleName: string;
  description: string;
}

export function ModuleStatusBanner({ moduleName, description }: ModuleStatusBannerProps) {
  return (
    <div className="rounded-lg border border-border bg-muted/50 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">Update 1 Foundation</Badge>
        <span className="text-sm font-medium">{moduleName}</span>
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
