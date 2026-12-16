# The app as one image: the built frontend, served by the API.

FROM node:24-slim AS frontend
WORKDIR /src
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
RUN npm ci --workspace frontend
COPY frontend frontend
RUN npm run build

FROM ghcr.io/astral-sh/uv:python3.13-bookworm-slim
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PATH="/app/.venv/bin:$PATH" \
    HF_HOME=/cache/huggingface
COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev
COPY alembic.ini ./
COPY alembic alembic
COPY app app
COPY --from=frontend /src/frontend/dist frontend/dist

# The speech-to-text model is downloaded on first use into /cache, a volume, so it is kept.
RUN useradd --create-home birthdays && mkdir -p /cache && chown birthdays /cache
USER birthdays

EXPOSE 8010
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8010/api/health')"
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8010"]
