"""FastAPI server for the Adaptive Edutainment OTT Platform (Personalization Engine Core)."""

import html
import logging
import os
import importlib.util
import sys
import uuid
from pathlib import Path
from typing import Dict

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse, HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
import httpx

from backend.agents.personalization_agent import PersonalizationAgent
from backend.models import (
    ActionFeedbackRequest,
    ActionFeedbackResponse,
    ChatTurnRequest,
    ChatTurnResponse,
    LearnerProfile,
    PersonalizeRequest,
    PersonalizeResponse,
    SessionStartRequest,
    SessionStartResponse,
    ThemeManifest,
)
from backend.services.llm_provider import FreeLLMProvider
from backend.services.media_provider import FreeMediaProvider
from backend.integration import build_learning_path, evaluate_and_track_activity

load_dotenv()

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
# HTTPX logs full request URLs at INFO, which can expose API keys passed as
# query parameters (for example, Google Generative Language requests).
for _http_logger in ("httpx", "httpcore"):
    logging.getLogger(_http_logger).setLevel(logging.WARNING)
logger = logging.getLogger("personalization.server")

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
GAME_DIR = BASE_DIR.parent / "gamification-prototype"

app = FastAPI(
    title="Vidya Vinodah — Adaptive Learning Platform",
    version="0.2.0",
)

llm_provider = FreeLLMProvider()
media_provider = FreeMediaProvider()
agent = PersonalizationAgent(llm=llm_provider, media=media_provider)

SESSIONS: Dict[str, Dict] = {}


@app.get("/api/health")
async def health() -> Dict:
    return {
        "status": "ok",
        "free_llm_provider": llm_provider.active_provider_label(),
        "active_sessions": len(SESSIONS),
    }


@app.post("/api/session/start", response_model=SessionStartResponse)
async def start_session(req: SessionStartRequest, request: Request) -> SessionStartResponse:
    session_id = str(uuid.uuid4())[:12]
    learner_id = request.headers.get("X-Learner-Id", "").strip() or f"learner_{uuid.uuid4().hex[:20]}"
    learner_id = "".join(ch if ch.isalnum() or ch in "_-" else "_" for ch in learner_id)[:64]
    if len(learner_id) < 8:
        learner_id = f"learner_{learner_id}"
    greeting = agent.opening_greeting(req.mode)
    profile = LearnerProfile()
    SESSIONS[session_id] = {
        "mode": req.mode,
        "history": [{"role": "assistant", "content": greeting}],
        "profile": profile,
        "theme": None,
        "catalog": None,
        "learner_id": learner_id,
        "learning_path": None,
    }
    logger.info("Started %s onboarding session=%s", req.mode, session_id)
    return SessionStartResponse(
        session_id=session_id,
        mode=req.mode,
        opening_message=greeting,
        profile=profile,
        ai_provider=llm_provider.active_provider_label(),
    )


@app.post("/api/session/chat", response_model=ChatTurnResponse)
async def chat_turn(req: ChatTurnRequest) -> ChatTurnResponse:
    sess = SESSIONS.get(req.session_id)
    if not sess:
        raise HTTPException(status_code=404, detail="Session not found")

    user_text = req.message.strip()
    if not user_text:
        raise HTTPException(status_code=400, detail="Empty message")

    reply, updated_profile, conv_ready, complete, provider_used = await agent.process_chat_turn(
        history=sess["history"],
        current_profile=sess["profile"],
        user_message=user_text,
    )

    sess["history"].append({"role": "user", "content": user_text})
    sess["history"].append({"role": "assistant", "content": reply})
    sess["profile"] = updated_profile

    return ChatTurnResponse(
        session_id=req.session_id,
        reply=reply,
        profile=updated_profile,
        convergence_ready=conv_ready,
        elicitation_complete=complete,
        ai_provider=provider_used,
    )


