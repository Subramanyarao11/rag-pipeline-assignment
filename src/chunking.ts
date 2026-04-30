import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { splitIntoSections } from "./loaders.js";

export async function chunkDocs(params: {
  docs: Document[];
  targetChunkChars: number;
  overlapRatio: number;
}) {
  const { docs, targetChunkChars, overlapRatio } = params;
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: targetChunkChars,
    chunkOverlap: Math.floor(targetChunkChars * overlapRatio)
  });

  const out: Document[] = [];
  for (const doc of docs) {
    const blocks = splitIntoSections(doc.pageContent);
    for (const b of blocks) {
      const blockDoc = new Document({
        pageContent: b.text,
        metadata: { ...doc.metadata, section: b.section }
      });
      const chunks = await splitter.splitDocuments([blockDoc]);
      for (let i = 0; i < chunks.length; i++) {
        const c = chunks[i]!;
        out.push(
          new Document({
            pageContent: c.pageContent,
            metadata: {
              ...c.metadata,
              chunkIndex: i,
              charLength: c.pageContent.length
            }
          })
        );
      }
    }
  }
  return out;
}

