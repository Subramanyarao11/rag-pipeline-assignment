import natural from "natural";
import winkBM25Factory from "wink-bm25-text-search";
import { Document } from "@langchain/core/documents";
import { Retrieved, WhereFilter } from "../types.js";

type KeywordIndex = {
  tfidf: natural.TfIdf;
  bm25?: ReturnType<typeof winkBM25Factory>;
  docs: Document[];
};

function matchesWhere(meta: Record<string, unknown>, where?: WhereFilter) {
  if (!where) return true;
  for (const [k, v] of Object.entries(where)) {
    if (meta?.[k] !== v) return false;
  }
  return true;
}

export function buildKeywordIndex(docs: Document[]): KeywordIndex {
  const tfidf = new natural.TfIdf();
  for (const d of docs) tfidf.addDocument(d.pageContent);

  // BM25 library throws if collection is too small; keep it best-effort.
  let bm25: ReturnType<typeof winkBM25Factory> | undefined;
  try {
    bm25 = winkBM25Factory();
    // Minimal config: one field, default weights.
    bm25.defineConfig({ fldWeights: { body: 1 } });
    // Basic prep: lower-case + tokenization by non-word.
    bm25.definePrepTasks([
      (t: string) => t.toLowerCase(),
      (t: string) => t.replace(/[^\p{L}\p{N}]+/gu, " ").trim(),
      (t: string) => t.split(/\s+/).filter(Boolean)
    ]);
    docs.forEach((d, idx) => bm25!.addDoc({ body: d.pageContent }, idx));
    bm25.consolidate();
  } catch {
    bm25 = undefined;
  }

  return { tfidf, bm25, docs };
}

export function keywordSearch(params: {
  index: KeywordIndex;
  query: string;
  k: number;
  where?: WhereFilter;
  mode: "tfidf" | "bm25";
}): Retrieved[] {
  const { index, query, k, where, mode } = params;
  const out: Retrieved[] = [];

  if (mode === "bm25") {
    if (!index.bm25) {
      // fallback gracefully when BM25 isn't available (e.g., only 1 chunk)
      return keywordSearch({ index, query, k, where, mode: "tfidf" }).map((r) => ({
        ...r,
        debug: { ...(r.debug ?? {}), bm25Fallback: true }
      }));
    }
    const hits = index.bm25.search(query, k * 5); // overfetch then filter by metadata
    for (const h of hits) {
      const doc = index.docs[h[0] as number]!;
      if (!matchesWhere(doc.metadata as any, where)) continue;
      out.push({ doc, score: Number(h[1]), source: "bm25" });
      if (out.length >= k) break;
    }
    return out;
  }

  // TF-IDF: compute score per doc, then sort.
  const scored: { idx: number; score: number }[] = [];
  index.tfidf.tfidfs(query, (i, measure) => {
    const doc = index.docs[i]!;
    if (!matchesWhere(doc.metadata as any, where)) return;
    scored.push({ idx: i, score: measure });
  });
  scored.sort((a, b) => b.score - a.score);
  for (const s of scored.slice(0, k)) {
    out.push({ doc: index.docs[s.idx]!, score: s.score, source: "tfidf" });
  }
  return out;
}

