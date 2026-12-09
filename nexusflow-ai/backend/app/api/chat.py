import asyncio
import json
import time
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, require_workspace_member
from app.core.database import get_db
from app.models.schemas_db import ChatLog, Document, DocumentChunk, User, WorkspaceMember
from app.schemas.dto import ChatRequest, ChatResponse, Citation
from app.services.rag_engine import generate_grounded_answer, hybrid_rank

router = APIRouter(prefix="/workspaces/{workspace_id}/chat", tags=["RAG Chat"])


async def _fetch_workspace_chunks(workspace_id: int, db: AsyncSession) -> list[tuple[DocumentChunk, str]]:
    stmt = (
        select(DocumentChunk, Document.filename)
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(DocumentChunk.workspace_id == workspace_id)
    )
    return list((await db.execute(stmt)).all())


@router.get("/history", response_model=list[ChatResponse])
async def chat_history(
    workspace_id: int,
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ChatLog).where(ChatLog.workspace_id == workspace_id).order_by(ChatLog.created_at.desc()).limit(30)
    )
    logs = list(result.scalars().all())
    return [
        ChatResponse(
            id=log.id,
            question=log.question,
            answer=log.answer,
            citations=[Citation(**c) for c in (log.citations or [])],
            latency_ms=log.latency_ms,
            created_at=log.created_at,
        )
        for log in reversed(logs)
    ]


@router.post("", response_model=ChatResponse)
async def ask_question(
    workspace_id: int,
    payload: ChatRequest,
    user: User = Depends(get_current_user),
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    t0 = time.perf_counter()
    chunks = await _fetch_workspace_chunks(workspace_id, db)
    ranked = hybrid_rank(payload.question, chunks, top_k=payload.top_k)
    answer = await generate_grounded_answer(payload.question, ranked)
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    citations_data = [
        {
            "document_id": r["document_id"],
            "filename": r["filename"],
            "chunk_index": r["chunk_index"],
            "score": r["score"],
            "excerpt": r["excerpt"],
        }
        for r in ranked
    ]

    log = ChatLog(
        workspace_id=workspace_id,
        user_id=user.id,
        question=payload.question,
        answer=answer,
        citations=citations_data,
        latency_ms=latency_ms,
    )
    db.add(log)
    await db.commit()
    await db.refresh(log)

    return ChatResponse(
        id=log.id,
        question=log.question,
        answer=log.answer,
        citations=[Citation(**c) for c in citations_data],
        latency_ms=latency_ms,
        created_at=log.created_at,
    )


@router.post("/stream")
async def ask_question_stream(
    workspace_id: int,
    payload: ChatRequest,
    user: User = Depends(get_current_user),
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    """Server-Sent Events (SSE) endpoint for real-time token streaming."""
    t0 = time.perf_counter()
    chunks = await _fetch_workspace_chunks(workspace_id, db)
    ranked = hybrid_rank(payload.question, chunks, top_k=payload.top_k)
    answer = await generate_grounded_answer(payload.question, ranked)
    latency_ms = round((time.perf_counter() - t0) * 1000, 2)

    citations_data = [
        {
            "document_id": r["document_id"],
            "filename": r["filename"],
            "chunk_index": r["chunk_index"],
            "score": r["score"],
            "excerpt": r["excerpt"],
        }
        for r in ranked
    ]

    log = ChatLog(
        workspace_id=workspace_id,
        user_id=user.id,
        question=payload.question,
        answer=answer,
        citations=citations_data,
        latency_ms=latency_ms,
    )
    db.add(log)
    await db.commit()

    async def event_generator():
        yield f"data: {json.dumps({'type': 'citations', 'citations': citations_data})}\n\n"
        words = answer.split(" ")
        for word in words:
            yield f"data: {json.dumps({'type': 'token', 'token': word + ' '})}\n\n"
            await asyncio.sleep(0.015)
        yield f"data: {json.dumps({'type': 'done', 'latency_ms': latency_ms})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
