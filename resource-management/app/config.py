"""Application configuration loaded from environment variables / .env."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.utils import parse_api_keys


class Settings(BaseSettings):
    """Runtime settings and API key pools for the curation agent."""

    gemini_api_key: str = ""
    youtube_api_key: str = ""
    tavily_api_key: str = ""
    gemini_api_keys: str = ""
    youtube_api_keys: str = ""
    tavily_api_keys: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    gemini_fallback_model: str = ""
    gemini_max_concurrency: int = 2
    gemini_judge_batch_size: int = 18
    gemini_max_retries: int = 3
    max_items_per_category: int = 8
    min_relevance_score: float = 0.65
    request_timeout_seconds: float = 25.0
    cache_file: str = ".cache/recent_topics.json"
    cache_max_entries: int = 3

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    def gemini_keys(self) -> list[str]:
        """Ordered Gemini API keys for failover-first rotation."""
        return parse_api_keys(self.gemini_api_key, self.gemini_api_keys)

    def youtube_keys(self) -> list[str]:
        """Ordered YouTube Data API v3 keys for failover-first rotation."""
        return parse_api_keys(self.youtube_api_key, self.youtube_api_keys)

    def tavily_keys(self) -> list[str]:
        """Ordered Tavily API keys for failover-first rotation."""
        return parse_api_keys(self.tavily_api_key, self.tavily_api_keys)

    def key_counts(self) -> dict[str, int]:
        """Return number of valid configured keys per provider without exposing secrets."""
        return {
            "GEMINI_API_KEY": len(self.gemini_keys()),
            "YOUTUBE_API_KEY": len(self.youtube_keys()),
            "TAVILY_API_KEY": len(self.tavily_keys()),
        }

    def missing_keys(self) -> list[str]:
        """Return names of required providers that have zero valid keys configured."""
        return [name for name, count in self.key_counts().items() if count == 0]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance."""
    return Settings()
