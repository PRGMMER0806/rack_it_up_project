"""Companion in-app resource viewer for the Rack It Up curation agent.

Run from the repository root with:
    .venv\\Scripts\\python.exe -m uvicorn viewer:app --app-dir hack_project_2 --reload --port 8001

The viewer calls the existing agent service (default http://127.0.0.1:8000)
through same-origin proxy endpoints, so browser CORS configuration is not needed.
"""

from __future__ import annotations

import os
from pathlib import Path
import re
from urllib.parse import unquote

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, JSONResponse, Response


HERE = Path(__file__).resolve().parent
INDEX_FILE = HERE / "index.html"
AGENT_API_URL = os.getenv("RACK_IT_UP_AGENT_URL", "http://127.0.0.1:8000").rstrip("/")
UPSTREAM_TIMEOUT = httpx.Timeout(240.0, connect=10.0)
YOUTUBE_API_URL = "https://www.googleapis.com/youtube/v3/playlistItems"
YOUTUBE_KEY_NAMES = ("YOUTUBE_API_KEY", "YOUTUBE_API_KEYS")

app = FastAPI(
    title="Rack It Up — In-App Resource Viewer",
    description="A companion viewing interface for the existing learning curation agent.",
    version="0.1.0",
)


async def _proxy(path: str, method: str, body: bytes | None = None) -> Response:
    """Forward a small fixed set of requests to the local agent API."""
    try:
        async with httpx.AsyncClient(timeout=UPSTREAM_TIMEOUT) as client:
            upstream = await client.request(
                method,
                f"{AGENT_API_URL}{path}",
                content=body,
                headers={"content-type": "application/json"} if body is not None else None,
            )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Could not reach the agent API at {AGENT_API_URL}: {type(exc).__name__}",
        ) from exc

    content_type = upstream.headers.get("content-type", "application/json")
    return Response(
        content=upstream.content,
        status_code=upstream.status_code,
        headers={"content-type": content_type},
    )


@app.get("/", include_in_schema=False)
async def viewer_page() -> FileResponse:
    return FileResponse(INDEX_FILE)


@app.get("/api/health")
async def agent_health() -> Response:
    return await _proxy("/health", "GET")


@app.get("/api/recent")
async def recent_topics() -> Response:
    return await _proxy("/recent", "GET")


@app.post("/api/curate")
async def curate(request: Request) -> Response:
    raw_body = await request.body()
    try:
        import json

        payload = json.loads(raw_body)
        if not isinstance(payload, dict) or not isinstance(payload.get("topic"), str):
            raise ValueError("topic must be a string")
    except (ValueError, TypeError) as exc:
        raise HTTPException(status_code=422, detail="Send JSON with a topic string.") from exc
    return await _proxy("/curate", "POST", raw_body)


@app.get("/api/status")
async def viewer_status() -> JSONResponse:
    """Confirm the companion viewer is serving requests."""
    return JSONResponse({"status": "ok", "agent_api": AGENT_API_URL})


def _youtube_keys() -> list[str]:
    """Read YouTube keys on the server only; never return them to the browser."""
    values = {name: os.getenv(name, "") for name in YOUTUBE_KEY_NAMES}
    env_file = HERE.parent / ".env"
    if env_file.is_file():
        for line in env_file.read_text(encoding="utf-8-sig").splitlines():
            cleaned = line.strip()
            if not cleaned or cleaned.startswith("#") or "=" not in cleaned:
                continue
            name, value = cleaned.split("=", 1)
            if name.strip() in YOUTUBE_KEY_NAMES and not values[name.strip()]:
                values[name.strip()] = value.strip().strip('"').strip("'")

    keys: list[str] = []
    for name in YOUTUBE_KEY_NAMES:
        for candidate in values[name].split(","):
            key = candidate.strip()
            if key and not key.lower().startswith("your_") and not key.lower().endswith("_here") and key not in keys:
                keys.append(key)
    return keys


@app.get("/api/playlists/{playlist_id}")
async def playlist_videos(
    playlist_id: str,
    page_token: str | None = Query(default=None, max_length=500),
) -> dict:
    """Return one ordered page of playlist videos from YouTube's Data API."""
    if not re.fullmatch(r"[A-Za-z0-9_-]{6,100}", unquote(playlist_id)):
        raise HTTPException(status_code=422, detail="Invalid YouTube playlist ID.")
    keys = _youtube_keys()
    if not keys:
        raise HTTPException(status_code=503, detail="No YouTube API key is configured for playlist browsing.")

    params = {
        "part": "snippet,contentDetails",
        "playlistId": playlist_id,
        "maxResults": 50,
        "key": keys[0],
    }
    if page_token:
        params["pageToken"] = page_token

    response: httpx.Response | None = None
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(25.0, connect=10.0)) as client:
            for key in keys:
                params["key"] = key
                response = await client.get(YOUTUBE_API_URL, params=params)
                if response.status_code < 400:
                    break
                if response.status_code not in {400, 401, 403, 429}:
                    break
            if response is None:
                raise HTTPException(status_code=502, detail="YouTube playlist request failed.")
            if response.status_code >= 400:
                raise HTTPException(status_code=502, detail="YouTube could not return this playlist. Check its availability and API quota.")
    except httpx.HTTPError as exc:
        raise HTTPException(status_code=502, detail=f"YouTube playlist request failed: {type(exc).__name__}.") from exc

    data = response.json()
    videos = []
    for entry in data.get("items", []):
        snippet = entry.get("snippet") or {}
        video_id = (entry.get("contentDetails") or {}).get("videoId")
        if not video_id:
            video_id = (snippet.get("resourceId") or {}).get("videoId")
        if not video_id:
            continue
        thumbnails = snippet.get("thumbnails") or {}
        thumbnail = next(
            (thumbnails[k].get("url") for k in ("high", "medium", "default") if thumbnails.get(k, {}).get("url")),
            None,
        )
        videos.append({
            "position": int(snippet.get("position") or 0),
            "video_id": video_id,
            "title": snippet.get("title") or "Untitled video",
            "channel": snippet.get("videoOwnerChannelTitle") or snippet.get("channelTitle") or "",
            "thumbnail": thumbnail,
        })

    videos.sort(key=lambda video: video["position"])
    return {
        "playlist_id": playlist_id,
        "items": videos,
        "next_page_token": data.get("nextPageToken"),
        "total_results": (data.get("pageInfo") or {}).get("totalResults", len(videos)),
    }
