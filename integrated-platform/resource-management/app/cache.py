"""Persistent LRU cache storing the most recent curated topic JSON responses."""

from __future__ import annotations

import asyncio
import json
from collections import OrderedDict
from pathlib import Path

from app.schemas import CurateResponse


def normalize_topic_key(topic: str) -> str:
    """Normalize a topic string for case- and whitespace-insensitive cache lookups."""
    return " ".join(topic.lower().split())


class TopicCache:
    """Thread/async-safe persistent LRU cache bounded to max_entries (default 3)."""

    def __init__(
        self,
        cache_file: str | Path = ".cache/recent_topics.json",
        max_entries: int = 3,
    ) -> None:
        self.cache_file = Path(cache_file)
        self.max_entries = max(1, max_entries)
        self._entries: OrderedDict[str, CurateResponse] = OrderedDict()
        self._lock = asyncio.Lock()
        self._load_from_disk()

    def _load_from_disk(self) -> None:
        if not self.cache_file.exists():
            return
        try:
            raw = json.loads(self.cache_file.read_text(encoding="utf-8"))
            items = raw.get("entries", []) if isinstance(raw, dict) else []
            for item in items[-self.max_entries :]:
                resp = CurateResponse.model_validate(item)
                key = normalize_topic_key(resp.topic)
                if key:
                    self._entries[key] = resp
        except Exception:  # noqa: BLE001
            # Start cleanly if cache file is unreadable or corrupt.
            self._entries.clear()

    def _save_to_disk(self) -> None:
        self.cache_file.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "entries": [
                resp.model_dump(mode="json") for resp in self._entries.values()
            ]
        }
        tmp_path = self.cache_file.with_suffix(".tmp")
        tmp_path.write_text(
            json.dumps(payload, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        tmp_path.replace(self.cache_file)

    async def get(self, topic: str) -> CurateResponse | None:
        """Return cached CurateResponse for topic (updating LRU recency) or None."""
        key = normalize_topic_key(topic)
        if not key:
            return None
        async with self._lock:
            cached = self._entries.get(key)
            if cached is None:
                return None
            self._entries.move_to_end(key, last=True)
            self._save_to_disk()
            return cached.model_copy(update={"from_cache": True})

    async def put(self, response: CurateResponse) -> None:
        """Store a successful CurateResponse, evicting the oldest entry past max_entries."""
        if response.total_items <= 0:
            return
        key = normalize_topic_key(response.topic)
        if not key:
            return
        async with self._lock:
            clean = response.model_copy(update={"from_cache": False})
            self._entries[key] = clean
            self._entries.move_to_end(key, last=True)
            while len(self._entries) > self.max_entries:
                self._entries.popitem(last=False)
            self._save_to_disk()

    def recent_topics(self) -> list[str]:
        """Return cached topic display names ordered most-recent-first."""
        return [resp.topic for resp in reversed(list(self._entries.values()))]
