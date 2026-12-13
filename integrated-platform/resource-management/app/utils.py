"""Shared small utilities for configuration checks and exception formatting."""


import re

_SECRET_PARAM_RE = re.compile(r"([?&](?:api_)?key=)[^&\s'\"]+", re.IGNORECASE)


def is_key_configured(value: str) -> bool:
    """Return True if an API key is non-empty and not an example placeholder."""
    cleaned = value.strip()
    if not cleaned:
        return False
    lowered = cleaned.lower()
    if lowered.startswith("your_") or lowered.endswith("_here"):
        return False
    return True


def parse_api_keys(*raw_values: str | list[str]) -> list[str]:
    """Parse one or more key strings/lists into a deduplicated ordered key list."""
    keys: list[str] = []
    seen: set[str] = set()
    for raw in raw_values:
        parts = raw if isinstance(raw, list) else str(raw).split(",")
        for part in parts:
            cleaned = part.strip()
            if is_key_configured(cleaned) and cleaned not in seen:
                seen.add(cleaned)
                keys.append(cleaned)
    return keys


def format_exception(exc: Exception) -> str:
    """Format provider errors without leaking API keys; include safe HTTP reason details."""
    msg = _SECRET_PARAM_RE.sub(r"\1[REDACTED]", str(exc).strip())
    response = getattr(exc, "response", None)
    if response is not None:
        try:
            payload = response.json()
        except Exception:  # noqa: BLE001
            payload = None
        api_error = payload.get("error") if isinstance(payload, dict) else None
        if isinstance(api_error, dict):
            reasons = [
                str(item.get("reason"))
                for item in api_error.get("errors", [])
                if isinstance(item, dict) and item.get("reason")
            ]
            detail = str(api_error.get("message") or "").strip()
            safe_parts = list(dict.fromkeys([*reasons, detail]))
            if safe_parts:
                status = getattr(response, "status_code", "HTTP error")
                msg = f"HTTP {status}: {' — '.join(safe_parts)}"
    name = type(exc).__name__
    return f"{name}: {msg[:500]}" if msg else name
