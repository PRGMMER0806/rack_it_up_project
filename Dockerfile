FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
COPY requirements.txt ./requirements.txt
RUN python -m pip install --upgrade pip && python -m pip install -r requirements.txt

COPY . .

EXPOSE 10000
CMD ["sh", "-c", "python -m uvicorn app.main:app --app-dir integrated-platform/resource-management --host 127.0.0.1 --port 8001 & exec python -m uvicorn backend.main:app --app-dir integrated-platform --host 0.0.0.0 --port ${PORT:-10000}"]
