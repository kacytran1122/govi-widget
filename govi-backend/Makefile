.PHONY: install dev db migrate revision test lint fmt

install:      ## Tạo venv + cài deps (kèm dev)
	python -m venv .venv && . .venv/bin/activate && pip install -e ".[dev]"

db:           ## Bật Postgres bằng Docker
	docker compose up -d db

dev:          ## Chạy API reload (cần .env + DB)
	uvicorn app.main:app --reload

migrate:      ## Áp mọi migration lên DB
	alembic upgrade head

revision:     ## Sinh migration mới từ thay đổi model:  make revision m="add table"
	alembic revision --autogenerate -m "$(m)"

test:         ## Chạy test
	pytest -q

lint:         ## Soát code
	ruff check .

fmt:          ## Format
	ruff format .
