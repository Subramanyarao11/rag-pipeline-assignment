import { Retrieved } from "../types.js";

export function rrfFuse(params: { vector: Retrieved[]; keyword: Retrieved[]; k: number; rrfK?: number }) {
  const { vector, keyword, k, rrfK = 60 } = params;

  const byId = new Map<string, { doc: Retrieved["doc"]; score: number; sources: Set<string> }>();

  const add = (list: Retrieved[], label: string) => {
    for (let i = 0; i < list.length; i++) {
      const r = list[i]!;
      const id = stableId(r.doc);
      const inc = 1 / (rrfK + (i + 1));
      const cur = byId.get(id);
      if (!cur) {
        byId.set(id, { doc: r.doc, score: inc, sources: new Set([label]) });
      } else {
        cur.score += inc;
        cur.sources.add(label);
      }
    }
  };

  add(vector, "vector");
  add(keyword, keyword[0]?.source ?? "keyword");

  const fused = [...byId.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map(
      (x): Retrieved => ({
        doc: x.doc,
        score: x.score,
        source: "hybrid",
        debug: { fusedFrom: [...x.sources] }
      })
    );

  return fused;
}

function stableId(doc: Retrieved["doc"]): string {
  const src = doc.metadata?.source ? String(doc.metadata.source) : "n/a";
  const section = doc.metadata?.section ? String(doc.metadata.section) : "n/a";
  const idx = doc.metadata?.chunkIndex != null ? String(doc.metadata.chunkIndex) : "n/a";
  const len = doc.pageContent.length;
  return `${src}::${section}::${idx}::${len}`;
}

