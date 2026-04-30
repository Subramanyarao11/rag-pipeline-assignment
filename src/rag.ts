import { ChatPromptTemplate } from "@langchain/core/prompts";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

export async function answerWithContext(params: {
  llm: BaseChatModel;
  question: string;
  contextChunks: { content: string; source?: string }[];
}): Promise<string> {
  const { llm, question, contextChunks } = params;

  const context = contextChunks
    .map((c, idx) => {
      const header = c.source ? `Source: ${c.source}` : `Chunk ${idx + 1}`;
      return `### ${header}\n${c.content}`;
    })
    .join("\n\n");

  const prompt = ChatPromptTemplate.fromMessages([
    [
      "system",
      "You are a concise assistant. Answer using only the provided context. If missing, say you don't know."
    ],
    ["human", "Context:\n{context}\n\nQuestion:\n{question}"]
  ]);

  const chain = prompt.pipe(llm);
  const res = await chain.invoke({ context, question });
  return typeof res.content === "string" ? res.content : JSON.stringify(res.content);
}

