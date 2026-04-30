import type { Document } from "@langchain/core/documents";
import type { EmbeddingsInterface } from "@langchain/core/embeddings";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import type { WhereFilter } from "./types.js";

export type VectorStoreLike = {
  similaritySearchWithScore: (
    query: string,
    k: number,
    filter?: WhereFilter
  ) => Promise<[Document, number][]>;
};

async function chromaReachable(url: string): Promise<boolean> {
  try {
    const candidates = ["/api/v1/heartbeat", "/api/v2/heartbeat", "/api/v1/version", "/api/v2/version"];
    for (const p of candidates) {
      const res = await fetch(new URL(p, url), { method: "GET" });
      if (res.ok) return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function buildChromaIndex(params: {
  collectionName: string;
  chromaUrl: string;
  embeddings: EmbeddingsInterface;
  docs: Document[];
}): Promise<{ store: VectorStoreLike }> {
  const { collectionName, chromaUrl, embeddings, docs } = params;

  if (!(await chromaReachable(chromaUrl))) {
    throw new Error(
      `Chroma is required but not reachable at ${chromaUrl}. Start it (e.g. from repo root: \`docker compose up -d\`) then retry.`
    );
  }

  try {
    const existing = await Chroma.fromExistingCollection(embeddings, {
      collectionName,
      url: chromaUrl
    });
    await existing.delete({ filter: {} as any });
  } catch {
    // ignore if collection doesn't exist
  }

  const store = await Chroma.fromDocuments(docs, embeddings, { collectionName, url: chromaUrl });
  return { store };
}

export async function openChromaIndex(params: {
  collectionName: string;
  chromaUrl: string;
  embeddings: EmbeddingsInterface;
}) {
  const { collectionName, chromaUrl, embeddings } = params;
  const store = await Chroma.fromExistingCollection(embeddings, { collectionName, url: chromaUrl });
  return store as unknown as VectorStoreLike;
}

