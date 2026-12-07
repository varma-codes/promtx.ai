"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";

const LazyAICoreCanvas = dynamic(
  () => import("./ai-core-canvas").then((m) => m.AICoreCanvas),
  { ssr: false }
);

function StaticMinimalistFallback() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-border bg-muted p-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand text-brand-foreground">
        <Sparkles className="h-8 w-8" />
      </div>
      <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-foreground">
        PromptX Neural Engine
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Platform-tuned prompt optimization &amp; RAG intelligence
      </p>
    </div>
  );
}

export function HeroCanvasPlaceholder() {
  const reduced = useReducedMotion();
  const [webglSupported, setWebglSupported] = React.useState(false);

  React.useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
      setWebglSupported(Boolean(gl));
    } catch {
      setWebglSupported(false);
    }
  }, []);

  return (
    <div
      aria-label="PromptX AI interactive visual"
      className="relative h-72 w-full overflow-hidden rounded-2xl border border-border bg-muted sm:h-80"
    >
      {!reduced && webglSupported ? <LazyAICoreCanvas /> : <StaticMinimalistFallback />}
    </div>
  );
}
