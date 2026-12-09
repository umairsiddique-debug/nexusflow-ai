import pytest
from httpx import ASGITransport, AsyncClient
from app.core.database import init_db
from app.main import app


@pytest.mark.asyncio
async def test_full_rag_lifecycle():
    await init_db()
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        # 1. Register user
        reg = await client.post(
            "/api/v1/auth/register",
            json={"email": "founder@nexusflow.ai", "full_name": "Alex Rivera", "password": "strongpassword123"},
        )
        assert reg.status_code in (201, 409)

        if reg.status_code == 201:
            token = reg.json()["access_token"]
        else:
            login = await client.post(
                "/api/v1/auth/login",
                json={"email": "founder@nexusflow.ai", "password": "strongpassword123"},
            )
            assert login.status_code == 200
            token = login.json()["access_token"]

        headers = {"Authorization": f"Bearer {token}"}

        # 2. Fetch auto-provisioned workspace
        ws_resp = await client.get("/api/v1/workspaces", headers=headers)
        assert ws_resp.status_code == 200
        workspace_id = ws_resp.json()[0]["id"]

        # 3. Upload a sample knowledge document
        sample_doc = b"NexusFlow AI uses hybrid semantic and keyword retrieval with PostgreSQL pgvector and FastAPI."
        up = await client.post(
            f"/api/v1/workspaces/{workspace_id}/documents/upload",
            headers=headers,
            files={"file": ("architecture.txt", sample_doc, "text/plain")},
        )
        assert up.status_code == 201
        assert up.json()["chunk_count"] >= 1

        # 4. Ask a RAG question
        chat = await client.post(
            f"/api/v1/workspaces/{workspace_id}/chat",
            headers=headers,
            json={"question": "How does NexusFlow retrieve documents?"},
        )
        assert chat.status_code == 200
        body = chat.json()
        assert len(body["citations"]) >= 1
        assert "architecture.txt" in body["answer"]

        # 5. Check analytics
        stats = await client.get(f"/api/v1/workspaces/{workspace_id}/analytics", headers=headers)
        assert stats.status_code == 200
        assert stats.json()["total_queries"] >= 1
