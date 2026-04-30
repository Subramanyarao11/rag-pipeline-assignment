# RAG (Production Grade) — Retrieval Accuracy

This project extends a basic RAG pipeline with production-style retrieval improvements:

- **Keyword retrieval** (TF‑IDF / BM25 in Node.js)
- **Embedding retrieval** (OpenAI Embeddings + Chroma)
- **Hybrid retrieval** (keyword + embedding fusion)
- **Simple reranking** (Cross‑Encoder locally via `@xenova/transformers`)
- **Metadata filtering** (section / docType / source)

It also includes an evaluation script that prints **before vs after** and saves artifacts:

- Top‑K retrieval results
- Final LLM outputs (same question, different retrieval modes)
- JSON + Markdown results under `results/`

## Setup

Prereqs:
- Node.js 18+
- Docker (recommended, for Chroma)

```bash
cd rag-production-grade
npm install
cp .env.example .env
```

Make sure your `.env` contains **exactly one** `OPENAI_API_KEY=...` line (no duplicates). If you have multiple `OPENAI_API_KEY` entries, the last one may win and appear “missing”.

Start Chroma (from the directory that contains your `docker-compose.yml`):

```bash
docker compose up -d
```

## Quick start

1) Put a document in `data/` (txt or pdf).

2) Ingest it:

```bash
npm run ingest -- --input ./data/sample.txt --docType notes
```

3) Run evaluation (prints retrieval + answers):

```bash
npm run eval -- --k 5
```

The eval command also **writes artifacts**:

- `results/*.json` (structured)
- `results/*.md` (human-readable)

If you want a stable filename:

```bash
npm run eval -- --collection <your_collection> --k 5 --out results/my-run
```

## Metadata filtering examples

```bash
npm run eval -- --k 5 --where '{"docType":"notes"}'
npm run eval -- --k 5 --where '{"section":"Introduction"}'
```

## Retrieval modes (what “before/after” means)

- **Before**: embedding-only retrieval (Chroma similarity search)
- **Keyword**: TF‑IDF or BM25 over the same chunk set
- **After**: hybrid retrieval (RRF fuse of keyword + vector), optionally followed by reranking

## Notes on reranking

- Reranking is **best-effort**: if the local model can’t be loaded/downloaded, eval still runs and records a “rerank skipped” reason.
- For transformers.js models, use identifiers like:
  - `RERANK_MODEL=Xenova/ms-marco-MiniLM-L-6-v2`

## Notes

- This uses Chroma at `CHROMA_URL` (default `http://localhost:8000`).
- “Before” is **embedding-only** retrieval.
- “After” is **hybrid + rerank** retrieval.
