import type { PromptQualityScore } from "@/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface QualityScoreCardProps {
  score: PromptQualityScore;
}

const DIMENSION_LABELS: Array<{ key: keyof PromptQualityScore["dimensions"]; label: string }> = [
  { key: "clarity", label: "Clarity" },
  { key: "context", label: "Context" },
  { key: "specificity", label: "Specificity" },
  { key: "structure", label: "Structure" },
  { key: "completeness", label: "Completeness" },
  { key: "constraints", label: "Constraints" },
  { key: "expectedOutput", label: "Expected Output" },
  { key: "platformSuitability", label: "Platform Suitability" }
];

export function QualityScoreCard({ score }: QualityScoreCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>AI Prompt Quality Score</CardTitle>
            <CardDescription>{score.disclaimer}</CardDescription>
          </div>
          <Badge variant="default" className="px-3 py-1 text-base font-bold">
            {score.overall} / 100
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2">
          {DIMENSION_LABELS.map(({ key, label }) => {
            const value = score.dimensions[key];
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>{label}</span>
                  <span>{value}/100</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${value}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border p-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
              Strengths
            </h4>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {score.strengths.map((item) => (
                <li key={item}>• {item}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-border p-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
              Weaknesses
            </h4>
            {score.weaknesses.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {score.weaknesses.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">No major structural weaknesses detected.</p>
            )}
          </div>

          <div className="rounded-lg border border-border p-3">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-foreground">
              Suggestions
            </h4>
            {score.suggestions.length > 0 ? (
              <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                {score.suggestions.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">Prompt meets all key structural checks.</p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
