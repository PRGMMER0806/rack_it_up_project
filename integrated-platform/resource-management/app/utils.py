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
    """Format an exception reliably while redacting any API key query parameters."""
    msg = _SECRET_PARAM_RE.sub(r"\1[REDACTED]", str(exc).strip())
    name = type(exc).__name__
    return f"{name}: {msg}" if msg else name
