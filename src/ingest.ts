import crypto from "node:crypto";
import { z } from "zod";
import { loadDocument } from "./loaders.js";
import { chunkDocs } from "./chunking.js";
import { CONFIG } from "./config.js";
import { getEmbeddings } from "./providers.js";
import { buildChromaIndex } from "./vectorstore.js";

function parseArgs(argv: string[]) {
  const args: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!;
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      args[key] = true;
    } else {
      i++;
      args[key] = next;
    }
  }
  return args;
}

const Schema = z.object({
  input: z.string().default("./data/sample.txt"),
  docType: z.string().default("unknown"),
  targetTokens: z.coerce.number().int().min(100).max(2000).default(500),
  overlapRatio: z.coerce.number().min(0).max(0.5).default(0.25)
});

function printDivider(title: string) {
  console.log("\n" + "=".repeat(90));
  console.log(title);
  console.log("=".repeat(90) + "\n");
}

function stableCollectionName(base: string, inputPath: string, docType: string) {
  const h = crypto.createHash("sha1").update(`${inputPath}::${docType}`).digest("hex").slice(0, 10);
  return `${base}_${h}`;
}

async function main() {
  const raw = parseArgs(process.argv.slice(2));
  const parsed = Schema.parse({
    input: typeof raw.input === "string" ? raw.input : undefined,
    docType: typeof raw.docType === "string" ? raw.docType : undefined,
    targetTokens: typeof raw.targetTokens === "string" ? raw.targetTokens : undefined,
    overlapRatio: typeof raw.overlapRatio === "string" ? raw.overlapRatio : undefined
  });

  const collectionName = stableCollectionName(CONFIG.chromaCollection, parsed.input, parsed.docType);

  printDivider("Loading document");
  console.log(`Input: ${parsed.input}`);
  console.log(`docType: ${parsed.docType}`);
  const docs = await loadDocument(parsed.input, { docType: parsed.docType });
  console.log(`Loaded ${docs.length} document(s).`);

  printDivider("Chunking");
  const targetChunkChars = parsed.targetTokens * 4;
  const chunks = await chunkDocs({
    docs,
    targetChunkChars,
    overlapRatio: parsed.overlapRatio
  });
  console.log(`Chunks produced: ${chunks.length}`);

  printDivider("Indexing (Chroma)");
  console.log(`CHROMA_URL: ${CONFIG.chromaUrl}`);
  console.log(`Collection name: ${collectionName}`);
  const embeddings = getEmbeddings();
  await buildChromaIndex({
    collectionName,
    chromaUrl: CONFIG.chromaUrl,
    embeddings,
    docs: chunks
  });
  console.log("Done.");
  console.log("\nNext: run evaluation:");
  console.log(`npm run eval -- --collection ${collectionName} --k 5`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

