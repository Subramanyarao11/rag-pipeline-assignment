import fs from "node:fs/promises";
import path from "node:path";
import * as pdfParse from "pdf-parse";
import { Document } from "@langchain/core/documents";

function guessDocType(p: string): "pdf" | "txt" {
  const ext = path.extname(p).toLowerCase();
  return ext === ".pdf" ? "pdf" : "txt";
}

export async function loadDocument(inputPath: string, meta: { docType?: string } = {}) {
  const abs = path.resolve(inputPath);
  const kind = guessDocType(abs);
  const raw =
    kind === "pdf"
      ? (await (pdfParse as any)(await fs.readFile(abs))).text
      : await fs.readFile(abs, "utf-8");

  const content = raw.replace(/\r\n/g, "\n").trim();
  return [
    new Document({
      pageContent: content,
      metadata: {
        source: abs,
        docType: meta.docType ?? "unknown"
      }
    })
  ];
}

type SectionedBlock = { section: string; text: string };

// Simple sectioner: tracks current section by markdown-ish headings.
export function splitIntoSections(text: string): SectionedBlock[] {
  const lines = text.split("\n");
  let current = "Document";
  let buf: string[] = [];
  const out: SectionedBlock[] = [];

  const flush = () => {
    const t = buf.join("\n").trim();
    if (t) out.push({ section: current, text: t });
    buf = [];
  };

  for (const line of lines) {
    const m = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*$/);
    if (m) {
      flush();
      current = m[2]!.trim();
      continue;
    }
    buf.push(line);
  }

  flush();
  return out.length ? out : [{ section: "Document", text }];
}

