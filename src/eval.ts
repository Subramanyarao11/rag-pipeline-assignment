import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { CONFIG } from "./config.js";
import { getEmbeddings, getChat } from "./providers.js";
import { openChromaIndex } from "./vectorstore.js";
import type { Retrieved, WhereFilter } from "./types.js";
import { buildKeywordIndex, keywordSearch } from "./retrieval/keyword.js";
import { rrfFuse } from "./retrieval/hybrid.js";
import { rerankCrossEncoder } from "./rerank.js";
import { answerWithContext } from "./rag.js";
import { ChromaClient } from "chromadb";

function parseArgs(argv: string[]) {
  const args: Record<string, string | string[] | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      i++;
      if (key === "query") {
        const prev = args[key];
        args[key] = Array.isArray(prev) ? [...prev, next] : prev ? [String(prev), next] : [next];
      } else {
        args[key] = next;
      }
    }
  }
  return args;
}

const Schema = z.object({
  collection: z.string().optional(),
  k: z.coerce.number().int().min(1).max(20).default(5),
  keyword: z.enum(["tfidf", "bm25"]).default("bm25"),
  where: z.string().optional(),
  out: z.string().optional(),
  query: z
    .array(z.string())
    .default([
      "What are the main chunking strategies and their tradeoffs?",
      "Which approach helps preserve context at chunk boundaries?"
    ])
});

function printDivider(title: string) {
  console.log("\n" + "=".repeat(90));
  console.log(title);
  console.log("=".repeat(90) + "\n");
}

function parseWhere(whereRaw?: string): WhereFilter | undefined {
  if (!whereRaw) return undefined;
  try {
    return JSON.parse(whereRaw) as WhereFilter;
  } catch {
    throw new Error(`Invalid --where JSON: ${whereRaw}`);
  }
}

function stableSource(doc: Retrieved["doc"]) {
  const src = doc.metadata?.source ? String(doc.metadata.source) : "n/a";
  const section = doc.metadata?.section ? String(doc.metadata.section) : "n/a";
  const idx = doc.metadata?.chunkIndex != null ? String(doc.metadata.chunkIndex) : "n/a";
  return `${src} | section=${section} | chunk=${idx}`;
}

function asSerializable(items: Retrieved[]) {
  return items.map((r) => ({
    source: r.source,
    score: r.score,
    meta: r.doc.metadata ?? {},
    text: r.doc.pageContent
  }));
}

