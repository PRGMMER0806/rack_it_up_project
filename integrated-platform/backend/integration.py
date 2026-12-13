"""Orchestrate the isolated Personalization, Knowledge and Resource engines."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
import uuid
from typing import Any

from dotenv import load_dotenv

load_dotenv()

import httpx

logger = logging.getLogger("vidhatri.integration")

KT_URL = os.getenv("KNOWLEDGE_TRACKER_URL", "http://127.0.0.1:8787").rstrip("/")
RESOURCE_URL = os.getenv("RESOURCE_MANAGEMENT_URL", "http://127.0.0.1:8001").rstrip("/")

LEVEL_WORDS = {
    "beginner": ("school", "high school", "secondary", "beginner", "new to"),
    "intermediate": ("undergraduate", "college", "bachelor", "intermediate", "some experience"),
    "advanced": ("research", "phd", "doctoral", "master's", "masters", "advanced", "expert"),
}
ACTIVITY_LEVELS = {"memorization", "understanding", "analysis", "design", "research"}


def _level(profile: dict[str, Any]) -> str:
    text = " ".join(str(profile.get(k) or "") for k in ("academic_level", "identity_persona", "desired_depth")).lower()
    for level in ("advanced", "intermediate", "beginner"):
        if any(token in text for token in LEVEL_WORDS[level]):
            return level
    return "beginner"


def _fallback_plan(graph: dict[str, Any], profile: dict[str, Any]) -> list[dict[str, Any]]:
    nodes = graph.get("sequence") or graph.get("topic", {}).get("nodes", [])
    subject = profile.get("target_subject") or graph.get("topic", {}).get("title", "Learning topic")
    group_size = max(1, (len(nodes) + 7) // 8)
    groups = [nodes[i : i + group_size] for i in range(0, len(nodes), group_size)]
    plan = []
    level = _level(profile)
    for index, group in enumerate(groups):
        concepts = [node for node in group if isinstance(node, dict)]
        if not concepts:
            continue
        levels = ["understanding"]
        if index == 0 or level == "beginner":
            levels.insert(0, "memorization")
        if level in {"intermediate", "advanced"} and index >= 1:
            levels.append("analysis")
        if level == "advanced" and index == len(groups) - 1:
            levels.extend(["design", "research"])
        plan.append({
            "id": f"module-{index + 1}",
            "title": " + ".join(node.get("title", "Concept") for node in concepts),
            "description": " ".join(node.get("summary", "") for node in concepts),
            "concept_ids": [node["id"] for node in concepts if node.get("id")],
            "activity_levels": list(dict.fromkeys(levels)),
        })
    return plan[:8]


async def _plan_modules(profile: dict[str, Any], graph: dict[str, Any], llm: Any) -> list[dict[str, Any]]:
    nodes = graph.get("sequence") or graph.get("topic", {}).get("nodes", [])
    if not nodes:
        return []
    fallback = _fallback_plan(graph, profile)
    prompt_data = {
        "learner": {k: profile.get(k) for k in (
            "identity_persona", "academic_level", "interest_domain", "sub_interests",
            "target_subject", "learning_pain_point", "preferred_vibe",
            "learning_goal", "desired_depth",
        )},
        "goal": profile.get("learning_goal") or profile.get("goal_why") or "",
        "level": _level(profile),
        "ordered_knowledge_sequence": [
            {"id": n.get("id"), "title": n.get("title"), "summary": n.get("summary"),
             "layer": n.get("layer"), "subtopics": [s.get("title") for s in n.get("subtopics", [])]}
            for n in nodes
        ],
        "fallback": fallback,
    }
    system = """Create a personalized module plan from the supplied ordered Knowledge Tracker graph.
