# RAG Retrieval Evaluation

- **Collection**: `rag_production_grade_d982be380f`
- **k**: 5
- **Keyword mode**: `bm25`
- **Where filter**: `none`
- **Generated at**: `2026-04-30T09:14:20.602Z`

## Query

**Q:** What is cricket?

### Before (vector-only) Top-5

- **[1]** score=0.7692 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[2]** score=1.0935 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[3]** score=1.3079 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

### Keyword (bm25) Top-5

- **[1]** score=1.3662 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[2]** score=0.5099 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[3]** score=0.4816 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

### After (hybrid) Top-5

- **[1]** score=0.0328 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[2]** score=0.0323 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[3]** score=0.0317 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

- **Rerank skipped**: `Could not locate file: "https://huggingface.co/cross-encoder/ms-marco-MiniLM-L-6-v2/resolve/main/onnx/model_quantized.onnx".`


### LLM output comparison

**Before (vector-only):**

Cricket is a bat-and-ball sport played between two teams of eleven players. One team bats to score runs, while the other bowls and fields to restrict runs and take wickets.

**After (hybrid + rerank):**

Cricket is a bat-and-ball sport played between two teams of eleven players. One team bats to score runs, while the other bowls and fields to restrict runs and take wickets.

---

## Query

**Q:** What are the main formats of cricket?

### Before (vector-only) Top-5

- **[1]** score=0.7651 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[2]** score=0.8778 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[3]** score=1.1707 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

### Keyword (bm25) Top-5

- **[1]** score=1.7188 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[2]** score=1.6680 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[3]** score=1.0732 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

### After (hybrid) Top-5

- **[1]** score=0.0328 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=2`
- **[2]** score=0.0323 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=0`
- **[3]** score=0.0317 meta=`/Users/subramanyarao/Desktop/webknot/chunking-assignment/rag-production-grade/data/cricket.txt | section=Document | chunk=1`

- **Rerank skipped**: `Could not locate file: "https://huggingface.co/cross-encoder/ms-marco-MiniLM-L-6-v2/resolve/main/onnx/model_quantized.onnx".`


### LLM output comparison

**Before (vector-only):**

The main formats of cricket are:
- Test cricket: played over up to 5 days, with each team batting twice.
- ODI (One Day International): 50 overs per side.
- T20: 20 overs per side.

**After (hybrid + rerank):**

The main formats of cricket are:
- Test cricket: played over up to 5 days, with each team batting twice.
- ODI (One Day International): 50 overs per side.
- T20: 20 overs per side.

---