@app.post("/api/session/personalize", response_model=PersonalizeResponse)
async def personalize_ui(req: PersonalizeRequest) -> PersonalizeResponse:
    session_id = req.session_id or str(uuid.uuid4())[:12]
    sess = SESSIONS.get(session_id)

    if req.profile_override is not None:
        profile = req.profile_override
    elif sess:
        profile = sess["profile"]
    else:
        raise HTTPException(
            status_code=404, detail="Session not found and no profile_override provided"
        )

    theme, catalog, llm_used, img_used = await agent.synthesize_personalization(profile)

    learning_path = None
    integration_status = {"knowledge_tracker": "unavailable", "resource_management": "pending"}
    try:
        learner_id = (sess or {}).get("learner_id") or f"learner_{uuid.uuid4().hex[:20]}"
        learning_path = await build_learning_path(profile, learner_id, llm_provider)
        integration_status = {
            "knowledge_tracker": "connected",
            "resource_management": "ready" if learning_path.get("resources_ready", 0) else "no resources returned",
        }
    except Exception as exc:  # noqa: BLE001
        logger.exception("Integrated learning path could not be prepared")
        integration_status = {"knowledge_tracker": "unavailable", "resource_management": "pending", "message": str(exc)[:240]}

    if sess:
        sess["theme"] = theme
        sess["catalog"] = catalog
        sess["learning_path"] = learning_path
    else:
        SESSIONS[session_id] = {
            "mode": "text",
            "history": [],
            "profile": profile,
            "theme": theme,
            "catalog": catalog,
            "learner_id": learner_id,
            "learning_path": learning_path,
        }

    return PersonalizeResponse(
        session_id=session_id,
        profile=profile,
        theme=theme,
        catalog=catalog,
        ai_provider=llm_used,
        image_provider=img_used,
        learning_plan=learning_path,
        integration_status=integration_status,
    )


@app.post("/api/integration/activity")
async def integration_activity(request: Request) -> Dict:
    """Score an evaluated Engagement response, then send its evidence to Knowledge Tracker."""
    payload = await request.json()
    session_id = str(payload.get("session_id") or "")
    sess = SESSIONS.get(session_id)
    if not sess or not sess.get("learning_path"):
        raise HTTPException(status_code=409, detail="Personalized learning path is not active.")
    plan = sess["learning_path"]
    topic_id = plan.get("topic_id")
    concept_ids = payload.get("concept_ids") or [payload.get("concept_id")]
    concept_ids = [str(value) for value in concept_ids if value]
    known_concepts = {node.get("id") for node in plan.get("sequence", [])}
    if not topic_id or not concept_ids or any(concept_id not in known_concepts for concept_id in concept_ids):
        raise HTTPException(status_code=400, detail="Activity concept is not part of the active Knowledge Graph.")
    event = {
        **payload,
        "topic": plan.get("topic", {}).get("title") or sess["profile"].target_subject,
        "learner_id": plan.get("learner_id") or sess.get("learner_id"),
        "topic_id": topic_id,
        "profile_context": sess["profile"].model_dump(),
        "tracker_url": os.getenv("KNOWLEDGE_TRACKER_URL", "http://127.0.0.1:8787"),
    }
    return await evaluate_and_track_activity(event, llm_provider)


@app.get("/api/integration/progress")
async def integration_progress(session_id: str = Query(..., min_length=6, max_length=40)) -> Dict:
    sess = SESSIONS.get(session_id)
    plan = sess.get("learning_path") if sess else None
    if not plan:
        raise HTTPException(status_code=404, detail="No active integrated learning path.")
    learner_id = plan.get("learner_id") or sess.get("learner_id")
    topic_id = plan.get("topic_id")
    tracker_url = os.getenv("KNOWLEDGE_TRACKER_URL", "http://127.0.0.1:8787").rstrip("/")
    async with httpx.AsyncClient(timeout=15) as client:
        response = await client.get(
            f"{tracker_url}/api/topics/{topic_id}/workspace",
            headers={"X-Learner-Id": learner_id},
        )
        response.raise_for_status()
        workspace = response.json()
    return {
        "topic_id": topic_id,
        "overall_mastery": workspace.get("masteryByConcept", {}),
        "learner_xp": workspace.get("learner", {}).get("xp", 0),
        "snapshots": workspace.get("snapshots", [])[-6:],
    }


