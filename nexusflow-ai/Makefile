.PHONY: up down build test-backend lint-frontend

up:
	docker compose up --build

down:
	docker compose down -v

test-backend:
	cd backend && pytest -v

dev-backend:
	cd backend && DATABASE_URL=sqlite+aiosqlite:///./nexusflow.db uvicorn app.main:app --reload --port 8000

dev-frontend:
	cd frontend && npm install && npm run dev
