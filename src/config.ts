import "dotenv/config";

export const CONFIG = {
  chromaUrl: process.env.CHROMA_URL ?? "http://localhost:8000",
  chromaCollection: process.env.CHROMA_COLLECTION ?? "rag_production_grade",

  openaiApiKey: process.env.OPENAI_API_KEY ?? "",
  openaiEmbedModel: process.env.OPENAI_EMBED_MODEL ?? "text-embedding-3-small",
  openaiChatModel: process.env.OPENAI_CHAT_MODEL ?? "gpt-4o-mini",

  rerankModel: process.env.RERANK_MODEL ?? "Xenova/ms-marco-MiniLM-L-6-v2"
} as const;