@app.get("/api/integration/activity-context")
async def integration_activity_context(
    session_id: str = Query(..., min_length=6, max_length=40),
    module_id: str = Query(..., min_length=1, max_length=60),
) -> Dict:
    sess = SESSIONS.get(session_id)
    plan = sess.get("learning_path") if sess else None
    module = next((item for item in (plan or {}).get("modules", []) if item.get("id") == module_id), None)
    if not module:
        raise HTTPException(status_code=404, detail="Module not found in the active learning path.")
    return {
        "topic": (plan.get("topic") or {}).get("title") or sess["profile"].target_subject,
        "source_material": module.get("learning_context", ""),
        "title": module.get("title", "Learning module"),
    }


@app.post("/api/session/feedback", response_model=ActionFeedbackResponse)
async def action_feedback(req: ActionFeedbackRequest) -> ActionFeedbackResponse:
    sess = SESSIONS.get(req.session_id)
    if not sess or not sess.get("theme"):
        return ActionFeedbackResponse(
            toast_emoji="✨",
            headline="Updated",
            message="Action recorded.",
        )

    theme: ThemeManifest = sess["theme"]
    target = req.target_title or "module"

    if req.action_type == "complete_item":
        return ActionFeedbackResponse(
            toast_emoji=theme.emojis.ack_success,
            headline=theme.microcopy.ack_success,
            message=f"{theme.microcopy.action_complete_msg} ({target})",
        )
    if req.action_type == "open_item":
        return ActionFeedbackResponse(
            toast_emoji=theme.emojis.ack_ok,
            headline=theme.microcopy.ack_ok,
            message=f"{theme.microcopy.action_deploy_msg} — {target}",
        )
    return ActionFeedbackResponse(
        toast_emoji=theme.emojis.ack_ok,
        headline=theme.microcopy.ack_ok,
        message=f"{theme.user_callsign}, {req.action_type} confirmed.",
    )


