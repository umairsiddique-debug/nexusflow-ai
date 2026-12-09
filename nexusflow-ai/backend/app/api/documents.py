from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.deps import get_current_user, require_workspace_member
from app.core.database import get_db
from app.models.schemas_db import Document, DocumentChunk, User, WorkspaceMember
from app.schemas.dto import DocumentOut
from app.services.rag_engine import chunk_text, compute_embedding, extract_text_from_bytes

router = APIRouter(prefix="/workspaces/{workspace_id}/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = (".pdf", ".txt", ".md", ".csv")


@router.get("", response_model=list[DocumentOut])
async def list_documents(
    workspace_id: int,
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(Document.workspace_id == workspace_id).order_by(Document.created_at.desc())
    )
    return list(result.scalars().all())


@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    workspace_id: int,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    filename = file.filename or "untitled.txt"
    if not filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}",
        )

    raw_bytes = await file.read()
    try:
        text = extract_text_from_bytes(filename, raw_bytes)
    except Exception as exc:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Could not read this document") from exc
    if not text:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Could not extract readable text")

    chunks = chunk_text(text)
    doc = Document(
        workspace_id=workspace_id,
        uploaded_by=user.id,
        filename=filename,
        content_type=file.content_type or "text/plain",
        char_count=len(text),
        chunk_count=len(chunks),
        status="indexed",
    )
    db.add(doc)
    await db.flush()

    for idx, content in enumerate(chunks):
        db.add(
            DocumentChunk(
                document_id=doc.id,
                workspace_id=workspace_id,
                chunk_index=idx,
                content=content,
                embedding=compute_embedding(content),
            )
        )

    try:
        await db.commit()
        await db.refresh(doc)
    except Exception:
        await db.rollback()
        raise
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    workspace_id: int,
    document_id: int,
    _: WorkspaceMember = Depends(require_workspace_member),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Document).where(Document.id == document_id, Document.workspace_id == workspace_id)
    )
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    await db.delete(doc)
    await db.commit()