function nowSlug() {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(
    d.getMinutes()
  )}${pad(d.getSeconds())}`;
}

async function writeResults(params: {
  outBasePath: string;
  payload: any;
  markdown: string;
}) {
  const dir = path.dirname(params.outBasePath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(params.outBasePath + ".json", JSON.stringify(params.payload, null, 2), "utf-8");
  await fs.writeFile(params.outBasePath + ".md", params.markdown, "utf-8");
}

async function fetchAllDocsFromChroma(params: {
  chromaUrl: string;
  collectionName: string;
}): Promise<any[]> {
  // Use the official Chroma JS client instead of relying on private fields
  // of LangChain's wrapper (which varies across versions).
  const client = new ChromaClient({ path: params.chromaUrl });
  // chromadb JS typings require embeddingFunction even for read-only usage; runtime doesn't.
  const col = await (client as any).getCollection({ name: params.collectionName });

  // Chroma supports pagination; loop until done.
  const docs: any[] = [];
  const { Document } = await import("@langchain/core/documents");

  const pageSize = 1000;
  let offset = 0;
  while (true) {
    const res: any = await col.get({
      include: ["documents", "metadatas"] as any,
      limit: pageSize,
      offset
    });
    const documents: any[] = res?.documents ?? [];
    const metadatas: any[] = res?.metadatas ?? [];
    for (let i = 0; i < documents.length; i++) {
      docs.push(
        new Document({
          pageContent: String(documents[i] ?? ""),
          metadata: (metadatas[i] ?? {}) as any
        })
      );
    }
    if (documents.length < pageSize) break;
    offset += pageSize;
  }

  return docs;
}

function printTopK(title: string, items: Retrieved[], k: number) {
  console.log(title);
  console.log("");
  for (let i = 0; i < Math.min(k, items.length); i++) {
    const r = items[i]!;
    console.log(
      `[${i + 1}] source=${r.source} score=${r.score.toFixed(4)} meta=${stableSource(r.doc)}`
    );
    console.log(r.doc.pageContent.trim());
    console.log("");
  }
}

async function main() {
  const raw = parseArgs(process.argv.slice(2));
  const parsed = Schema.parse({
    collection: typeof raw.collection === "string" ? raw.collection : undefined,
    k: typeof raw.k === "string" ? raw.k : undefined,
    keyword: typeof raw.keyword === "string" ? raw.keyword : undefined,
    where: typeof raw.where === "string" ? raw.where : undefined,
    out: typeof raw.out === "string" ? raw.out : undefined,
    query: Array.isArray(raw.query) ? raw.query : undefined
  });

  const where = parseWhere(parsed.where);
  const embeddings = getEmbeddings();
  const llm = getChat();

  const collectionName = parsed.collection ?? CONFIG.chromaCollection;
  const outBase =
    parsed.out ??
    path.join("results", `eval_${collectionName}_${parsed.keyword}_${parsed.k}_${nowSlug()}`);

  printDivider("Opening Chroma index");
  console.log(`CHROMA_URL: ${CONFIG.chromaUrl}`);
  console.log(`Collection: ${collectionName}`);
  if (where) console.log(`Metadata filter (where): ${JSON.stringify(where)}`);
  console.log(`Output base: ${outBase}.{json,md}`);

  const store: any = await openChromaIndex({
    collectionName,
    chromaUrl: CONFIG.chromaUrl,
    embeddings
  });

  printDivider("Building keyword index (TF‑IDF / BM25)");
  const allDocs = await fetchAllDocsFromChroma({ chromaUrl: CONFIG.chromaUrl, collectionName });
  console.log(`Docs for keyword index: ${allDocs.length}`);
  const kwIndex = buildKeywordIndex(allDocs);

  const runPayload: any = {
    generatedAt: new Date().toISOString(),
    chromaUrl: CONFIG.chromaUrl,
    collection: collectionName,
    k: parsed.k,
    keywordMode: parsed.keyword,
    where: where ?? null,
    queries: [] as any[]
  };
  const mdLines: string[] = [];
  mdLines.push(`# RAG Retrieval Evaluation\n`);
  mdLines.push(`- **Collection**: \`${collectionName}\``);
  mdLines.push(`- **k**: ${parsed.k}`);
  mdLines.push(`- **Keyword mode**: \`${parsed.keyword}\``);
  mdLines.push(`- **Where filter**: \`${where ? JSON.stringify(where) : "none"}\``);
  mdLines.push(`- **Generated at**: \`${runPayload.generatedAt}\``);
  mdLines.push("");

  for (const q of parsed.query) {
    printDivider(`Query: ${q}`);

    // BEFORE: vector-only
    const vecRaw = await store.similaritySearchWithScore(q, parsed.k, where);
    const vector: Retrieved[] = vecRaw.map(([doc, score]: any) => ({
      doc,
      score: Number(score),
      source: "vector"
    }));

    // Keyword
    const keyword = keywordSearch({ index: kwIndex, query: q, k: parsed.k, where, mode: parsed.keyword });

    // Hybrid
    const hybrid = rrfFuse({ vector, keyword, k: parsed.k });

    // AFTER: hybrid + optional rerank
    const { reranked, used, error } = await rerankCrossEncoder({ query: q, candidates: hybrid, k: parsed.k });

    printTopK(`Before (vector-only) Top-${parsed.k}:`, vector, parsed.k);
    printTopK(`Keyword (${parsed.keyword}) Top-${parsed.k}:`, keyword, parsed.k);
    printTopK(`After (hybrid${used ? " + rerank" : ""}) Top-${parsed.k}:`, reranked, parsed.k);
    if (!used && error) console.log(`Rerank skipped (reason): ${error}\n`);

    const beforeAnswer = await answerWithContext({
      llm,
      question: q,
      contextChunks: vector.map((r) => ({ content: r.doc.pageContent, source: stableSource(r.doc) }))
    });
    const afterAnswer = await answerWithContext({
      llm,
      question: q,
      contextChunks: reranked.map((r) => ({ content: r.doc.pageContent, source: stableSource(r.doc) }))
    });

    console.log("LLM output comparison:\n");
    console.log("Before (vector-only):\n");
    console.log(beforeAnswer.trim() + "\n");
    console.log("After (hybrid + rerank):\n");
    console.log(afterAnswer.trim() + "\n");

    runPayload.queries.push({
      query: q,
      retrieval: {
        before_vector: asSerializable(vector),
        keyword: asSerializable(keyword),
        after_hybrid: asSerializable(reranked),
        rerankUsed: used,
        rerankError: used ? null : error ?? null
      },
      llm: {
        before_vector: beforeAnswer,
        after_hybrid_rerank: afterAnswer
      }
    });

    mdLines.push(`## Query\n\n**Q:** ${q}\n`);
    mdLines.push(`### Before (vector-only) Top-${parsed.k}\n`);
    vector.slice(0, parsed.k).forEach((r, i) => {
      mdLines.push(`- **[${i + 1}]** score=${r.score.toFixed(4)} meta=\`${stableSource(r.doc)}\``);
    });
    mdLines.push("");
    mdLines.push(`### Keyword (${parsed.keyword}) Top-${parsed.k}\n`);
    keyword.slice(0, parsed.k).forEach((r, i) => {
      mdLines.push(`- **[${i + 1}]** score=${r.score.toFixed(4)} meta=\`${stableSource(r.doc)}\``);
    });
    mdLines.push("");
    mdLines.push(`### After (hybrid${used ? " + rerank" : ""}) Top-${parsed.k}\n`);
    reranked.slice(0, parsed.k).forEach((r, i) => {
      mdLines.push(`- **[${i + 1}]** score=${r.score.toFixed(4)} meta=\`${stableSource(r.doc)}\``);
    });
    if (!used && error) mdLines.push(`\n- **Rerank skipped**: \`${error}\`\n`);
    mdLines.push("");
    mdLines.push("### LLM output comparison\n");
    mdLines.push("**Before (vector-only):**\n");
    mdLines.push(beforeAnswer.trim() + "\n");
    mdLines.push("**After (hybrid + rerank):**\n");
    mdLines.push(afterAnswer.trim() + "\n");
    mdLines.push("---\n");
  }

  await writeResults({ outBasePath: outBase, payload: runPayload, markdown: mdLines.join("\n") });

  printDivider("Done");
  console.log("Tip: pass multiple --query flags and tweak --keyword/--where to compare behavior.");
  console.log(`Saved: ${outBase}.json`);
  console.log(`Saved: ${outBase}.md`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