def _motif_vector(motif: str) -> str:
    m = motif.lower()
    if m == "defense":
        return """
        <circle cx="615" cy="185" r="130" fill="none" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="1.5" stroke-dasharray="6 6"/>
        <circle cx="615" cy="185" r="82" fill="none" stroke="#f59e0b" stroke-opacity="0.4" stroke-width="1.5"/>
        <line x1="615" y1="30" x2="615" y2="340" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1"/>
        <line x1="460" y1="185" x2="770" y2="185" stroke="#38bdf8" stroke-opacity="0.22" stroke-width="1"/>
        <polygon points="560,215 642,140 702,165 636,198 656,232 612,208" fill="#f59e0b" fill-opacity="0.78"/>
        """
    if m == "f1":
        return """
        <path d="M430 270 Q560 90 760 140" fill="none" stroke="#f59e0b" stroke-width="4" stroke-opacity="0.75"/>
        <path d="M450 295 Q575 125 770 170" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="10 6" stroke-opacity="0.65"/>
        <rect x="560" y="90" width="22" height="22" fill="#f8fafc" fill-opacity="0.45"/>
        <rect x="582" y="112" width="22" height="22" fill="#f8fafc" fill-opacity="0.45"/>
        <rect x="604" y="90" width="22" height="22" fill="#f8fafc" fill-opacity="0.45"/>
        <circle cx="650" cy="215" r="46" fill="none" stroke="#f59e0b" stroke-width="5" stroke-opacity="0.5"/>
        """
    if m == "space":
        return """
        <circle cx="625" cy="180" r="84" fill="none" stroke="#38bdf8" stroke-opacity="0.4" stroke-width="2"/>
        <ellipse cx="625" cy="180" rx="155" ry="44" transform="rotate(-18 625 180)" fill="none" stroke="#f59e0b" stroke-opacity="0.55" stroke-width="2"/>
        <circle cx="515" cy="95" r="3" fill="#f8fafc" fill-opacity="0.85"/>
        <circle cx="715" cy="105" r="3" fill="#38bdf8" fill-opacity="0.9"/>
        <polygon points="625,112 642,170 608,170" fill="#f59e0b" fill-opacity="0.8"/>
        """
    if m == "anime":
        return """
        <g stroke="#f59e0b" stroke-opacity="0.55" stroke-width="2.5">
          <line x1="620" y1="185" x2="790" y2="35"/><line x1="620" y1="185" x2="800" y2="120"/>
          <line x1="620" y1="185" x2="800" y2="250"/><line x1="620" y1="185" x2="730" y2="360"/>
          <line x1="620" y1="185" x2="470" y2="40"/><line x1="620" y1="185" x2="450" y2="300"/>
        </g>
        <polygon points="620,105 645,175 720,175 660,218 682,285 620,242 558,285 580,218 520,175 595,175" fill="#38bdf8" fill-opacity="0.3" stroke="#38bdf8" stroke-width="2"/>
        """
    if m == "gaming":
        return """
        <polygon points="620,85 710,135 710,235 620,285 530,235 530,135" fill="none" stroke="#38bdf8" stroke-width="2.5" stroke-opacity="0.6"/>
        <polygon points="620,115 680,148 680,222 620,255 560,222 560,148" fill="#f59e0b" fill-opacity="0.16" stroke="#f59e0b" stroke-width="2"/>
        <rect x="595" y="165" width="50" height="40" rx="8" fill="#38bdf8" fill-opacity="0.45"/>
        """
    if m == "cinema":
        return """
        <rect x="490" y="95" width="240" height="165" rx="8" fill="none" stroke="#f59e0b" stroke-width="2.5" stroke-opacity="0.6"/>
        <line x1="490" y1="120" x2="730" y2="120" stroke="#f59e0b" stroke-opacity="0.4"/>
        <line x1="490" y1="235" x2="730" y2="235" stroke="#f59e0b" stroke-opacity="0.4"/>
        <polygon points="595,148 648,178 595,208" fill="#38bdf8" fill-opacity="0.75"/>
        """
    if m == "music":
        bars = "".join(
            f'<rect x="{480 + i * 24}" y="{240 - h}" width="14" height="{h}" rx="4" fill="{"#f59e0b" if i % 2 == 0 else "#38bdf8"}" fill-opacity="0.72"/>'
            for i, h in enumerate([45, 95, 130, 75, 155, 110, 145, 80, 120, 60])
        )
        return bars
    if m == "finance":
        return """
        <polyline points="470,260 520,220 565,240 615,155 665,175 745,95" fill="none" stroke="#38bdf8" stroke-width="3.5"/>
        <rect x="515" y="190" width="12" height="55" fill="#f59e0b" fill-opacity="0.7"/>
        <rect x="610" y="130" width="12" height="65" fill="#38bdf8" fill-opacity="0.75"/>
        <rect x="660" y="150" width="12" height="50" fill="#f59e0b" fill-opacity="0.7"/>
        """
    return """
    <path d="M460 220 Q540 110 620 220 T780 220" fill="none" stroke="#38bdf8" stroke-width="3" stroke-opacity="0.65"/>
    <path d="M460 220 Q540 290 620 220 T780 220" fill="none" stroke="#f59e0b" stroke-width="2" stroke-opacity="0.55"/>
    <circle cx="620" cy="220" r="70" fill="none" stroke="#38bdf8" stroke-opacity="0.25" stroke-width="1.5"/>
    """


