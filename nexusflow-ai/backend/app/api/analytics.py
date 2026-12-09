from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import require_workspace_member
from app.core.database import get_db
from app.models.schemas_db import ChatLog, Document, DocumentChunk, WorkspaceMember
from app.schemas.dto import AnalyticsOverview, DailyMetric

router = APIRouter(prefix="/workspaces/{workspace_id}/analytics", tags=["Analytics"])


@router.get("", response_model=AnalyticsOverview)
async def get_analytics(
    workspace_id: int,
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    doc_count = (
        await db.execute(select(func.count(Document.id)).where(Document.workspace_id == workspace_id))
    ).scalar_one()
    chunk_count = (
        await db.execute(select(func.count(DocumentChunk.id)).where(DocumentChunk.workspace_id == workspace_id))
    ).scalar_one()

    logs = list(
        (
            await db.execute(
                select(ChatLog).where(ChatLog.workspace_id == workspace_id).order_by(ChatLog.created_at.asc())
            )
        )
        .scalars()
        .all()
    )

    total_queries = len(logs)
    avg_latency = round(sum(l.latency_ms for l in logs) / total_queries, 2) if total_queries else 0.0

    buckets: dict[str, list[float]] = defaultdict(list)
    for l in logs:
        day = l.created_at.strftime("%Y-%m-%d")
        buckets[day].append(l.latency_ms)

    daily_series = [
        DailyMetric(date=day, queries=len(latencies), avg_latency_ms=round(sum(latencies) / len(latencies), 2))
        for day, latencies in sorted(buckets.items())
    ]

    return AnalyticsOverview(
        total_documents=doc_count,
        total_chunks=chunk_count,
        total_queries=total_queries,
        avg_latency_ms=avg_latency,
        daily_series=daily_series,
    )
