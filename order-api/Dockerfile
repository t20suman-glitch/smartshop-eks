FROM python:3.12-slim AS builder

WORKDIR /build

RUN python -m venv /opt/venv

ENV PATH="/opt/venv/bin:$PATH"

COPY order-api/requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt


FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /app

RUN groupadd --system appgroup && \
    useradd --system --gid appgroup --create-home appuser

COPY --from=builder /opt/venv /opt/venv

COPY --chown=appuser:appgroup common/ ./common/

COPY --chown=appuser:appgroup order-api/main.py ./main.py
COPY --chown=appuser:appgroup order-api/database.py ./database.py
COPY --chown=appuser:appgroup order-api/auth.py ./auth.py
COPY --chown=appuser:appgroup order-api/models.py ./models.py

EXPOSE 3003

USER appuser

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "3003"]
