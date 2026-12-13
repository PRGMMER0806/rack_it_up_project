"""Free-APIs-only LLM Provider Adapter.

Supports:
1. Google Gemini API (free tier via GEMINI_API_KEY)
2. Groq API (free tier via GROQ_API_KEY)
3. OpenRouter API (:free models via OPENROUTER_API_KEY)
4. Pollinations Text API (zero-key free public endpoint)
Falls back cleanly to None if external APIs are unavailable/throttled so the
agent's deterministic fallback keeps the app 100% functional.
"""

import asyncio
import json
import logging
import os
import re
import time
from typing import Any, Dict, List, Optional, Tuple

import httpx

logger = logging.getLogger("personalization.llm")


def _extract_json_block(raw: str) -> Optional[Dict[str, Any]]:
    """Strip markdown code fences and parse JSON cleanly."""
    if not raw:
        return None
    text = raw.strip()
    for candidate in (text,):
        try:
            parsed = json.loads(candidate, strict=False)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", text, re.DOTALL)
    if fence_match:
        try:
            parsed = json.loads(fence_match.group(1), strict=False)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError:
            pass

    brace_start = text.find("{")
    brace_end = text.rfind("}")
    if brace_start != -1 and brace_end > brace_start:
        try:
            parsed = json.loads(text[brace_start : brace_end + 1], strict=False)
            if isinstance(parsed, dict):
                return parsed
        except json.JSONDecodeError as exc:
            logger.warning("Failed to parse JSON block (%d chars): %s", len(text), exc)
    return None


class FreeLLMProvider:
    """Routes LLM calls exclusively through free/free-tier APIs."""

    def __init__(self) -> None:
        self.gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
        self.gemini_model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip()
        self.groq_key = os.getenv("GROQ_API_KEY", "").strip()
        self.groq_model = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile").strip()
        self.openrouter_key = os.getenv("OPENROUTER_API_KEY", "").strip()
        self.openrouter_model = os.getenv(
            "OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free"
        ).strip()
        self.enable_pollinations = (
            os.getenv("ENABLE_POLLINATIONS_LLM", "true").lower() == "true"
        )
        self._pollinations_cooldown_until: float = 0.0

    def active_provider_label(self) -> str:
        if self.gemini_key:
            return f"Google Gemini Free ({self.gemini_model})"
        if self.groq_key:
            return f"Groq Free ({self.groq_model})"
        if self.openrouter_key:
            return f"OpenRouter Free ({self.openrouter_model})"
        if self.enable_pollinations:
            return "Pollinations Free Public API (+ Local Fallback)"
        return "Built-in Local Agent Engine"

    async def generate_json(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7,
        timeout: float = 18.0,
    ) -> Tuple[Optional[Dict[str, Any]], str]:
        """Attempt free API providers in priority order and return (json_dict, provider_used)."""

        if self.gemini_key:
            data = await self._call_gemini(
                system_prompt, messages, temperature=temperature, timeout=timeout, json_mode=True
            )
            parsed = _extract_json_block(data or "")
            if parsed is not None:
                return parsed, f"Gemini Free ({self.gemini_model})"

        if self.groq_key:
            data = await self._call_openai_compat(
                url="https://api.groq.com/openai/v1/chat/completions",
                api_key=self.groq_key,
                model=self.groq_model,
                system_prompt=system_prompt,
                messages=messages,
                temperature=temperature,
                timeout=timeout,
                json_mode=True,
            )
            parsed = _extract_json_block(data or "")
            if parsed is not None:
                return parsed, f"Groq Free ({self.groq_model})"

        if self.openrouter_key:
            data = await self._call_openai_compat(
                url="https://openrouter.ai/api/v1/chat/completions",
                api_key=self.openrouter_key,
                model=self.openrouter_model,
                system_prompt=system_prompt,
                messages=messages,
                temperature=temperature,
                timeout=timeout,
                json_mode=False,
            )
            parsed = _extract_json_block(data or "")
            if parsed is not None:
                return parsed, f"OpenRouter Free ({self.openrouter_model})"

        if self.enable_pollinations and time.time() >= self._pollinations_cooldown_until:
            data = await self._call_pollinations(
                system_prompt, messages, timeout=min(timeout, 10.0), json_mode=True
            )
            parsed = _extract_json_block(data or "")
            if parsed is not None:
                return parsed, "Pollinations Free AI"

        return None, "Built-in Local Agent Engine"

    async def _call_gemini(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float,
        timeout: float,
        json_mode: bool,
    ) -> Optional[str]:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.gemini_model}:generateContent?key={self.gemini_key}"
        )
        contents = []
        for m in messages:
            role = "model" if m["role"] == "assistant" else "user"
            contents.append({"role": role, "parts": [{"text": m["content"]}]})

        payload: Dict[str, Any] = {
            "systemInstruction": {"parts": [{"text": system_prompt}]},
            "contents": contents,
            "generationConfig": {"temperature": temperature},
        }
        if json_mode:
            payload["generationConfig"]["responseMimeType"] = "application/json"

        for attempt in range(2):
            try:
                async with httpx.AsyncClient(timeout=timeout) as client:
                    resp = await client.post(url, json=payload)
                    if resp.status_code == 503 and attempt == 0:
                        await asyncio.sleep(0.8)
                        continue
                    resp.raise_for_status()
                    body = resp.json()
                    return body["candidates"][0]["content"]["parts"][0]["text"]
            except Exception as exc:
                logger.warning("Gemini free API call failed (attempt %d): %s", attempt + 1, exc)
                if attempt == 0:
                    await asyncio.sleep(0.6)
        return None

    async def _call_openai_compat(
        self,
        url: str,
        api_key: str,
        model: str,
        system_prompt: str,
        messages: List[Dict[str, str]],
        temperature: float,
        timeout: float,
        json_mode: bool,
    ) -> Optional[str]:
        headers = {
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        }
        payload: Dict[str, Any] = {
            "model": model,
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "temperature": temperature,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(url, headers=headers, json=payload)
                resp.raise_for_status()
                body = resp.json()
                return body["choices"][0]["message"]["content"]
        except Exception as exc:
            logger.warning("OpenAI-compatible free API (%s) failed: %s", url, exc)
            return None

    async def _call_pollinations(
        self,
        system_prompt: str,
        messages: List[Dict[str, str]],
        timeout: float,
        json_mode: bool,
    ) -> Optional[str]:
        payload: Dict[str, Any] = {
            "messages": [{"role": "system", "content": system_prompt}, *messages],
            "model": "openai",
            "jsonMode": json_mode,
        }
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post("https://text.pollinations.ai/", json=payload)
                resp.raise_for_status()
                return resp.text
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code in (402, 429):
                self._pollinations_cooldown_until = time.time() + 120.0
            logger.warning("Pollinations free text API failed: %s", exc)
            return None
        except Exception as exc:
            logger.warning("Pollinations free text API failed: %s", exc)
            return None