@app.get("/api/theme-pattern")
async def theme_pattern(motif: str = Query("generic")) -> Response:
    """Tiling SVG ambient texture layered over the invariant dark OTT backdrop."""
    m = motif.lower()
    if m == "defense":
        shape = '<circle cx="60" cy="60" r="46" fill="none" stroke="#38bdf8" stroke-opacity="0.08" stroke-dasharray="4 4"/><line x1="60" y1="0" x2="60" y2="120" stroke="#f59e0b" stroke-opacity="0.06"/><line x1="0" y1="60" x2="120" y2="60" stroke="#f59e0b" stroke-opacity="0.06"/>'
    elif m == "f1":
        shape = '<path d="M0 90 Q60 15 120 90" fill="none" stroke="#f59e0b" stroke-opacity="0.08" stroke-width="2"/><path d="M0 30 Q60 105 120 30" fill="none" stroke="#38bdf8" stroke-opacity="0.06" stroke-width="1.5"/>'
    elif m == "space":
        shape = '<circle cx="24" cy="30" r="1.5" fill="#f8fafc" fill-opacity="0.25"/><circle cx="92" cy="78" r="1.8" fill="#38bdf8" fill-opacity="0.28"/><circle cx="64" cy="18" r="1.2" fill="#f59e0b" fill-opacity="0.28"/><ellipse cx="60" cy="60" rx="52" ry="18" transform="rotate(-25 60 60)" fill="none" stroke="#38bdf8" stroke-opacity="0.06"/>'
    elif m == "anime":
        shape = '<line x1="0" y1="120" x2="120" y2="0" stroke="#f59e0b" stroke-opacity="0.07" stroke-width="2"/><line x1="40" y1="120" x2="120" y2="40" stroke="#38bdf8" stroke-opacity="0.06" stroke-width="1.5"/><circle cx="28" cy="28" r="3" fill="#f59e0b" fill-opacity="0.1"/>'
    elif m == "gaming":
        shape = '<polygon points="60,8 108,34 108,86 60,112 12,86 12,34" fill="none" stroke="#38bdf8" stroke-opacity="0.08" stroke-width="1.5"/><circle cx="60" cy="60" r="4" fill="#f59e0b" fill-opacity="0.14"/>'
    elif m == "cinema":
        shape = '<rect x="10" y="14" width="100" height="92" rx="4" fill="none" stroke="#f59e0b" stroke-opacity="0.06"/><rect x="18" y="22" width="12" height="10" fill="#38bdf8" fill-opacity="0.08"/><rect x="90" y="22" width="12" height="10" fill="#38bdf8" fill-opacity="0.08"/>'
    elif m == "music":
        shape = '<path d="M0 60 Q30 20 60 60 T120 60" fill="none" stroke="#f59e0b" stroke-opacity="0.09" stroke-width="2"/><path d="M0 60 Q30 95 60 60 T120 60" fill="none" stroke="#38bdf8" stroke-opacity="0.07" stroke-width="1.5"/>'
    elif m == "finance":
        shape = '<line x1="30" y1="20" x2="30" y2="100" stroke="#38bdf8" stroke-opacity="0.08"/><rect x="24" y="42" width="12" height="32" fill="#38bdf8" fill-opacity="0.07"/><line x1="90" y1="15" x2="90" y2="95" stroke="#f59e0b" stroke-opacity="0.08"/><rect x="84" y="34" width="12" height="28" fill="#f59e0b" fill-opacity="0.07"/>'
    else:
        shape = '<path d="M0 60 H120 M60 0 V120" stroke="#38bdf8" stroke-opacity="0.05"/>'

    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">{shape}</svg>'
    return Response(content=svg, media_type="image/svg+xml")