Preserve prerequisite order and cover every graph concept at least once. Choose the number and
grouping of modules for this learner and topic (1-8; broad subjects may use up to 8, focused topics
fewer). You may split a concept into consecutive modules but may not invent concept IDs. Assign
one or more suitable activity levels per module from: memorization, understanding, analysis,
design, research. Only select levels that fit the concept and learner's goal/level. Tailor module
titles and short descriptions to the learner's interest, without obscuring the academic concept.
Return JSON {"modules":[{"id":string,"title":string,"description":string,
"concept_ids":[string],"activity_levels":[string]}]}."""
    try:
        result, _provider = await llm.generate_json(
            system,
            [{"role": "user", "content": json.dumps(prompt_data, ensure_ascii=False)}],
            temperature=0.25,
            timeout=45,
        )
        proposed = result.get("modules") if isinstance(result, dict) else None
        valid_ids = {n.get("id") for n in nodes}
        cleaned: list[dict[str, Any]] = []
        if isinstance(proposed, list):
            for index, item in enumerate(proposed[:8]):
                if not isinstance(item, dict):
                    continue
                ids = [cid for cid in item.get("concept_ids", []) if cid in valid_ids]
                levels = [name for name in item.get("activity_levels", []) if name in ACTIVITY_LEVELS]
                if ids and levels:
                    cleaned.append({
                        "id": str(item.get("id") or f"module-{index + 1}")[:60],
                        "title": str(item.get("title") or "Learning module")[:140],
                        "description": str(item.get("description") or "")[:600],
                        "concept_ids": list(dict.fromkeys(ids)),
                        "activity_levels": list(dict.fromkeys(levels)),
                    })
        flattened = [cid for m in cleaned for cid in m["concept_ids"]]
        first_positions = {cid: flattened.index(cid) for cid in valid_ids if cid in flattened}
        graph_order = [n.get("id") for n in nodes]
        preserves_order = [first_positions[cid] for cid in graph_order if cid in first_positions] == sorted(
            first_positions[cid] for cid in graph_order if cid in first_positions
        )
        if cleaned and valid_ids.issubset(set(flattened)) and preserves_order:
            fallback = cleaned
    except Exception as exc:  # noqa: BLE001
        logger.warning("AI module planning unavailable; using ordered graph sequence: %s", exc)
    planned = fallback
    level = _level(profile)
    node_by_id = {node.get("id"): node for node in nodes}
    for module in planned:
        notes: list[str] = []
        resource_concepts: list[str] = []
        for concept_id in module["concept_ids"]:
            node = node_by_id.get(concept_id, {})
            notes.append(f"{node.get('title', 'Concept')}: {node.get('summary', '')}")
            if node.get("title"):
                resource_concepts.append(str(node["title"]))
            for subtopic in node.get("subtopics", []):
                explanation = (subtopic.get("byLevel") or {}).get(level, {})
                notes.append(f"{subtopic.get('title', 'Subtopic')}: " + "; ".join(
                    [explanation.get("coreIdea", ""), *subtopic.get("keyTakeaways", [])]
                ))
        module["learning_context"] = "\n".join(notes)[:6500]
        module["resource_focus"] = ", ".join(dict.fromkeys(resource_concepts))[:240]
    return planned


def _resource_query(module: dict[str, Any], profile: dict[str, Any], level: str) -> str:
    subject = profile.get("target_subject") or ""
    audience = profile.get("academic_level") or profile.get("identity_persona") or level
    goal = profile.get("learning_goal") or profile.get("goal_why") or ""
    depth = profile.get("desired_depth") or ""
    interest = profile.get("interest_domain") or ""
    focus = module.get("resource_focus") or module["title"]
    pieces = [
        f"Study topic: {subject}",
        f"Module concepts: {focus}",
        f"Learner: {audience}, {level} level",
        f"Learning depth: {level}",
        "Find courses/playlists, long-form videos, short-form videos, blogs, articles, and research papers.",
    ]
    if goal:
        pieces.append(f"for {goal[:44]}")
    if depth:
        pieces.append(f"scope {depth[:28]}")
    if interest:
        pieces.append(f"interest context {interest[:30]}")
    if re.search(r"solar|photovoltaic|pv panel", f"{subject} {focus}", re.IGNORECASE):
        pieces.append("For relevant solar short videos, include Ben Miles where available.")
    return " ".join(pieces)[:500]


async def _curate_module(client: httpx.AsyncClient, module: dict[str, Any], profile: dict[str, Any], level: str) -> dict[str, Any]:
    query = _resource_query(module, profile, level)
    try:
        response = await client.post(f"{RESOURCE_URL}/curate", json={"topic": query})
        response.raise_for_status()
        data = response.json()
        item_count = int(data.get("total_items", 0))
        return {"query": query, "overview": data.get("topic_overview", ""),
                "shelves": data.get("shelves", []), "total_items": item_count,
                "sources_status": data.get("sources_status", []),
                "from_cache": data.get("from_cache", False),
                "status": "ready" if item_count else "no_results"}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Resource curation unavailable for %s: %s", module["id"], exc)
        return {"query": query, "overview": "Resources will appear when the resource service is available.",
                "shelves": [], "sources_status": [], "total_items": 0,
                "from_cache": False, "status": "unavailable"}


async def build_learning_path(profile_model: Any, learner_id: str, llm: Any) -> dict[str, Any]:
    profile = profile_model.model_dump() if hasattr(profile_model, "model_dump") else dict(profile_model)
    subject = str(profile.get("target_subject") or "").strip()
    if not subject:
        raise ValueError("The personalization conversation has not identified a study topic yet.")
    level = _level(profile)
    goal = profile.get("learning_goal") or profile.get("goal_why") or profile.get("learning_pain_point") or ""
    learner_key = re.sub(r"[^A-Za-z0-9_-]", "_", learner_id)[:64]
    learner_key = learner_key if len(learner_key) >= 8 else f"learner_{learner_key}"
    headers = {"X-Learner-Id": learner_key}
    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(
            f"{KT_URL}/api/integration/curriculum",
            headers=headers,
            json={"topic": subject, "goalWhy": goal, "level": level},
        )
        response.raise_for_status()
        graph = response.json()
        modules = await _plan_modules(profile, graph, llm)
        semaphore = asyncio.Semaphore(2)

        async def curate(module: dict[str, Any]) -> dict[str, Any]:
            async with semaphore:
                return await _curate_module(client, module, profile, level)

        resources = await asyncio.gather(*(curate(module) for module in modules))
    for module, curated in zip(modules, resources):
        module["resources"] = curated
        module["completed"] = False
    return {
        "topic_id": graph["topicId"],
        "learner_id": learner_key,
        "topic": graph["topic"],
        "sequence": graph["sequence"],
        "relationships": graph["relationships"],
        "modules": modules,
        "level": level,
        "goal": goal,
        "resources_ready": sum(m["resources"]["status"] == "ready" for m in modules),
    }


async def evaluate_and_track_activity(payload: dict[str, Any], llm: Any) -> dict[str, Any]:
    """Score only an already-reviewed learner submission, then record evidence in KT."""
    profile_context = payload.get("profile_context") or {}
    evaluation = payload.get("evaluation") or {}
    submission = payload.get("submission") or {}
    topic = str(payload.get("topic") or "")[:160]
    activity_type = str(payload.get("activity_type") or "understanding")[:60]
    expected = json.dumps(evaluation, ensure_ascii=False)[:7000]
    answer = json.dumps(submission, ensure_ascii=False)[:7000]
    system = """You score a completed learning activity using the supplied activity evaluator feedback,
