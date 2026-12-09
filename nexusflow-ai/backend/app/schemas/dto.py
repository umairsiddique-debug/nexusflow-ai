from datetime import datetime
from pydantic import BaseModel, EmailStr, Field


class UserRegister(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    created_at: datetime

    model_config = {"from_attributes": True}


class WorkspaceCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)


class WorkspaceOut(BaseModel):
    id: int
    name: str
    slug: str
    role: str = "owner"
    created_at: datetime


class DocumentOut(BaseModel):
    id: int
    filename: str
    content_type: str
    char_count: int
    chunk_count: int
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class Citation(BaseModel):
    document_id: int
    filename: str
    chunk_index: int
    score: float
    excerpt: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    top_k: int = Field(default=4, ge=1, le=10)


class ChatResponse(BaseModel):
    id: int
    question: str
    answer: str
    citations: list[Citation]
    latency_ms: float
    created_at: datetime


class DailyMetric(BaseModel):
    date: str
    queries: int
    avg_latency_ms: float


class AnalyticsOverview(BaseModel):
    total_documents: int
    total_chunks: int
    total_queries: int
    avg_latency_ms: float
    daily_series: list[DailyMetric]