@app.get("/api/emblem")
async def generate_emblem(
    motif: str = Query("generic"),
    label: str = Query("ACE"),
) -> Response:
    """Custom SVG Hero Crest/Emblem visibly distinguishing the active theme."""
    safe_label = html.escape(label.upper()[:14])
    m = motif.lower()
    ring_color = "#f59e0b"
    sub_color = "#38bdf8"

    if m == "defense":
        icon = '<polygon points="90,34 114,82 90,70 66,82" fill="#f59e0b"/><circle cx="90" cy="84" r="44" fill="none" stroke="#38bdf8" stroke-dasharray="5 5" stroke-width="2"/>'
    elif m == "f1":
        icon = '<path d="M44 102 Q90 42 136 86" fill="none" stroke="#f59e0b" stroke-width="6"/><circle cx="90" cy="90" r="38" fill="none" stroke="#38bdf8" stroke-width="2" stroke-dasharray="12 6"/>'
    elif m == "space":
        icon = '<ellipse cx="90" cy="90" rx="54" ry="18" transform="rotate(-24 90 90)" fill="none" stroke="#38bdf8" stroke-width="2.5"/><polygon points="90,40 105,94 75,94" fill="#f59e0b"/>'
    elif m == "anime":
        icon = '<polygon points="90,34 103,72 142,72 110,94 122,132 90,108 58,132 70,94 38,72 77,72" fill="#f59e0b" fill-opacity="0.88"/>'
    elif m == "gaming":
        icon = '<polygon points="90,34 138,62 138,118 90,146 42,118 42,62" fill="none" stroke="#38bdf8" stroke-width="3"/><polygon points="90,52 122,70 122,110 90,128 58,110 58,70" fill="#f59e0b" fill-opacity="0.28"/>'
    else:
        icon = '<circle cx="90" cy="84" r="40" fill="none" stroke="#38bdf8" stroke-width="2.5"/><polygon points="90,50 112,102 68,102" fill="#f59e0b" fill-opacity="0.8"/>'

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180">
  <defs>
    <radialGradient id="eg" cx="50%" cy="45%" r="55%">
      <stop offset="0%" stop-color="{sub_color}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0b0d14" stop-opacity="0.9"/>
    </radialGradient>
  </defs>
  <rect x="6" y="6" width="168" height="168" rx="28" fill="url(#eg)" stroke="{ring_color}" stroke-opacity="0.55" stroke-width="2"/>
  {icon}
  <rect x="28" y="134" width="124" height="26" rx="6" fill="#0b0d14" stroke="{sub_color}" stroke-opacity="0.5"/>
  <text x="90" y="152" text-anchor="middle" font-family="monospace" font-size="13" font-weight="bold" fill="#f8fafc">{safe_label}</text>
</svg>"""
    return Response(content=svg, media_type="image/svg+xml")


@app.get("/api/art")
async def generate_fallback_art(
    title: str = Query("Mission Briefing"),
    interest: str = Query("Space"),
    subject: str = Query("Physics"),
    fmt: str = Query("video"),
    motif: str = Query("generic"),
    kind: str = Query("card"),
    concept: str = Query(""),
) -> Response:
    """Deterministic SVG fallback artwork AND Concept-to-Niche Visual Blueprint diagram."""
    safe_title = html.escape(title[:46])
    safe_interest = html.escape(interest.upper()[:24])
    safe_subject = html.escape(subject.upper()[:24])
    safe_concept = html.escape((concept or subject)[:40])

    if kind == "blueprint":
        svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 260" width="800" height="260">
  <rect width="800" height="260" rx="14" fill="#0b0d14" stroke="#38bdf8" stroke-opacity="0.3"/>
  <g opacity="0.14" stroke="#94a3b8" stroke-width="1">
    <line x1="0" y1="65" x2="800" y2="65"/><line x1="0" y1="130" x2="800" y2="130"/><line x1="0" y1="195" x2="800" y2="195"/>
    <line x1="200" y1="0" x2="200" y2="260"/><line x1="400" y1="0" x2="400" y2="260"/><line x1="600" y1="0" x2="600" y2="260"/>
  </g>
  <rect x="34" y="42" width="220" height="86" rx="10" fill="#171c2b" stroke="#38bdf8" stroke-width="1.5"/>
  <text x="50" y="72" font-family="monospace" font-size="12" fill="#38bdf8">ACADEMIC CONCEPT</text>
  <text x="50" y="100" font-family="sans-serif" font-size="15" font-weight="700" fill="#f8fafc">{safe_concept[:26]}</text>

  <line x1="254" y1="85" x2="345" y2="85" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="6 4"/>
  <polygon points="345,79 359,85 345,91" fill="#f59e0b"/>

  <rect x="362" y="42" width="220" height="86" rx="10" fill="#171c2b" stroke="#f59e0b" stroke-width="1.5"/>
  <text x="378" y="72" font-family="monospace" font-size="12" fill="#fbbf24">REAL-WORLD LENS</text>
  <text x="378" y="100" font-family="sans-serif" font-size="15" font-weight="700" fill="#f8fafc">{safe_interest[:22]}</text>

  <g transform="translate(80,-35) scale(0.9)">{_motif_vector(motif)}</g>
  <text x="34" y="182" font-family="monospace" font-size="12" fill="#9aa3b8">MENTAL MODEL MAP // {safe_subject} → {safe_interest}</text>
  <text x="34" y="216" font-family="sans-serif" font-size="18" font-weight="700" fill="#f8fafc">{safe_title}</text>
</svg>"""
        return Response(content=svg, media_type="image/svg+xml")

    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="800" height="450">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0b0d14"/>
      <stop offset="55%" stop-color="#141927"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="40%" r="50%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#0b0d14" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="450" fill="url(#bg)"/>
  <rect width="800" height="450" fill="url(#glow)"/>
  {_motif_vector(motif)}
  <rect x="44" y="42" width="190" height="28" rx="6" fill="#f59e0b" fill-opacity="0.16" stroke="#f59e0b" stroke-opacity="0.5"/>
  <text x="58" y="61" font-family="monospace" font-size="13" font-weight="bold" fill="#fbbf24">{safe_interest[:20]}</text>
  <text x="44" y="340" font-family="sans-serif" font-size="14" font-weight="700" letter-spacing="2" fill="#38bdf8">{safe_subject} · {html.escape(fmt.upper())}</text>
  <text x="44" y="382" font-family="sans-serif" font-size="25" font-weight="800" fill="#f8fafc">{safe_title}</text>
