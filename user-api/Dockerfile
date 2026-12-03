
# Stage 1: Builder
FROM python:3.12-slim AS builder

WORKDIR /build

RUN python -m venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH"

COPY user-api/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt


# Stage 2: Runtime
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PATH="/opt/venv/bin:$PATH"
ENV PYTHONPATH="/app"

WORKDIR /app

# Non-root user
RUN groupadd --system appgroup && \
    useradd --system --gid appgroup --create-home appuser

# Python dependencies
COPY --from=builder /opt/venv /opt/venv

# Shared observability module
COPY --chown=appuser:appgroup common/ ./common/

# User API source
COPY --chown=appuser:appgroup user-api/ ./user-api/

WORKDIR /app/user-api

EXPOSE 3001

USER appuser

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3001"]

