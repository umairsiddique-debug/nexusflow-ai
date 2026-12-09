# NexusFlow AI — Multi-Tenant RAG Knowledge & Document Intelligence SaaS

![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat&logo=fastapi)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat&logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791?style=flat&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat&logo=docker)

**NexusFlow AI** is a production-grade, multi-tenant full-stack SaaS platform that transforms internal company documents (PDF, Markdown, TXT) into a citation-grounded AI knowledge workspace with hybrid retrieval (keyword + vector similarity), real-time streaming chat (SSE), role-based access control (RBAC), and usage analytics.

---

## Architecture

```mermaid
graph LR
    Client[React + TypeScript + Tailwind] -->|REST & SSE Streaming| API[FastAPI Async Backend]
    API -->|SQLAlchemy 2.0 Async| DB[(PostgreSQL + pgvector)]
    API -->|Rate Limit & Cache| Redis[(Redis 7)]
    API -->|Hybrid RAG Engine| LLM[OpenAI / Gemini / Demo Mode]
```

## Key Features
- **Multi-Tenant Workspaces & RBAC:** Isolated workspaces with `owner`, `admin`, and `member` roles.
- **JWT Auth Security:** Password hashing (`bcrypt`), short-lived access tokens, and refresh token flow.
- **Document Ingestion Pipeline:** Upload `.pdf`, `.md`, or `.txt` files -> automatic text extraction, overlapping chunking, and dense/sparse indexing.
- **Hybrid RAG Engine with Citations:** Combines semantic cosine similarity with BM25-style keyword scoring and returns verifiable chunk citations.
- **Real-Time Streaming Chat (SSE):** Token-by-token streaming responses with conversation persistence.
- **Analytics Dashboard:** Tracks total queries, latency, documents indexed, active chunks, and daily query volume.
- **Zero-Config Demo Mode:** Runs out of the box without requiring paid API keys (`LLM_PROVIDER=demo`), and supports drop-in OpenAI/Gemini keys.

---

## Quick Start (Docker — Recommended)

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend App:** http://localhost:3000
- **Backend Swagger Docs:** http://localhost:8000/docs

## Local Development (Without Docker)

### 1. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=sqlite+aiosqlite:///./nexusflow.db uvicorn app.main:app --reload
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

## Running Tests
```bash
cd backend
DATABASE_URL=sqlite+aiosqlite:///./test.db pytest -v
```