</svg>"""
    return Response(content=svg, media_type="image/svg+xml")


if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

# The unified OTT shell hosts the isolated Engagement Engine copy under a prefix.
# Importing by path keeps the integration package independent of the original app.
ENGAGEMENT_APP_PATH = BASE_DIR / "engagement-engine" / "app.py"
_engagement_spec = importlib.util.spec_from_file_location("vidhatri_integrated_engagement", ENGAGEMENT_APP_PATH)
if _engagement_spec and _engagement_spec.loader:
    _engagement_module = importlib.util.module_from_spec(_engagement_spec)
    sys.modules[_engagement_spec.name] = _engagement_module
    _engagement_spec.loader.exec_module(_engagement_module)
    app.mount("/activities", _engagement_module.app)


@app.get("/")
async def serve_index() -> FileResponse:
    index_path = FRONTEND_DIR / "index.html"
    if not index_path.exists():
        raise HTTPException(status_code=404, detail="Frontend not built yet")
    return FileResponse(str(index_path))


@app.get("/game/", response_class=HTMLResponse)
async def serve_integrated_game() -> HTMLResponse:
    """Serve the standalone game source with a small integration-only bridge."""
    index_path = GAME_DIR / "index.html"
    bridge_path = FRONTEND_DIR / "integration-game-bridge.js"
    if not index_path.is_file() or not bridge_path.is_file():
        raise HTTPException(status_code=404, detail="Learning mission is unavailable")
    page = index_path.read_text(encoding="utf-8")
    marker = '<script src="game.js"></script>'
    if marker not in page:
        raise HTTPException(status_code=500, detail="Learning mission integration point is missing")
    page = page.replace(marker, '<script src="/static/integration-game-bridge.js"></script>' + marker)
    return HTMLResponse(page)


@app.get("/game/{asset_name}")
async def serve_integrated_game_asset(asset_name: str) -> FileResponse:
    """Allow only the unmodified runtime assets needed by the game page."""
    if asset_name not in {"game.js", "styles.css"}:
        raise HTTPException(status_code=404, detail="Game asset not found")
    asset_path = GAME_DIR / asset_name
    if not asset_path.is_file():
        raise HTTPException(status_code=404, detail="Game asset not found")
    return FileResponse(str(asset_path))
