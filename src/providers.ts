import { OpenAIEmbeddings, ChatOpenAI } from "@langchain/openai";
import { CONFIG } from "./config.js";

export function getEmbeddings() {
  if (!CONFIG.openaiApiKey) {
    throw new Error("Missing OPENAI_API_KEY. Set it in rag-production-grade/.env");
  }
  return new OpenAIEmbeddings({
    apiKey: CONFIG.openaiApiKey,
    model: CONFIG.openaiEmbedModel
  });
}

export function getChat() {
  if (!CONFIG.openaiApiKey) {
    throw new Error("Missing OPENAI_API_KEY. Set it in rag-production-grade/.env");
  }
  return new ChatOpenAI({
    apiKey: CONFIG.openaiApiKey,
    model: CONFIG.openaiChatModel,
    temperature: 0.1
  });
}

