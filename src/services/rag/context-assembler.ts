import type {
  RAGAssembledContext,
  RAGRetrievedCandidate,
  RAGSourceCitation,
  RetrievalMethod
} from "@/types";
import { sanitizeRetrievedSnippet } from "./security";

function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(a.toLowerCase().split(/\s+/).filter(Boolean));
  const setB = new Set(b.toLowerCase().split(/\s+/).filter(Boolean));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const w of setA) {
    if (setB.has(w)) intersection++;
  }
  return intersection / (setA.size + setB.size - intersection);
}

export function assembleRAGContext(params: {
  query: string;
  candidates: RAGRetrievedCandidate[];
  maxContextTokens: number;
  retrievalMethod: RetrievalMethod;
  rerankingUsed: boolean;
}): RAGAssembledContext {
  const selectedTexts: string[] = [];
  const citations: RAGSourceCitation[] = [];
  const categories = new Set<string>();
  let totalTokens = 0;
  let hasSuspiciousContent = false;

  for (const cand of params.candidates) {
    const { sanitized, suspicious } = sanitizeRetrievedSnippet(cand.chunk.text);
    if (suspicious) hasSuspiciousContent = true;

    // Deduplicate near-identical snippets
    if (selectedTexts.some((existing) => jaccardSimilarity(existing, sanitized) > 0.85)) {
      continue;
    }

    const header = `[Source: ${cand.chunk.documentTitle}${
      cand.chunk.heading ? ` | Section: ${cand.chunk.heading}` : ""
    }${cand.chunk.pageNumber ? ` | Page ${cand.chunk.pageNumber}` : ""}]`;
    const block = `<retrieved_reference>\n${header}\n${sanitized}\n</retrieved_reference>`;
    const blockTokens = estimateTokens(block);

    if (totalTokens + blockTokens > params.maxContextTokens && selectedTexts.length > 0) {
      break;
    }

    selectedTexts.push(sanitized);
    totalTokens += blockTokens;
    categories.add(cand.chunk.categoryId);

    citations.push({
      sourceId: cand.chunk.sourceId,
      documentTitle: cand.chunk.documentTitle,
      categoryId: cand.chunk.categoryId,
      platformId: cand.chunk.platformId,
      heading: cand.chunk.heading,
      pageNumber: cand.chunk.pageNumber,
      sourceUrl: cand.chunk.sourceUrl,
      sourceVersion: cand.chunk.sourceVersion,
      relevanceScore: cand.rerankScore ?? cand.fusedScore
    });
  }

  const contextText = citations
    .map((c, idx) => {
      const header = `[Source ${idx + 1}: ${c.documentTitle}${c.heading ? ` — ${c.heading}` : ""}]`;
      return `<retrieved_reference>\n${header}\n${selectedTexts[idx]}\n</retrieved_reference>`;
    })
    .join("\n\n");

  return {
    query: params.query,
    contextText,
    citations,
    retrievalMethod: params.retrievalMethod,
    rerankingUsed: params.rerankingUsed,
    estimatedTokens: totalTokens,
    selectedCategories: Array.from(categories),
    hasSuspiciousContent
  };
}