learner answer, topic, and learner level. Do not reward empty or irrelevant answers. Judge demonstrated
understanding, not writing style. Return JSON only: {"score": number from 0 to 1, "is_correct": boolean,
"feedback": short string}. Use 0.7 as the threshold for substantially correct. Base the score on the
activity evaluation; do not invent missing evidence."""
    result, provider = await llm.generate_json(
        system,
        [{"role": "user", "content": json.dumps({"topic": topic, "activity_type": activity_type,
            "learner_level": profile_context.get("academic_level"), "evaluation": expected,
            "learner_submission": answer}, ensure_ascii=False)}],
        temperature=0.1,
        timeout=30,
    )
    if not isinstance(result, dict):
        cases = evaluation.get("results") if isinstance(evaluation, dict) else None
        if isinstance(cases, list) and cases:
            judged = [case.get("correct") for case in cases if isinstance(case, dict) and isinstance(case.get("correct"), bool)]
            if judged:
                score = sum(judged) / len(judged)
                result = {"score": score, "is_correct": score >= 0.7, "feedback": "Score derived from the activity's item-by-item correctness."}
        if not isinstance(result, dict):
            positive_keys = {"strong_connections", "mappings_that_work", "strengths", "evidence_that_supports"}
            gap_keys = {"missing_ideas", "mismatches_or_limits", "gaps", "evidence_to_reconsider", "corrections"}
            positives = sum(len(evaluation.get(key, [])) for key in positive_keys if isinstance(evaluation, dict) and isinstance(evaluation.get(key), list))
            gaps = sum(len(evaluation.get(key, [])) for key in gap_keys if isinstance(evaluation, dict) and isinstance(evaluation.get(key), list))
            summary = str(evaluation.get("summary", "")) if isinstance(evaluation, dict) else ""
            lowered = summary.lower()
            score = 0.65 + min(0.2, positives * 0.04) - min(0.45, gaps * 0.08)
            if any(word in lowered for word in ("incorrect", "misconception", "not supported", "substantial gap")):
                score -= 0.2
            score = round(max(0.1, min(0.9, score)), 2)
            result = {"score": score, "is_correct": score >= 0.7, "feedback": "Estimated from structured feedback because the scoring model was unavailable."}
            provider = "structured-feedback fallback"
    try:
        score = max(0.0, min(1.0, float(result.get("score"))))
        is_correct = bool(result.get("is_correct", score >= 0.7))
    except (TypeError, ValueError):
        return {"accepted": False, "reason": "Activity scoring returned an invalid score."}

    tracker_url = str(payload.get("tracker_url") or KT_URL).rstrip("/")
    learner_id = str(payload.get("learner_id") or "")
    tracker_headers = {"X-Learner-Id": learner_id}
    event = {
        "topicId": payload.get("topic_id"),
        "conceptId": payload.get("concept_id"),
        "conceptIds": payload.get("concept_ids") or [payload.get("concept_id")],
        "activityId": str(payload.get("activity_id") or uuid.uuid4().hex),
        "activityType": activity_type,
        "score": score,
        "isCorrect": is_correct,
        "feedback": str(result.get("feedback") or "Evaluated activity"),
        "response": answer,
    }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(f"{tracker_url}/api/integration/activity", headers=tracker_headers, json=event)
        response.raise_for_status()
        tracked = response.json()
    return {**tracked, "score": score, "is_correct": is_correct, "ai_provider": provider}
