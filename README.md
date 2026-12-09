# NexusFlow AI — Multi-Tenant RAG Knowledge & Document Intelligence SaaS

![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat&logo=fastapi)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-3178C6?style=flat&logo=typescript)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791?style=flat&logo=postgresql)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat&logo=docker)

**NexusFlow AI** is a multi-tenant full-stack SaaS platform that turns internal company documents (PDF, Markdown, TXT) into a citation-grounded AI knowledge workspace. It combines hybrid retrieval (keyword + vector similarity), real-time streaming chat (SSE), role-based access control (RBAC) and usage analytics.

---

## Table of Contents

- [Architecture](#architecture)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start (Docker)](#quick-start-docker--recommended)
- [Local Development (Without Docker)](#local-development-without-docker)
  - [Windows](#windows-command-prompt)
  - [macOS / Linux](#macos--linux)
- [Configuration](#configuration)
- [Using the App](#using-the-app)
- [Running Tests](#running-tests)
- [Troubleshooting](#troubleshooting)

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

- **Multi-Tenant Workspaces & RBAC:** Isolated workspaces with `owner`, `admin` and `member` roles.
- **JWT Auth Security:** Password hashing (`bcrypt`), short-lived access tokens and a refresh token flow.
- **Document Ingestion Pipeline:** Upload `.pdf`, `.md` or `.txt` files for automatic text extraction, overlapping chunking and dense/sparse indexing.
- **Hybrid RAG Engine with Citations:** Combines semantic cosine similarity with BM25-style keyword scoring and returns verifiable chunk citations.
- **Real-Time Streaming Chat (SSE):** Token-by-token streaming responses with conversation persistence.
- **Analytics Dashboard:** Tracks total queries, latency, documents indexed, active chunks and daily query volume.
- **Zero-Config Demo Mode:** Runs without paid API keys (`LLM_PROVIDER=demo`) and supports drop-in OpenAI or Gemini keys.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS |
| Backend | FastAPI, SQLAlchemy 2.0 (async), Pydantic |
| Database | PostgreSQL 16 + pgvector (SQLite for quick local runs) |
| Cache / Rate limiting | Redis 7 |
| Auth | JWT, bcrypt |
| DevOps | Docker Compose, GitHub Actions CI |

## Project Structure

```
nexusflow-ai/
├── backend/
│   ├── app/
│   │   ├── api/          # Routers: auth, workspaces, documents, chat, analytics
│   │   ├── core/         # Config, database, security
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   ├── services/     # Business logic (ingestion, retrieval, LLM)
│   │   └── main.py       # FastAPI entry point
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── lib/
│   │   ├── store/
│   │   └── types/
│   ├── Dockerfile
│   └── package.json
├── .github/workflows/ci.yml
├── docker-compose.yml
├── Makefile
└── .env.example
```

---

## Quick Start (Docker — Recommended)

**Requirements:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (running).

```bash
cp .env.example .env
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend app | http://localhost:5173 |
| Backend Swagger docs | http://localhost:8000/docs |

> **Windows (cmd):** use `copy .env.example .env` instead of `cp`.

---

## Local Development (Without Docker)

**Requirements**

- **Python 3.12** (recommended). Python 3.13 can fail to install `asyncpg` on Windows because no prebuilt package is available.
- **Node.js 18+** (LTS recommended)

You need **two terminal windows**: one for the backend and one for the frontend. Keep both open while you use the app.

### Windows (Command Prompt)

**Backend**

```bat
cd backend
py -3.12 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set DATABASE_URL=sqlite+aiosqlite:///./nexusflow.db
uvicorn app.main:app --reload
```

**Frontend** (second window)

```bat
cd frontend
npm install
echo VITE_API_URL=http://localhost:8000/api/v1> .env
npm run dev
```

### macOS / Linux

**Backend**

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=sqlite+aiosqlite:///./nexusflow.db uvicorn app.main:app --reload
```

**Frontend** (second terminal)

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000/api/v1" > .env
npm run dev
```

### Local URLs

| Service | URL |
|---|---|
| Frontend (Vite dev server) | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger docs | http://localhost:8000/docs |

> **Note:** Always start the backend with `uvicorn` from inside the `backend` folder. Running `main.py` directly will not work.

---

## Configuration

Copy `.env.example` to `.env` and adjust the values. Common settings:

| Variable | Purpose |
|---|---|
| `LLM_PROVIDER` | `demo` (no API key needed), `openai` or `gemini` |
| `DATABASE_URL` | Database connection string (PostgreSQL in Docker, SQLite for local runs) |
| `REDIS_URL` | Redis connection string |
| `VITE_API_URL` | API base URL used by the frontend (`http://localhost:8000/api/v1`) |

See `.env.example` for the full list, including the JWT secret and any OpenAI / Gemini API keys. Never commit your real `.env` file.

---

## Using the App

1. Open the frontend and **create an account**. This creates your first workspace.
2. **Upload documents** (`.pdf`, `.md` or `.txt`). PDFs must contain selectable text, because scanned images cannot be read.
3. **Ask questions** in the chat. Answers stream in and include citations to the source chunks.
4. Open the **analytics** page to see query counts, latency and indexed documents.

In demo mode (`LLM_PROVIDER=demo`) answers are simulated. Add an OpenAI or Gemini key for real model responses.

---

## Running Tests

```bash
cd backend
DATABASE_URL=sqlite+aiosqlite:///./test.db pytest -v
```

On Windows (cmd):

```bat
cd backend
set DATABASE_URL=sqlite+aiosqlite:///./test.db
pytest -v
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `No module named 'fastapi'` | The virtual environment is not active. Run `.venv\Scripts\activate` (Windows) or `source .venv/bin/activate` and reinstall with `pip install -r requirements.txt`. |
| `No module named 'app'` | Run `uvicorn` from inside the `backend` folder. |
| `email-validator is not installed` | Run `pip install email-validator` and make sure it is listed in `requirements.txt`. |
| `Failed building wheel for asyncpg` (Windows) | Use Python 3.12 instead of 3.13. |
| `npm` is not recognized | Install Node.js LTS from https://nodejs.org, then open a new terminal. |
| `ERR_CONNECTION_REFUSED` in the browser | The server window was closed. Start the backend and/or frontend again. |
| Docker ports already in use | Stop anything using ports 3000, 8000, 5432 or 6379. |

---

## License

Add a license here (for example MIT) before sharing the project publicly.
