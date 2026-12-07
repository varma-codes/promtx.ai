"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";

const LazyAICoreCanvas = dynamic(
  () => import("./ai-core-canvas").then((m) => m.AICoreCanvas),
  { ssr: false }
);

function StaticFuturisticFallback() {
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-slate-950 via-indigo-950/40 to-cyan-950/30 p-6 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full border border-cyan-400/50 bg-cyan-500/10 shadow-[0_0_40px_rgba(34,211,238,0.25)]">
        <Sparkles className="h-9 w-9 text-cyan-300" />
      </div>
      <p className="mt-4 text-xs font-medium tracking-wider text-cyan-300 uppercase">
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
      className="relative h-72 w-full overflow-hidden rounded-2xl border border-cyan-500/30 bg-card/60 shadow-[0_0_50px_rgba(56,189,248,0.12)] sm:h-80"
    >
      {!reduced && webglSupported ? <LazyAICoreCanvas /> : <StaticFuturisticFallback />}
    </div>
  );
}
