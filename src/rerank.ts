import { pipeline, env } from "@xenova/transformers";
import { Retrieved } from "./types.js";
import { CONFIG } from "./config.js";

// Keep artifacts within the project folder (avoid polluting user home).
env.cacheDir = ".cache/transformers";

export async function rerankCrossEncoder(params: {
  query: string;
  candidates: Retrieved[];
  k: number;
}): Promise<{ reranked: Retrieved[]; used: boolean; error?: string }> {
  const { query, candidates, k } = params;
  if (candidates.length === 0) return { reranked: [], used: false };

  try {
    const clf = await pipeline("text-classification", CONFIG.rerankModel, {
      // quantized keeps it reasonably fast on CPU
      quantized: true
    });

    const scored = await Promise.all(
      candidates.map(async (c) => {
        // transformers.js pipeline typing doesn't currently expose text-pair;
        // for this model, joining as a single sequence works well enough for a simple rerank.
        const input = `${query}\n\n${c.doc.pageContent}`;
        const res: any = await clf(input);
        const score = Array.isArray(res) ? Number(res[0]?.score ?? 0) : Number(res?.score ?? 0);
        return { c, score };
      })
    );

    scored.sort((a, b) => b.score - a.score);
    const reranked = scored.slice(0, k).map(({ c, score }) => ({
      ...c,
      score,
      source: "rerank" as const,
      debug: { ...(c.debug ?? {}), rerankModel: CONFIG.rerankModel }
    }));
    return { reranked, used: true };
  } catch (e: any) {
    return { reranked: candidates.slice(0, k), used: false, error: String(e?.message ?? e) };
  }
}

