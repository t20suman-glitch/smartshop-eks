
FROM python:3.12-slim AS builder

WORKDIR /build

RUN python -m venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH"

COPY product-api/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt


FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PATH="/opt/venv/bin:$PATH"
ENV PYTHONPATH="/app"

WORKDIR /app

RUN groupadd --system appgroup && \
    useradd --system --gid appgroup --create-home appuser

COPY --from=builder /opt/venv /opt/venv

COPY --chown=appuser:appgroup common/ ./common/
COPY --chown=appuser:appgroup product-api/ ./product-api/

WORKDIR /app/product-api

EXPOSE 3002

USER appuser

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3002"]

