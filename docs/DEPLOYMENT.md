# KRISHIOS Deployment & Operations Guide

## 1. Local Full-Stack Stack (Docker + PostGIS + Alembic)

1. Copy `.env.example` to `.env` and set a strong `JWT_SECRET` (at least 32 characters).
2. Boot PostgreSQL/PostGIS, FastAPI backend (`alembic upgrade head` runs automatically via `backend/entrypoint.sh`), and Next.js frontend:
   ```powershell
   docker compose up --build
   ```
3. Verify services:
   - Backend health + DB probe: `http://localhost:8000/health` (`{"status":"ok","db":"ok",...}`)
   - OpenAPI docs: `http://localhost:8000/docs`
   - Frontend: `http://localhost:3000`

## 2. Cloud Staging Blueprint (`render.yaml` / Vercel + Managed Postgres)

- **Backend (Render / Railway / Cloud Run)**:
  - Build from `./backend/Dockerfile` (`alembic upgrade head` runs before `uvicorn`).
  - Set `ENVIRONMENT=production`, `RUN_CREATE_ALL_ON_STARTUP=false`, a random `JWT_SECRET`, and explicit `CORS_ORIGINS` (comma-separated frontend URLs). Note: startup rejects default development `JWT_SECRET` when `ENVIRONMENT=production`.
  - Health probe endpoint: `GET /health` (executes `SELECT 1` against Postgres).
- **Frontend (Vercel or Docker)**:
  - Root directory: `frontend`
  - Env var: `NEXT_PUBLIC_API_URL=https://<your-backend-domain>`
- **Optional External Adapters**:
  - `DATA_GOV_IN_API_KEY`: enables live Agmarknet APMC mandi rates in `market/adapter.py`.
  - `VISION_API_KEY` + `VISION_API_URL` (+ optional `VISION_MODEL`): enables external multimodal leaf screening in `disease/vision.py` (falls back automatically to deterministic pixel colorimetry if unset/unavailable).

## 3. Verification Suite

- Backend tests:
  ```powershell
  cd backend
  ..\.venv\Scripts\python.exe -m pytest -v
  ```
- Frontend build & mobile-first Playwright tests (`360px`, `768px`, `1280px`, `mr/hi/en`, offline queue):
  ```powershell
  cd frontend
  npm install
  npm run build
  npx playwright install chromium
  npm run test:e2e
  ```
