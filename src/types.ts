import type { Document } from "@langchain/core/documents";

export type Retrieved = {
  doc: Document;
  score: number;
  source: "vector" | "tfidf" | "bm25" | "hybrid" | "rerank";
  debug?: Record<string, unknown>;
};

export type WhereFilter = Record<string, unknown>;

