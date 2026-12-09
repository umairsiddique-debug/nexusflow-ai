import hashlib
import io
import math
import re
from collections import Counter
from typing import Sequence
import httpx
from pypdf import PdfReader
from app.core.config import settings
from app.models.schemas_db import DocumentChunk

EMBEDDING_DIM = 64


def extract_text_from_bytes(filename: str, raw_bytes: bytes) -> str:
    lower = filename.lower()
    if lower.endswith(".pdf"):
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n\n".join(pages).strip()
    return raw_bytes.decode("utf-8", errors="ignore").strip()


def chunk_text(text: str, chunk_size: int = 700, overlap: int = 120) -> list[str]:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return []
    chunks: list[str] = []
    start = 0
    while start < len(cleaned):
        end = min(start + chunk_size, len(cleaned))
        chunks.append(cleaned[start:end].strip())
        if end == len(cleaned):
            break
        start = max(0, end - overlap)
    return chunks


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-zA-Z0-9]{2,}", text.lower())


def compute_embedding(text: str, dim: int = EMBEDDING_DIM) -> list[float]:
    """Deterministic lightweight feature-hashing embedding (zero external dependencies)."""
    vec = [0.0] * dim
    tokens = tokenize(text)
    if not tokens:
        return vec
    for tok in tokens:
        digest = hashlib.sha256(tok.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "big") % dim
        sign = 1.0 if (digest[2] % 2 == 0) else -1.0
        vec[idx] += sign
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 5) for v in vec]


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def lexical_overlap_score(query: str, content: str) -> float:
    q_tokens = Counter(tokenize(query))
    c_tokens = Counter(tokenize(content))
    if not q_tokens or not c_tokens:
        return 0.0
    overlap = sum(min(q_tokens[t], c_tokens[t]) for t in q_tokens)
    return overlap / (sum(q_tokens.values()) + 1.0)


def hybrid_rank(
    query: str,
    chunks_with_names: list[tuple[DocumentChunk, str]],
    top_k: int = 4,
) -> list[dict]:
    q_emb = compute_embedding(query)
    scored = []
    for chunk, filename in chunks_with_names:
        sem = cosine_similarity(q_emb, chunk.embedding or [])
        lex = lexical_overlap_score(query, chunk.content)
        score = round(0.55 * sem + 0.45 * lex, 4)
        scored.append(
            {
                "document_id": chunk.document_id,
                "filename": filename,
                "chunk_index": chunk.chunk_index,
                "score": max(0.0, score),
                "content": chunk.content,
                "excerpt": chunk.content[:220] + ("..." if len(chunk.content) > 220 else ""),
            }
        )
    scored.sort(key=lambda x: x["score"], reverse=True)
    return scored[:top_k]


async def generate_grounded_answer(question: str, retrieved: list[dict]) -> str:
    if not retrieved:
        return (
            "No indexed documents were found in this workspace yet. "
            "Upload a PDF, Markdown, or TXT file to enable citation-grounded answers."
        )

    context_block = "\n\n".join(
        f"[Source {i + 1}: {r['filename']} #chunk-{r['chunk_index']}]\n{r['content']}"
        for i, r in enumerate(retrieved)
    )

    if settings.LLM_PROVIDER == "openai" and settings.OPENAI_API_KEY:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.OPENAI_API_KEY}"},
                json={
                    "model": "gpt-4o-mini",
                    "messages": [
                        {
                            "role": "system",
                            "content": "Answer concisely using ONLY the provided sources. Cite sources as [Source N].",
                        },
                        {
                            "role": "user",
                            "content": f"Context:\n{context_block}\n\nQuestion: {question}",
                        },
                    ],
                    "temperature": 0.2,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]

    # Deterministic Demo Mode (works 100% offline for local and live demos)
    top = retrieved[0]
    bullet_points = "\n".join(
        f"- **[{r['filename']} · Chunk {r['chunk_index']}]** (relevance `{r['score']:.2f}`): {r['excerpt']}"
        for r in retrieved[:3]
    )
    return (
        f"Based on your workspace knowledge base, the strongest match comes from **{top['filename']}**:\n\n"
        f"{bullet_points}\n\n"
        f"_Generated via NexusFlow Hybrid RAG Engine (`LLM_PROVIDER=demo`). "
        f"Add an OpenAI or Gemini API key in `.env` for generative synthesis._"
    )
