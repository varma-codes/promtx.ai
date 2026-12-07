export interface RAGEvalCase {
  query: string;
  expectedSourceIds: string[];
  retrievedSourceIds: string[];
}

export interface RAGEvaluationReport {
  totalCases: number;
  precisionAtK: number;
  recallAtK: number;
  mrr: number;
  ndcgAtK: number;
}

export function evaluateRetrievalQuality(cases: RAGEvalCase[], k = 5): RAGEvaluationReport {
  if (cases.length === 0) {
    return { totalCases: 0, precisionAtK: 0, recallAtK: 0, mrr: 0, ndcgAtK: 0 };
  }

  let sumPrecision = 0;
  let sumRecall = 0;
  let sumMrr = 0;
  let sumNdcg = 0;

  for (const c of cases) {
    const topK = c.retrievedSourceIds.slice(0, k);
    const expectedSet = new Set(c.expectedSourceIds);

    const relevantHits = topK.filter((id) => expectedSet.has(id)).length;
    sumPrecision += topK.length > 0 ? relevantHits / topK.length : 0;
    sumRecall += expectedSet.size > 0 ? relevantHits / expectedSet.size : 0;

    const firstRank = topK.findIndex((id) => expectedSet.has(id));
    sumMrr += firstRank >= 0 ? 1 / (firstRank + 1) : 0;

    let dcg = 0;
    topK.forEach((id, idx) => {
      if (expectedSet.has(id)) {
        dcg += 1 / Math.log2(idx + 2);
      }
    });
    let idcg = 0;
    const idealCount = Math.min(k, expectedSet.size);
    for (let i = 0; i < idealCount; i++) {
      idcg += 1 / Math.log2(i + 2);
    }
    sumNdcg += idcg > 0 ? dcg / idcg : 0;
  }

  const n = cases.length;
  return {
    totalCases: n,
    precisionAtK: Number((sumPrecision / n).toFixed(4)),
    recallAtK: Number((sumRecall / n).toFixed(4)),
    mrr: Number((sumMrr / n).toFixed(4)),
    ndcgAtK: Number((sumNdcg / n).toFixed(4))
  };
}
