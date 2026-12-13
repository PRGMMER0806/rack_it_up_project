"""Backend AI Agent: Sentiment-Aware Conversational Convergence + Universal Multi-Niche Synthesis."""

import logging
import re
from typing import Any, Dict, List, Optional, Tuple

from backend.models import (
    CatalogItem,
    CatalogPayload,
    CatalogShelf,
    LearnerProfile,
    ThemeEmojis,
    ThemeManifest,
    ThemeMicrocopy,
    ThemeVisuals,
    VoicePersona,
)
from backend.services.llm_provider import FreeLLMProvider
from backend.services.media_provider import (
    ALLOWED_BODY_FONTS,
    ALLOWED_DISPLAY_FONTS,
    FreeMediaProvider,
    sanitize_font,
)

logger = logging.getLogger("personalization.agent")

# ---------------------------------------------------------------------------
# LLM System Prompts (with strict Sentiment + Convergence Criteria)
# ---------------------------------------------------------------------------

ELICITATION_SYSTEM_PROMPT = """You are Kai, a genuinely fun, observant, empathetic friend chatting with someone who just opened an adaptive learning app.
Your goal (never state this explicitly!) is to naturally build a rich, soulful picture of the learner before transforming the app into their world:
1. identity_persona: Who they are (e.g. "College Engineering Student", "Indie Game Dev")
2. academic_level: Their stage ("High School", "College Undergraduate", "Graduate", "Self-Learner")
3. interest_domain: Their core passion world (ANY niche: Formula 1, Anime, Defense, Space, Gaming, Cinema, Music, Sports, Finance, Cooking, etc.)
4. sub_interests: Specific hooks/teams/franchises/sub-topics they mention (e.g. ["Red Bull aero", "pit strategy"])
5. target_subject: What academic subject or skill they want to learn
6. learning_pain_point: What bores them, blocks them, or excites them about that subject
7. learning_goal: Why they want to learn this subject and the outcome they want
8. desired_depth: How far they want to study it (overview, school, college, professional, research, etc.)
9. mood_sentiment: Current emotional vibe ("excited", "curious", "stressed", "playful", "chill", "focused")
10. preferred_vibe: Narrative style that fits their mood ("intense_tactical", "epic_cinematic", "chill_witty", "arcade_hype", "classic_scholarly")

CRITICAL CONVERGENCE & MOOD RULES (DO NOT VIOLATE):
- NEVER cut off a user early just because you collected 4 facts!
- Read their MOOD and CONVERSATIONAL MOMENTUM. If they are in a great mood to chat, telling stories, joking, or tossing new details in, KEEP TALKING and vibing with them naturally!
- Respond like a real friend: react warmly to what they just said, share a quick relatable spark, and weave at most ONE organic follow-up.
- Track `convergence_score` (0-100):
  * +20 each for identity_persona/academic_level, interest_domain, target_subject
  * +15 for sub_interests (specific hooks!)
  * +15 for learning_pain_point / what makes it click for them
  * +10 for clear mood/vibe rapport (3+ user turns)
- Set `convergence_ready`: true ONLY when `convergence_score >= 80` AND `user_turns >= 3`.
- For the integrated course, also elicit learning_goal (why/outcome) and desired_depth (scope). Do not set convergence_ready until both are understood; ask about them naturally when missing.
- Even when `convergence_ready` is true, DO NOT force-stop (`elicitation_complete` stays `false`) if the user is still sharing or excited! Instead, naturally ask: e.g. "I've got such a vivid picture of your vibe now—want me to build your world, or got more cool stuff to throw into the mix?"
- Set `elicitation_complete`: true ONLY when:
  (a) `convergence_ready` is true AND the user signals readiness/closure ("yes", "let's go", "build it", "ready", "sounds good", "show me"), OR
  (b) the user explicitly asks to launch/skip right now, OR
  (c) `user_turns >= 6` and momentum has naturally settled.

Return ONLY valid JSON:
{
  "reply": "Your natural friendly reply",
  "profile": {
    "identity_persona": string or null,
    "academic_level": string or null,
    "interest_domain": string or null,
    "sub_interests": [string],
    "target_subject": string or null,
    "learning_pain_point": string or null,
    "learning_goal": string or null,
    "desired_depth": string or null,
    "mood_sentiment": "excited|curious|stressed|playful|chill|focused",
    "preferred_vibe": string or null
  },
  "convergence_score": integer (0-100),
  "convergence_ready": boolean,
  "elicitation_complete": boolean
}
"""

SYNTHESIS_SYSTEM_PROMPT = """You are the Backend Personalization & Theme Synthesis Agent for an adaptive OTT learning platform.
Given a rich LearnerProfile (including sub_interests, mood_sentiment, and learning_pain_point), generate JSON with "theme" and "catalog" tailored deeply to ANY niche—Defense, Formula 1, Anime, Space, Gaming, Cinema, Music, Sports, Finance, Cooking, Biology, etc.—with equal richness.

RULES FOR "theme":
- Structure & base color palette stay invariant. Adapt ALL visual & lexical representatives dramatically:
  - theme_name, persona_role, user_callsign
  - font_display (MUST pick an expressive match from: """ + ", ".join(ALLOWED_DISPLAY_FONTS.keys()) + """)
  - font_body (MUST pick from: """ + ", ".join(ALLOWED_BODY_FONTS.keys()) + """)
  - tone_directive
  - emojis: { brand, nav_home, nav_library, nav_missions, nav_recalibrate, video, article, simulation, badge, ack_ok, ack_success, status }
  - microcopy: JSON object with EXACT keys: { brand_title, brand_subtitle, nav_home, nav_library, nav_missions, nav_recalibrate, search_placeholder, status_badge, hero_eyebrow, hero_primary_cta, hero_secondary_cta, section_videos, section_articles, section_applied, ack_ok, ack_success, action_deploy_msg, action_complete_msg, modal_start_btn, modal_complete_btn, footer_tagline } — rewrite EVERY SINGLE VALUE in the persona's authentic voice (1-3 words for nav labels). Make ack_ok and ack_success unmistakable slang/dialogue of that niche!
  - visuals: {
      visual_motif: one of ["defense", "space", "f1", "gaming", "anime", "cinema", "music", "sports", "finance", "generic"],
      card_frame_style: one of ["frame-tactical", "frame-orbital", "frame-apex", "frame-arcade", "frame-manga", "frame-cinema", "frame-studio", "frame-arena", "frame-terminal", "frame-default"],
      display_transform: "uppercase" or "none",
      display_tracking: e.g. "0.08em" or "0.02em"
    }
  - voice_persona: { pitch (0.85-1.2), rate (0.95-1.15), intro_announcement }

RULES FOR "catalog":
- Fuse target_subject + interest_domain + sub_interests + learning_pain_point into:
  - hero_item: full item object (NOT an ID string)
  - shelves: JSON ARRAY of exactly 3 objects:
    [
      { "id": "videos", "title": "...", "emoji": "...", "items": [3 full item objects] },
      { "id": "articles", "title": "...", "emoji": "...", "items": [3 full item objects] },
      { "id": "labs", "title": "...", "emoji": "...", "items": [3 full item objects] }
    ]
- Every item object MUST have: id, title, subtitle, format ("video"|"article"|"lab"), duration_label, difficulty_badge, concept_tag (real concept from target_subject!), thematic_hook (1 punchy sentence), summary (2 short sentences), key_takeaways (3 concise bullets), placeholder_body (2 concise paragraphs, ~70-100 words total, explaining the real academic concept through the niche), image_query (vivid 2-4 word Wikipedia/photo search term for that niche, e.g. "Formula One pit stop", "F-35 fighter jet", "James Webb Space Telescope", "Electric guitar amplifier").

Return ONLY valid JSON with keys "theme" and "catalog".
"""

# ---------------------------------------------------------------------------
# Niche Registry (Covers every major niche deeply + open-ended custom fallback)
# ---------------------------------------------------------------------------

NICHE_CONFIGS: Dict[str, Dict[str, Any]] = {
    "defense": {
        "keywords": ["defense", "defence", "military", "jet", "fighter", "missile", "army", "navy", "air force", "radar", "stealth", "tank", "tactical", "warfare"],
        "theme_name": "Defense Tactical Command",
        "persona_role": "Field Comms Officer",
        "user_callsign": "Captain",
        "font_display": "Black Ops One",
        "font_body": "Chakra Petch",
        "display_transform": "uppercase",
        "display_tracking": "0.06em",
        "frame": "frame-tactical",
        "tone": "Soldier-to-captain tactical comms ('Roger that', 'Godspeed, Captain')",
        "emojis": dict(brand="🎖️", nav_home="🪖", nav_library="🛰️", nav_missions="🎯", nav_recalibrate="📡", video="✈️", article="📜", simulation="🚀", badge="⭐", ack_ok="🫡", ack_success="🦅", status="🟢"),
        "microcopy": dict(brand_title="STRIKELEARN // HQ", nav_home="Command Deck", nav_library="Ordnance Intel", nav_missions="Mission Ops", nav_recalibrate="New Briefing", status_badge="COMMS SECURE", hero_primary_cta="Deploy Briefing", hero_secondary_cta="Read Field Manual", ack_ok="Roger that", ack_success="Godspeed, Captain", modal_start_btn="Engage Briefing", modal_complete_btn="Mission Accomplished"),
        "image_queries": ["Lockheed Martin F-35 Lightning II", "AIM-120 AMRAAM", "AESA radar", "M1117 Armored Security Vehicle", "Railgun", "Phased array", "Boeing EA-18G Growler", "Boeing X-51 Waverider", "Nuclear submarine"],
        "metaphors": ["stealth fighter radar cross-section", "supersonic interceptor guidance", "AESA phased array beam steering", "armored vehicle EMP Faraday cage", "naval electromagnetic railgun", "shipboard mast transmission line", "electronic warfare jamming link", "hypersonic Mach-15 plasma sheath", "submarine ELF hull penetration"],
    },
    "f1": {
        "keywords": ["f1", "formula 1", "formula one", "racing", "motorsport", "verstappen", "hamilton", "ferrari", "red bull", "pit stop", "grand prix", "car", "supercar"],
        "theme_name": "Apex Pit Wall Telemetry",
        "persona_role": "Chief Race Engineer",
        "user_callsign": "Driver",
        "font_display": "Audiowide",
        "font_body": "Chakra Petch",
        "display_transform": "uppercase",
        "display_tracking": "0.05em",
        "frame": "frame-apex",
        "tone": "F1 pit-wall radio comms ('Box, box — copy that', 'Purple sector, Driver!')",
        "emojis": dict(brand="🏎️", nav_home="🏁", nav_library="🔧", nav_missions="⏱️", nav_recalibrate="📻", video="🏎️", article="📊", simulation="🛞", badge="🏆", ack_ok="🏁", ack_success="🥇", status="🟢"),
        "microcopy": dict(brand_title="APEX // TELEMETRY", nav_home="Pit Wall", nav_library="Aero Garage", nav_missions="Qualifying", nav_recalibrate="Pit Radio", status_badge="DRS ENABLED", hero_primary_cta="Push Lap", hero_secondary_cta="Inspect Setup Sheet", ack_ok="Copy, box box", ack_success="Purple sector, Driver!", modal_start_btn="Start Flying Lap", modal_complete_btn="Checkered Flag"),
        "image_queries": ["Formula One car", "Red Bull Racing", "Formula One pit stop", "Wind tunnel aerodynamics", "Formula One steering wheel", "Carbon fiber brake disc", "Monza circuit", "Turbocharger engine", "Scuderia Ferrari Formula One"],
        "metaphors": ["ground-effect Venturi underfloor", "DRS rear-wing drag stall", "MGU-K & MGU-H energy recovery", "carbon-ceramic brake thermal spike", "2.1-second pit stop torque profile", "Monaco street-circuit suspension dynamics", "dirty air wake turbulence", "tire degradation & slip-angle grip", "qualifying telemetry sector optimization"],
    },
    "space": {
        "keywords": ["space", "rocket", "nasa", "isro", "spacex", "astronomy", "orbit", "planet", "satellite", "astrophysics", "star", "mars", "moon", "cosmos", "james webb"],
        "theme_name": "Orbital Flight Deck",
        "persona_role": "Flight Director",
        "user_callsign": "Commander",
        "font_display": "Orbitron",
        "font_body": "Space Grotesk",
        "display_transform": "uppercase",
        "display_tracking": "0.07em",
        "frame": "frame-orbital",
        "tone": "Mission Control to Commander comms ('Telemetry locked', 'Go for orbit, Commander!')",
        "emojis": dict(brand="🚀", nav_home="🛸", nav_library="🌌", nav_missions="🪐", nav_recalibrate="🛰️", video="🚀", article="📡", simulation="☄️", badge="🌟", ack_ok="🛰️", ack_success="🚀", status="🟢"),
        "microcopy": dict(brand_title="ORBITAL // DECK", nav_home="Flight Deck", nav_library="Star Charts", nav_missions="Trajectories", nav_recalibrate="New Trajectory", status_badge="UPLINK NOMINAL", hero_primary_cta="Ignite Sequence", hero_secondary_cta="Read Flight Log", ack_ok="Telemetry locked", ack_success="Go for orbit, Commander!", modal_start_btn="Launch Stream", modal_complete_btn="Confirm Burn Complete"),
        "image_queries": ["Falcon 9 rocket launch", "James Webb Space Telescope", "International Space Station", "Saturn V", "Mars rover Perseverance", "Voyager spacecraft", "SpaceX Starship", "Hubble Deep Field", "Orbital mechanics"],
        "metaphors": ["orbital Hohmann transfer burn", "James Webb Lagrange-2 thermal shield", "cryogenic LOX/methane rocket nozzle", "deep-space dish telemetry link", "Mars atmospheric entry heat shield", "gravity-assist slingshot trajectory", "reaction wheel attitude control", "solar sail radiation pressure", "ion thruster plasma exhaust"],
    },
    "anime": {
        "keywords": ["anime", "manga", "shonen", "naruto", "one piece", "aot", "attack on titan", "jujutsu", "jjk", "demon slayer", "goku", "dragon ball", "mecha", "evangelion", "otaku"],
        "theme_name": "Shonen Arc Academy",
        "persona_role": "Squad Sensei",
        "user_callsign": "Senpai",
        "font_display": "Bangers",
        "font_body": "Plus Jakarta Sans",
        "display_transform": "none",
        "display_tracking": "0.04em",
        "frame": "frame-manga",
        "tone": "High-energy anime training-arc banter ('Yosh! Powering up', 'Plus Ultra!')",
        "emojis": dict(brand="⚡", nav_home="⛩️", nav_library="📜", nav_missions="⚔️", nav_recalibrate="🌀", video="🎬", article="📖", simulation="💥", badge="🔥", ack_ok="⚡", ack_success="🔥", status="🟢"),
        "microcopy": dict(brand_title="SHONEN // ARC", nav_home="Dojo Hub", nav_library="Scroll Vault", nav_missions="Training Arc", nav_recalibrate="New Arc", status_badge="POWER RISING", hero_primary_cta="Unleash Arc", hero_secondary_cta="Open Secret Scroll", ack_ok="Yosh! Locked in", ack_success="Plus Ultra, Senpai!", modal_start_btn="Enter Training Arc", modal_complete_btn="Technique Mastered"),
        "image_queries": ["Anime", "Tokyo neon skyline", "Japanese torii gate", "Mecha robot", "Katana sword", "Mount Fuji sunset", "Akihabara Tokyo", "Samurai armor", "Japanese calligraphy"],
        "metaphors": ["Domain Expansion spatial boundary", "mecha reactor power scaling", "ODM gear pendulum grapple physics", "chakra / energy flow conservation", "frame-by-frame sakuga motion vectors", "resonant blade vibration harmonics", "hyperbolic training chamber acceleration", "counter-technique equilibrium", "final boss multi-variable showdown"],
    },
    "gaming": {
        "keywords": ["game", "gaming", "esports", "rpg", "fps", "valorant", "elden ring", "minecraft", "cyberpunk", "zelda", "league", "dota", "fortnite", "gamer", "arcade"],
        "theme_name": "Cyber Raid HUD",
        "persona_role": "Guild Tactician",
        "user_callsign": "Player One",
        "font_display": "Chakra Petch",
        "font_body": "JetBrains Mono",
        "display_transform": "uppercase",
        "display_tracking": "0.05em",
        "frame": "frame-arcade",
        "tone": "Co-op raid comms ('GG! Quest accepted', 'Achievement unlocked!')",
        "emojis": dict(brand="🎮", nav_home="🕹️", nav_library="🎒", nav_missions="⚔️", nav_recalibrate="🔁", video="🎥", article="📜", simulation="🧩", badge="💎", ack_ok="🎮", ack_success="🏆", status="🟢"),
        "microcopy": dict(brand_title="RAID // ENGINE", nav_home="Lobby", nav_library="Inventory", nav_missions="Quest Log", nav_recalibrate="Respawn Chat", status_badge="SERVER 12ms", hero_primary_cta="Start Raid", hero_secondary_cta="Inspect Lore", ack_ok="GG! Locked in", ack_success="Achievement Unlocked!", modal_start_btn="Load Level", modal_complete_btn="Claim XP"),
        "image_queries": ["Esports tournament", "Gaming computer", "Cyberpunk city", "Virtual reality headset", "Arcade cabinet", "Game controller", "Server room", "3D rendering wireframe", "Circuit board"],
        "metaphors": ["frame-data hitbox collision math", "shader ray-tracing reflection vectors", "procedural dungeon graph generation", "skill-tree DPS optimization curves", "netcode latency compensation", "boss AI state-machine transitions", "physics engine rigid-body impulses", "inventory weight knapsack constraints", "multiplayer matchmaking Elo dynamics"],
    },
    "cinema": {
        "keywords": ["movie", "film", "cinema", "director", "nolan", "interstellar", "marvel", "batman", "hollywood", "cinematography", "oscars", "storytelling"],
        "theme_name": "Auteur Screening Room",
        "persona_role": "Executive Producer",
        "user_callsign": "Director",
        "font_display": "Cinzel",
        "font_body": "Plus Jakarta Sans",
        "display_transform": "none",
        "display_tracking": "0.04em",
        "frame": "frame-cinema",
        "tone": "Film-set director comms ('Action!', 'That's a wrap, Director!')",
        "emojis": dict(brand="🎬", nav_home="🎞️", nav_library="📚", nav_missions="🎭", nav_recalibrate="🎥", video="🎬", article="📝", simulation="📽️", badge="🌟", ack_ok="🎬", ack_success="🏆", status="🟢"),
        "microcopy": dict(brand_title="AUTEUR // REEL", nav_home="Premiere", nav_library="Script Vault", nav_missions="Storyboards", nav_recalibrate="New Pitch", status_badge="ROLLING", hero_primary_cta="Roll Camera", hero_secondary_cta="Read Treatment", ack_ok="Action!", ack_success="That's a wrap, Director!", modal_start_btn="Screen Scene", modal_complete_btn="Print Take"),
        "image_queries": ["Cinema camera", "Film projector", "Movie theater", "Clapperboard", "IMAX theater", "Film editing", "Hollywood sign", "Stage lighting", "Camera lens"],
        "metaphors": ["anamorphic lens optics & focal depth", "IMAX practical-effects scaling laws", "sound-stage acoustic wave cancellation", "time-dilation narrative math", "3-act tension curve derivatives", "color-grading RGB matrix transforms", "stunt-rigging tension & momentum", "motion-capture 3D coordinate kinematics", "box-office blockbuster production budget"],
    },
    "music": {
        "keywords": ["music", "guitar", "piano", "synth", "audio", "dj", "producer", "hip hop", "rock", "beats", "song", "concert", "band", "sound"],
        "theme_name": "Analog Synth Studio",
        "persona_role": "Lead Mastering Engineer",
        "user_callsign": "Maestro",
        "font_display": "Syne",
        "font_body": "Space Grotesk",
        "display_transform": "none",
        "display_tracking": "0.02em",
        "frame": "frame-studio",
        "tone": "Recording studio booth vibes ('Locked in the groove', 'Encore, Maestro!')",
        "emojis": dict(brand="🎧", nav_home="🎛️", nav_library="💿", nav_missions="🎼", nav_recalibrate="🎙️", video="🎸", article="🗒️", simulation="🎹", badge="🎵", ack_ok="🎛️", ack_success="🎵", status="🟢"),
        "microcopy": dict(brand_title="WAVELENGTH // STUDIO", nav_home="Main Mix", nav_library="Crate Dig", nav_missions="Setlist", nav_recalibrate="New Session", status_badge="48kHz LIVE", hero_primary_cta="Drop the Track", hero_secondary_cta="Read Liner Notes", ack_ok="In the pocket", ack_success="Encore, Maestro!", modal_start_btn="Solo Track", modal_complete_btn="Master & Bounce"),
        "image_queries": ["Synthesizer", "Mixing console", "Electric guitar", "Recording studio", "Vinyl record", "Concert stage lighting", "Acoustic wave", "Grand piano", "Audio amplifier"],
        "metaphors": ["Fourier overtone harmonic series", "analog low-pass filter cutoff slopes", "guitar pickup electromagnetic induction", "concert hall standing-wave acoustics", "compressor attack/release envelope curves", "stereo phase cancellation & panning", "tube amplifier non-linear saturation", "BPM polyrhythm ratio lattices", "live festival PA array beamforming"],
    },
    "sports": {
        "keywords": ["sport", "football", "soccer", "cricket", "basketball", "nba", "tennis", "chess", "athlete", "gym", "running", "badminton"],
        "theme_name": "Championship Playbook",
        "persona_role": "Head Strategist",
        "user_callsign": "MVP",
        "font_display": "Oswald",
        "font_body": "Plus Jakarta Sans",
        "display_transform": "uppercase",
        "display_tracking": "0.05em",
        "frame": "frame-arena",
        "tone": "Locker-room coach hype ('Playbook locked', 'Clutch finish, MVP!')",
        "emojis": dict(brand="🏆", nav_home="🏟️", nav_library="📋", nav_missions="⚡", nav_recalibrate="📣", video="🎥", article="📋", simulation="🎯", badge="🥇", ack_ok="👊", ack_success="🏆", status="🟢"),
        "microcopy": dict(brand_title="CLUTCH // PLAYBOOK", nav_home="Arena", nav_library="Film Room", nav_missions="Season Ops", nav_recalibrate="Huddle Up", status_badge="GAME TIME", hero_primary_cta="Run the Play", hero_secondary_cta="Scouting Report", ack_ok="Play locked", ack_success="Clutch finish, MVP!", modal_start_btn="Watch Game Tape", modal_complete_btn="Log Victory"),
        "image_queries": ["Stadium floodlights", "Soccer match", "Basketball arena", "Cricket stadium", "Chess board", "Track and field", "Tennis court", "Sports analytics", "Olympic stadium"],
        "metaphors": ["Magnus spin curveball & free-kick aerodynamics", "expected-goals probability models", "sprint acceleration impulse curves", "high-altitude oxygen kinematics", "tactical formation Voronoi spacing", "biomechanical torque & jump power", "endgame decision-tree search", "fatigue & recovery exponential decay", "championship clutch optimization"],
    },
    "finance": {
        "keywords": ["finance", "stock", "trading", "crypto", "investing", "market", "quant", "economics", "startup", "business", "wall street"],
        "theme_name": "Quant Alpha Terminal",
        "persona_role": "Desk Partner",
        "user_callsign": "Partner",
        "font_display": "JetBrains Mono",
        "font_body": "Inter",
        "display_transform": "uppercase",
        "display_tracking": "0.04em",
        "frame": "frame-terminal",
        "tone": "Sharp quant trading desk ('Order filled', 'Alpha captured, Partner!')",
        "emojis": dict(brand="📈", nav_home="💹", nav_library="🗂️", nav_missions="⚖️", nav_recalibrate="🔄", video="📊", article="📑", simulation="⚡", badge="💰", ack_ok="✅", ack_success="💹", status="🟢"),
        "microcopy": dict(brand_title="ALPHA // TERMINAL", nav_home="Desk", nav_library="Research", nav_missions="Positions", nav_recalibrate="New Thesis", status_badge="MARKETS OPEN", hero_primary_cta="Execute Brief", hero_secondary_cta="Read Quant Memo", ack_ok="Order filled", ack_success="Alpha captured, Partner!", modal_start_btn="Run Backtest", modal_complete_btn="Close Position"),
        "image_queries": ["Stock market ticker", "New York Stock Exchange", "Candlestick chart", "Data center", "Financial district", "Gold bullion", "Trading desk", "Cryptocurrency", "Wall Street"],
        "metaphors": ["Black-Scholes diffusion & volatility surfaces", "order-book liquidity impulse waves", "portfolio covariance eigen-decomposition", "high-frequency latency arbitrage", "compound yield differential equations", "tail-risk fat-distribution shocks", "market-maker bid-ask equilibrium", "Monte Carlo scenario simulation", "macro regime-shift signal filtering"],
    },
}

# Subject concept bank so ANY subject pairs cleanly with ANY niche
SUBJECT_CONCEPTS: Dict[str, List[str]] = {
    "electromagnetics": [
        "Maxwell's Curl Equations & Boundary Conditions",
        "Waveguides, Cutoff Modes & Phase Velocity",
        "Phased Array Antennas & Poynting Vector",
        "Gauss's Law & Electrostatic Shielding",
        "Biot-Savart Law & Lorentz Force Dynamics",
        "Transmission Lines, Reflection & VSWR",
        "Friis Link Budget & Polarization",
        "Wave Propagation in Lossy Media & Plasma",
        "Skin Depth & Eddy Current Attenuation",
    ],
    "physics": [
        "Conservation of Momentum & Impulse",
        "Rotational Torque & Angular Momentum",
        "Fluid Dynamics & Bernoulli Pressure",
        "Harmonic Oscillations & Resonance",
        "Thermodynamic Entropy & Heat Transfer",
        "Wave Interference & Doppler Shifts",
        "Optics, Refraction & Dispersion",
        "Electric Fields & Potential Gradients",
        "Relativistic Energy & Scaling Laws",
    ],
    "mathematics": [
        "Derivatives & Instantaneous Rates of Change",
        "Integrals & Cumulative Area Under Curves",
        "Multivariable Gradients & Optimization",
        "Eigenvalues & Principal Axis Transforms",
        "Matrix Transformations & Vector Spaces",
        "Differential Equations & Dynamic Systems",
        "Probability Distributions & Expected Value",
        "Fourier Series & Frequency Decomposition",
        "Singular Value Decomposition (SVD)",
    ],
    "thermodynamics": [
        "First Law & Enthalpy Energy Balance",
        "Second Law, Entropy & Irreversibility",
        "Carnot Cycle & Peak Thermal Efficiency",
        "Convective & Radiative Heat Rejection",
        "Compressible Flow & Shock Waves",
        "Phase Change & Vapor Power Cycles",
        "Boundary Layer Thermal Gradients",
        "Exergy & Available Work Recovery",
        "Transient Conduction & Thermal Shock",
    ],
    "cs": [
        "Graph Search & Shortest Path Heuristics",
        "Dynamic Programming & Optimal Substructure",
        "Gradient Descent & Loss Landscapes",
        "Neural Attention & Vector Embeddings",
        "Concurrency, Locks & Latency Pipelines",
        "Hash Tables & Bloom Filter Tradeoffs",
        "State Machines & Deterministic Logic",
        "Compression & Information Entropy",
        "Distributed Consensus & Fault Tolerance",
    ],
    "circuits": [
        "Kirchhoff Laws & Nodal Analysis",
        "RC/RLC Transient Step Response",
        "Bode Plots & Frequency Filtering",
        "Op-Amp Feedback & Stability Margins",
        "Impedance Matching & Power Transfer",
        "MOSFET Switching & Gate Capacitance",
        "Analog-to-Digital Sampling & Aliasing",
        "PWM Control & Buck Converter Dynamics",
        "Signal Integrity & Crosstalk Noise",
    ],
}


def _match_niche_key(interest: str) -> Optional[str]:
    low = interest.lower()
    for key, cfg in NICHE_CONFIGS.items():
        if any(kw in low for kw in cfg["keywords"]):
            return key
    return None


def _match_subject_concepts(subject: str) -> List[str]:
    low = subject.lower()
    if any(k in low for k in ["electromagnetic", "maxwell", "antenna", "waveguide", "em "]):
        return SUBJECT_CONCEPTS["electromagnetics"]
    if any(k in low for k in ["thermo", "fluid", "heat", "aero"]):
        return SUBJECT_CONCEPTS["thermodynamics"]
    if any(k in low for k in ["calc", "algebra", "math", "diff", "prob", "stat", "fourier"]):
        return SUBJECT_CONCEPTS["mathematics"]
    if any(k in low for k in ["computer", "ai", "ml", "machine", "algorithm", "python", "data", "software", "coding"]):
        return SUBJECT_CONCEPTS["cs"]
    if any(k in low for k in ["circuit", "electronic", "signal", "vlsi", "embedded"]):
        return SUBJECT_CONCEPTS["circuits"]
    if any(k in low for k in ["physics", "mechanic", "quantum", "optic"]):
        return SUBJECT_CONCEPTS["physics"]
    return [
        f"First Principles of {subject}",
        f"Core Governing Models in {subject}",
        f"System Dynamics & Feedback in {subject}",
        f"Energy & Efficiency Tradeoffs in {subject}",
        f"Boundary & Edge-Case Behavior in {subject}",
        f"Signal Patterns & Noise in {subject}",
        f"Applied Design Constraints in {subject}",
        f"Failure Modes & Diagnostics in {subject}",
        f"Full-System Synthesis in {subject}",
    ]


class PersonalizationAgent:
    """Orchestrates sentiment-aware conversational convergence and multi-niche synthesis."""

    def __init__(self, llm: FreeLLMProvider, media: FreeMediaProvider) -> None:
        self.llm = llm
        self.media = media

    def opening_greeting(self, mode: str) -> str:
        if mode == "voice":
            return (
                "Hey! Great to hear your voice. No stiff onboarding quiz here—just tell me what's on your plate lately, "
                "what kind of rabbit holes you love geeking out on, or what you're trying to learn."
            )
        return (
            "Hey! Pull up a chair—no boring forms or checkboxes here, I promise. "
            "What's been keeping you busy lately, and what kind of stuff do you genuinely love geeking out on?"
        )

    async def process_chat_turn(
        self,
        history: List[Dict[str, str]],
        current_profile: LearnerProfile,
        user_message: str,
    ) -> Tuple[str, LearnerProfile, bool, bool, str]:
        """Run one sentiment- and momentum-aware conversational turn."""
        updated_history = [*history, {"role": "user", "content": user_message}]
        user_turns = sum(1 for m in updated_history if m["role"] == "user")

        context_note = (
            f"\n\nCurrent profile: {current_profile.model_dump_json()}\n"
            f"User turns so far: {user_turns}."
        )
        raw_json, provider_used = await self.llm.generate_json(
            system_prompt=ELICITATION_SYSTEM_PROMPT + context_note,
            messages=updated_history,
            temperature=0.8,
        )

        if raw_json and isinstance(raw_json.get("reply"), str):
            prof_data = raw_json.get("profile") or {}
            merged_subs = list(
                dict.fromkeys(
                    [*(current_profile.sub_interests or []), *(prof_data.get("sub_interests") or [])]
                )
            )[:6]
            score = int(raw_json.get("convergence_score", current_profile.convergence_score or 0))
            conv_ready = bool(raw_json.get("convergence_ready", False)) and bool(
                prof_data.get("learning_goal") or current_profile.learning_goal
            ) and bool(prof_data.get("desired_depth") or current_profile.desired_depth)
            complete = bool(raw_json.get("elicitation_complete", False))

            # Enforce strict guard against premature auto-cutoff on turns 1-2 unless explicit user command
            if user_turns < 3 and not self._explicit_launch_intent(user_message):
                complete = False

            merged = LearnerProfile(
                identity_persona=prof_data.get("identity_persona") or current_profile.identity_persona,
                academic_level=prof_data.get("academic_level") or current_profile.academic_level,
                interest_domain=prof_data.get("interest_domain") or current_profile.interest_domain,
                sub_interests=merged_subs,
                target_subject=prof_data.get("target_subject") or current_profile.target_subject,
                learning_pain_point=prof_data.get("learning_pain_point") or current_profile.learning_pain_point,
                learning_goal=prof_data.get("learning_goal") or current_profile.learning_goal,
                desired_depth=prof_data.get("desired_depth") or current_profile.desired_depth,
                mood_sentiment=prof_data.get("mood_sentiment") or current_profile.mood_sentiment,
                preferred_vibe=prof_data.get("preferred_vibe") or current_profile.preferred_vibe,
                convergence_score=max(0, min(100, score)),
                convergence_ready=conv_ready,
                elicitation_complete=complete,
            )
            logger.info(
                "[Agent Turn via %s] turn=%d mood=%s score=%d ready=%s complete=%s",
                provider_used,
                user_turns,
                merged.mood_sentiment,
                merged.convergence_score,
                merged.convergence_ready,
                merged.elicitation_complete,
            )
            return raw_json["reply"].strip(), merged, conv_ready, complete, provider_used

        # Upgraded sentiment- and momentum-aware fallback engine
        reply, merged = self._fallback_chat_turn(
            updated_history, current_profile, user_message, user_turns
        )
        logger.info(
            "[Agent Turn via Local Engine] turn=%d mood=%s score=%d ready=%s complete=%s",
            user_turns,
            merged.mood_sentiment,
            merged.convergence_score,
            merged.convergence_ready,
            merged.elicitation_complete,
        )
        return (
            reply,
            merged,
            merged.convergence_ready,
            merged.elicitation_complete,
            "Built-in Sentiment Agent Engine",
        )

    def _explicit_launch_intent(self, msg: str) -> bool:
        low = msg.lower().strip()
        triggers = [
            "launch", "build it", "spin it up", "let's go", "lets go", "ready now",
            "show me", "go ahead", "start now", "transform", "do it now", "i'm ready", "im ready",
        ]
        return any(t in low for t in triggers)

    def _detect_mood_and_momentum(self, msg: str) -> Tuple[str, bool]:
        low = msg.lower()
        word_count = len(msg.split())

        if any(k in low for k in ["exam", "stressed", "overwhelmed", "tough", "stuck", "confused", "boring", "dry", "struggling", "help", "hard"]):
            mood = "stressed"
        elif any(k in low for k in ["love", "obsessed", "awesome", "crazy", "insane", "amazing", "haha", "lol", "hyped", "epic", "!"]) or "!" in msg:
            mood = "excited"
        elif any(k in low for k in ["why", "how", "wonder", "curious", "interesting", "fascinat", "?"]):
            mood = "curious"
        elif any(k in low for k in ["chill", "vibe", "relax", "just browsing", "casual"]):
            mood = "chill"
        else:
            mood = "focused"

        # High momentum if user is sharing stories, elaborating, asking questions, or visibly hyped
        wants_to_chat = (
            word_count >= 14
            or "?" in msg
            or any(k in low for k in ["also", "actually", "by the way", "favorite", "favourite", "especially", "love", "hate", "been watching", "lately"])
        )
        return mood, wants_to_chat

    def _fallback_chat_turn(
        self,
        history: List[Dict[str, str]],
        profile: LearnerProfile,
        msg: str,
        user_turns: int,
    ) -> Tuple[str, LearnerProfile]:
        text = msg.lower()
        p = profile.model_copy(deep=True)
        mood, wants_to_chat = self._detect_mood_and_momentum(msg)
        p.mood_sentiment = mood

        # 1. Academic level & identity
        if any(k in text for k in ["college", "university", "undergrad", "btech", "b.tech", "semester", "degree", "major", "engineering student", "campus", "prof"]):
            p.academic_level = p.academic_level or "College Undergraduate"
            p.identity_persona = p.identity_persona or "College Student"
        elif any(k in text for k in ["high school", "12th", "11th", "10th", "jee", "sat", "ap ", "school"]):
            p.academic_level = p.academic_level or "High School"
            p.identity_persona = p.identity_persona or "High School Student"
        elif any(k in text for k in ["masters", "phd", "grad school", "researcher", "postgrad", "thesis"]):
            p.academic_level = p.academic_level or "Graduate / Research"
            p.identity_persona = p.identity_persona or "Graduate Researcher"
        elif any(k in text for k in ["working", "job", "developer", "self-taught", "career", "upskill"]):
            p.academic_level = p.academic_level or "Applied / Self-Learner"
            p.identity_persona = p.identity_persona or "Working Professional"

        # 2. Interest domain (broad universal matching + open phrase extraction)
        for key, cfg in NICHE_CONFIGS.items():
            matched_kws = [kw for kw in cfg["keywords"] if kw in text]
            if matched_kws:
                nice_names = {
                    "defense": "Defense & Military Tech",
                    "f1": "Formula 1 & Motorsport",
                    "space": "Space & Aerospace",
                    "anime": "Anime & Shonen Worlds",
                    "gaming": "Gaming & Esports",
                    "cinema": "Cinema & Storytelling",
                    "music": "Music & Audio Engineering",
                    "sports": "Competitive Sports",
                    "finance": "Quant Finance & Markets",
                }
                p.interest_domain = p.interest_domain or nice_names[key]
                for kw in matched_kws:
                    if kw not in p.sub_interests:
                        p.sub_interests.append(kw)
                break

        # Also extract arbitrary sub-interests / specific nouns after "into", "love", "obsessed with", "fan of"
        sub_match = re.findall(
            r"(?:love|into|obsessed with|fan of|watch|watching|play|playing|big on)\s+([a-zA-Z0-9\s\-&]{3,28})",
            text,
        )
        for cand in sub_match:
            clean_c = cand.strip(" .,!?")
            if clean_c and len(clean_c.split()) <= 4:
                if not p.interest_domain:
                    p.interest_domain = clean_c.title()
                elif clean_c not in [s.lower() for s in p.sub_interests]:
                    p.sub_interests.append(clean_c)

        # 3. Target subject extraction (broad + free-form)
        subj_patterns = [
            (["electromagnetic", "maxwell", "em waves", "waveguide", "antenna", "magnetism"], "Electromagnetics"),
            (["thermodynamic", "fluid", "heat transfer", "aerodynamics", "entropy"], "Thermodynamics & Fluid Mechanics"),
            (["calculus", "linear algebra", "differential", "math", "probability", "statistics", "fourier"], "Mathematics"),
            (["machine learning", "ai", "neural", "deep learning", "python", "algorithms", "data structures", "coding", "computer science"], "Computer Science & AI"),
            (["circuit", "electronics", "signals", "vlsi", "embedded", "hardware"], "Electrical & Electronics Engineering"),
            (["physics", "mechanics", "quantum", "optics", "relativity"], "Physics"),
            (["chemistry", "organic", "molecular", "materials"], "Chemistry"),
            (["biology", "genetics", "neuroscience", "anatomy"], "Biology & Life Sciences"),
            (["economics", "macro", "microeconomics", "accounting"], "Economics"),
        ]
        for kws, label in subj_patterns:
            if any(k in text for k in kws):
                p.target_subject = label
                break

        if not p.learning_goal:
            goal_match = re.search(
                r"(?:because|so that|in order to|for my|to use (?:it|this) for)\s+(.{6,180})",
                msg,
                re.IGNORECASE,
            )
            if goal_match:
                p.learning_goal = goal_match.group(1).strip(" .,!?")[:180]
        if not p.desired_depth:
            if any(word in text for word in ("research", "thesis", "phd", "doctoral", "publication")):
                p.desired_depth = "Research depth"
            elif any(word in text for word in ("professional", "industry", "at work", "job-ready")):
                p.desired_depth = "Professional practice"
            elif any(word in text for word in ("overview", "basics only", "quick introduction", "introductory")):
                p.desired_depth = "Conceptual overview"
            elif any(word in text for word in ("college", "undergraduate", "bachelor", "university")):
                p.desired_depth = "Undergraduate course depth"
            elif any(word in text for word in ("high school", "school level", "grade ", "class 10", "class 12")):
                p.desired_depth = "School curriculum depth"

        if not p.target_subject:
            m = re.search(
                r"(?:study|studying|learn|learning|coursework in|exam on|exam for|survive|nail|crack|pass|master)\s+(?:my\s+)?([a-zA-Z0-9\s\-]{3,32})",
                text,
            )
            if m:
                cand = m.group(1).strip(" .,!?")
                if len(cand.split()) <= 4 and cand not in ("it", "this", "that", "stuff"):
                    p.target_subject = cand.title()

        # 4. Learning pain point & vibe
        if any(k in text for k in ["visual", "see it", "abstract", "dry", "memoriz", "equations", "boring", "intuit", "real world", "practical"]):
            p.learning_pain_point = p.learning_pain_point or "wants visual, real-world intuition over dry equations"
        elif mood == "stressed":
            p.learning_pain_point = p.learning_pain_point or "needs low-friction, high-clarity exam confidence"

        # 5. Compute Convergence Score (0-100)
        score = 0
        if p.academic_level or p.identity_persona:
            score += 20
        if p.interest_domain:
            score += 25
        if p.target_subject:
            score += 25
        if p.sub_interests:
            score += 15
        if p.learning_pain_point or user_turns >= 3:
            score += 15
        p.convergence_score = min(100, score)

        # Convergence Readiness vs Final Stop
        has_core = bool(p.interest_domain and p.target_subject)
        ready_now = (
            has_core and p.convergence_score >= 80 and user_turns >= 3
            and bool(p.learning_goal) and bool(p.desired_depth)
        )
        p.convergence_ready = ready_now

        # Explicit user closure / launch trigger
        if (ready_now or has_core) and self._explicit_launch_intent(msg):
            if not p.learning_goal or not p.desired_depth:
                p.elicitation_complete = False
                missing = "why you want to learn it" if not p.learning_goal else "how deeply you want to study it"
                return f"One quick detail so I can tailor the modules and resources: {missing}?", p
            p.academic_level = p.academic_level or "College Undergraduate"
            p.identity_persona = p.identity_persona or "Curious Learner"
            p.convergence_ready = True
            p.elicitation_complete = True
            return (
                f"Say less—{p.target_subject} reimagined through {p.interest_domain} is going to look unreal. "
                f"Transforming the whole platform into your world right now!",
                p,
            )

        # If previously convergence_ready was already offered and user replies positively/shortly -> complete!
        if profile.convergence_ready and not wants_to_chat and any(
            k in text for k in ["yes", "yeah", "yep", "sure", "ok", "okay", "cool", "do it", "ready", "sounds good", "go", "nope", "nothing else", "that's all", "thats all"]
        ):
            p.elicitation_complete = True
            return (
                f"Awesome, locking in {p.interest_domain} × {p.target_subject} with that {mood} energy. "
                f"Spinning up your custom visual deck now!",
                p,
            )

        # Hard cap at 6+ turns only if momentum isn't strongly pushing deeper
        if user_turns >= 6 and ready_now and not wants_to_chat:
            p.elicitation_complete = True
            return (
                f"I've loved chatting—and I've got everything I need to build a seriously tailored {p.interest_domain} world for {p.target_subject}. Launching it now!",
                p,
            )

        # Otherwise: KEEP CONVERSING NATURALLY based on mood + what will enrich personalization!
        p.elicitation_complete = False
        reply = self._craft_organic_reply(p, mood, wants_to_chat, user_turns)
        return reply, p

    def _craft_organic_reply(
        self, p: LearnerProfile, mood: str, wants_to_chat: bool, user_turns: int
    ) -> str:
        # Stepwise organic conversation without sounding like an intake form
        empathy = {
            "stressed": "Ugh, I totally feel that—nothing kills momentum faster than dry wall-of-text prep.",
            "excited": "Okay I love the energy right now!",
            "curious": "Ooh, I like how your brain connects dots.",
            "chill": "Love a laid-back vibe.",
            "focused": "Gotcha, locked in.",
        }.get(mood, "Nice!")

        if not p.interest_domain and not p.target_subject:
            return (
                f"{empathy} Tell me, when you're actually having fun and losing track of time—are you into stuff like Formula 1, anime, gaming, space, music, defense tech, cinema, or something totally different? "
                f"And is there a topic you're trying to wrap your head around right now?"
            )

        if p.interest_domain and not p.target_subject:
            subs = f" (especially {', '.join(p.sub_interests[:2])})" if p.sub_interests else ""
            return (
                f"{empathy} {p.interest_domain}{subs} is such a rich rabbit hole! "
                f"What's the subject or skill you're trying to level up in right now that could use that kind of adrenaline?"
            )

        if p.target_subject and not p.interest_domain:
            return (
                f"{empathy} {p.target_subject} gets way easier the second it stops feeling abstract. "
                f"Forget textbooks for a second—what world do you geek out on for fun? Movies, F1, anime, space, sports, gaming, defense, music?"
            )

        if not p.academic_level:
            return (
                f"Wait, pairing {p.target_subject} with {p.interest_domain} is actually genius. "
                f"Are you tackling {p.target_subject} for college classes, high school, or exploring it on your own?"
            )

        if not p.sub_interests and user_turns < 3:
            return (
                f"{empathy} Just so I nail the exact vibe—what specifically hooks you most inside {p.interest_domain}? "
                f"Like a favorite era, team, creator, or sub-genre?"
            )

        if not p.learning_pain_point and wants_to_chat:
            return (
                f"Haha, I'm totally on your wavelength now. Out of curiosity, when you study {p.target_subject}, what part usually makes your eyes glaze over—the heavy equations, keeping the intuition straight, or just staying hooked?"
            )

        if not p.learning_goal and wants_to_chat:
            return (
                f"I have the subject and your vibe now. What are you hoping to do with {p.target_subject}—pass a course, build something, use it at work, or explore it deeply?"
            )

        if not p.desired_depth and wants_to_chat:
            return (
                f"And how far should we take {p.target_subject}: a clear overview, your current course level, professional practice, or research depth?"
            )

        # Both core & nuance understood -> keep chatting warmly OR let user trigger launch!
        if p.convergence_ready:
            return (
                f"Honestly I'm loving this vibe—I've got a super vivid picture of how to fuse {p.interest_domain} with {p.target_subject} for you. "
                f"Want to keep Riffing on any favorite moments or quirks to weave in, or say 'let's go' whenever you want me to transform the screen?"
            )

        return (
            f"{empathy} Anything else specific inside {p.interest_domain} or {p.target_subject} you want me to weave into your custom world?"
        )

    # -----------------------------------------------------------------------
    # Dynamic Multi-Niche Theme & Catalog Synthesis
    # -----------------------------------------------------------------------

    async def synthesize_personalization(
        self, profile: LearnerProfile
    ) -> Tuple[ThemeManifest, CatalogPayload, str, str]:
        """Generate dynamic ThemeManifest + reframed OTT CatalogPayload for ANY niche."""
        clean_profile = LearnerProfile(
            identity_persona=profile.identity_persona or "College Student",
            academic_level=profile.academic_level or "College Undergraduate",
            interest_domain=profile.interest_domain or "Space & Aerospace",
            sub_interests=profile.sub_interests or [],
            target_subject=profile.target_subject or "Physics",
            learning_pain_point=profile.learning_pain_point,
            learning_goal=profile.learning_goal,
            desired_depth=profile.desired_depth,
            mood_sentiment=profile.mood_sentiment or "curious",
            preferred_vibe=profile.preferred_vibe,
            convergence_score=100,
            convergence_ready=True,
            elicitation_complete=True,
        )

        prompt_msg = (
            f"Generate the complete ThemeManifest and OTT CatalogPayload for this learner:\n"
            f"{clean_profile.model_dump_json(indent=2)}"
        )
        raw_json, llm_provider = await self.llm.generate_json(
            system_prompt=SYNTHESIS_SYSTEM_PROMPT,
            messages=[{"role": "user", "content": prompt_msg}],
            temperature=0.75,
            timeout=25.0,
        )

        theme, catalog = self._parse_or_fallback(raw_json, clean_profile)

        # Ensure ambient pattern & emblem URLs are always populated cleanly
        motif = theme.visuals.visual_motif or (_match_niche_key(clean_profile.interest_domain or "") or "generic")
        theme.visuals.visual_motif = motif
        theme.visuals.ambient_pattern_url = self.media.build_ambient_pattern_url(motif)
        theme.visuals.hero_emblem_url = self.media.build_emblem_url(
            motif, theme.user_callsign
        )

        # Resolve all unique image queries concurrently via Free Image APIs
        all_items: List[CatalogItem] = [catalog.hero_item]
        for shelf in catalog.shelves:
            all_items.extend(shelf.items)

        unique_queries = list(dict.fromkeys(item.image_query for item in all_items))
        resolved_urls, image_provider = await self.media.resolve_images_for_queries(
            unique_queries,
            interest=clean_profile.interest_domain or "Discovery",
            subject=clean_profile.target_subject or "Science",
        )

        for item in all_items:
            item.image_url = resolved_urls.get(item.image_query, item.fallback_svg_url)

        logger.info(
            "[Synthesis Complete] niche='%s' motif='%s' font='%s' llm='%s' img='%s'",
            clean_profile.interest_domain,
            motif,
            theme.font_display,
            llm_provider,
            image_provider,
        )
        return theme, catalog, llm_provider, image_provider

    def _parse_or_fallback(
        self, raw_json: Optional[Dict[str, Any]], profile: LearnerProfile
    ) -> Tuple[ThemeManifest, CatalogPayload]:
        if raw_json and isinstance(raw_json, dict) and "theme" in raw_json and "catalog" in raw_json:
            try:
                t_raw = dict(raw_json["theme"])
                t_raw["font_display"] = sanitize_font(t_raw.get("font_display"), is_display=True)
                t_raw["font_body"] = sanitize_font(t_raw.get("font_body"), is_display=False)
                # Normalize visuals safely
                v_raw = t_raw.get("visuals") or {}
                if not isinstance(v_raw, dict):
                    v_raw = {}
                valid_frames = {
                    "frame-default", "frame-tactical", "frame-orbital", "frame-apex",
                    "frame-arcade", "frame-manga", "frame-cinema", "frame-studio",
                    "frame-arena", "frame-terminal",
                }
                if v_raw.get("card_frame_style") not in valid_frames:
                    v_raw["card_frame_style"] = "frame-default"
                if v_raw.get("display_transform") not in ("uppercase", "none"):
                    v_raw["display_transform"] = "none"
                t_raw["visuals"] = v_raw

                theme = ThemeManifest.model_validate(t_raw)
                motif = theme.visuals.visual_motif or "generic"

                c_raw = raw_json["catalog"]
                raw_shelves = c_raw.get("shelves", [])
                if isinstance(raw_shelves, dict):
                    normalized_shelves = []
                    for sid, val in raw_shelves.items():
                        if isinstance(val, list):
                            normalized_shelves.append({"id": sid, "title": sid.title(), "items": val})
                        elif isinstance(val, dict):
                            normalized_shelves.append({"id": sid, **val})
                    raw_shelves = normalized_shelves

                shelves: List[CatalogShelf] = []
                all_hydrated: List[CatalogItem] = []
                for s in raw_shelves:
                    if not isinstance(s, dict):
                        continue
                    items = [
                        self._hydrate_item(it, profile, motif)
                        for it in s.get("items", [])
                        if isinstance(it, dict)
                    ]
                    if items:
                        all_hydrated.extend(items)
                        shelves.append(
                            CatalogShelf(
                                id=str(s.get("id", "shelf")),
                                title=str(s.get("title", "Modules")),
                                emoji=str(s.get("emoji", theme.emojis.video)),
                                items=items,
                            )
                        )

                hero_raw = c_raw.get("hero_item")
                if isinstance(hero_raw, dict):
                    hero = self._hydrate_item(hero_raw, profile, motif)
                elif all_hydrated:
                    hero = all_hydrated[0]
                else:
                    raise ValueError("No valid catalog items generated")

                if shelves:
                    return theme, CatalogPayload(hero_item=hero, shelves=shelves)
            except Exception as exc:
                logger.warning("LLM JSON failed schema validation, using multi-niche fallback: %s", exc)

        return self._build_niche_adaptive_fallback(profile)

    def _hydrate_item(
        self, raw: Dict[str, Any], profile: LearnerProfile, motif: str
    ) -> CatalogItem:
        title = str(raw.get("title", "Learning Module"))
        fmt = raw.get("format", "video")
        if fmt not in ("video", "article", "lab"):
            fmt = "video"
        concept = str(raw.get("concept_tag", profile.target_subject or "Core Concept"))
        interest = profile.interest_domain or "Discovery"
        subject = profile.target_subject or "Science"

        fb_svg = self.media.build_svg_fallback_url(
            title=title, interest=interest, subject=subject, fmt=fmt, motif=motif, kind="card", concept=concept
        )
        bp_svg = self.media.build_svg_fallback_url(
            title=title, interest=interest, subject=subject, fmt=fmt, motif=motif, kind="blueprint", concept=concept
        )
        return CatalogItem(
            id=str(raw.get("id", re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-"))),
            title=title,
            subtitle=str(raw.get("subtitle", "")),
            format=fmt,
            duration_label=str(raw.get("duration_label", "10 min")),
            difficulty_badge=str(raw.get("difficulty_badge", profile.academic_level or "Core")),
            concept_tag=concept,
            thematic_hook=str(raw.get("thematic_hook", "")),
            summary=str(raw.get("summary", "")),
            key_takeaways=[str(x) for x in raw.get("key_takeaways", [])][:4]
            or [
                f"Core mental model of {concept}",
                f"How {interest} relies on {concept}",
                "High-yield problem-solving pattern",
            ],
            placeholder_body=str(raw.get("placeholder_body", raw.get("summary", ""))),
            image_query=str(raw.get("image_query", f"{interest} {subject}")),
            image_url=fb_svg,
            fallback_svg_url=fb_svg,
            blueprint_svg_url=bp_svg,
        )

    def _build_niche_adaptive_fallback(
        self, profile: LearnerProfile
    ) -> Tuple[ThemeManifest, CatalogPayload]:
        interest = (profile.interest_domain or "Space & Aerospace").strip()
        subject = (profile.target_subject or "Physics").strip()
        level = (profile.academic_level or "College Undergraduate").strip()
        sub_hint = profile.sub_interests[0] if profile.sub_interests else interest

        niche_key = _match_niche_key(interest)
        concepts = _match_subject_concepts(subject)

        if niche_key:
            cfg = NICHE_CONFIGS[niche_key]
            mc = cfg["microcopy"]
            theme = ThemeManifest(
                theme_name=f"{cfg['theme_name']} · {subject}",
                persona_role=cfg["persona_role"],
                user_callsign=cfg["user_callsign"],
                font_display=cfg["font_display"],
                font_body=cfg["font_body"],
                tone_directive=cfg["tone"],
                emojis=ThemeEmojis(**cfg["emojis"]),
                microcopy=ThemeMicrocopy(
                    brand_title=mc["brand_title"],
                    brand_subtitle=f"{interest} × {subject}",
                    nav_home=mc["nav_home"],
                    nav_library=mc["nav_library"],
                    nav_missions=mc["nav_missions"],
                    nav_recalibrate=mc["nav_recalibrate"],
                    search_placeholder=f"Scan {subject} in {sub_hint}...",
                    status_badge=mc["status_badge"],
                    hero_eyebrow=f"PRIORITY FEATURE · {level.upper()}",
                    hero_primary_cta=mc["hero_primary_cta"],
                    hero_secondary_cta=mc["hero_secondary_cta"],
                    section_videos=f"{cfg['theme_name']} Video Stream ({subject})",
                    section_articles=f"{cfg['persona_role']} Field Guides (Articles)",
                    section_applied=f"Interactive {interest} Sims & Labs",
                    ack_ok=mc["ack_ok"],
                    ack_success=mc["ack_success"],
                    action_deploy_msg=f"{mc['ack_ok']} — streaming your {interest}-powered {subject} module.",
                    action_complete_msg=f"{mc['ack_success']} Concept cleared and logged.",
                    modal_start_btn=mc["modal_start_btn"],
                    modal_complete_btn=mc["modal_complete_btn"],
                    footer_tagline=f"{cfg['persona_role']} standing by for {cfg['user_callsign']} · {interest} × {subject}",
                ),
                visuals=ThemeVisuals(
                    visual_motif=niche_key,
                    card_frame_style=cfg["frame"],
                    display_transform=cfg["display_transform"],
                    display_tracking=cfg["display_tracking"],
                ),
                voice_persona=VoicePersona(
                    pitch=1.0,
                    rate=1.03,
                    intro_announcement=f"{mc['ack_ok']}, {cfg['user_callsign']}. Everything is skinned for {interest} to help you crush {subject}. {mc['ack_success']}",
                ),
            )
            metaphors = cfg["metaphors"]
            queries = cfg["image_queries"]
        else:
            # Open-ended dynamic custom niche (Cooking, Marine Biology, Architecture, Chess, etc.)
            first_word = interest.split()[0].upper()
            theme = ThemeManifest(
                theme_name=f"{interest} Studio · {subject}",
                persona_role=f"{interest} Specialist",
                user_callsign="Ace",
                font_display="Syne",
                font_body="Space Grotesk",
                tone_directive=f"Insider {interest} mentor speaking directly to an enthusiastic learner",
                emojis=ThemeEmojis(
                    brand="✨", nav_home="🔥", nav_library="📚", nav_missions="🎯",
                    nav_recalibrate="🔄", video="🎬", article="📖", simulation="🧪",
                    badge="🏆", ack_ok="🔥", ack_success="🏆", status="🟢",
                ),
                microcopy=ThemeMicrocopy(
                    brand_title=f"{first_word} // LEARN",
                    brand_subtitle=f"{interest} × {subject}",
                    nav_home="Main Stage",
                    nav_library="Deep Archive",
                    nav_missions="Quest Track",
                    nav_recalibrate="New Vibe",
                    search_placeholder=f"Explore {subject} through {interest}...",
                    status_badge="CUSTOM VIBE",
                    hero_eyebrow=f"{interest.upper()} EDITION · {level.upper()}",
                    hero_primary_cta="Launch Module",
                    hero_secondary_cta="Open Guide",
                    section_videos=f"{interest} Video Breakdowns ({subject})",
                    section_articles=f"{interest} Illustrated Field Guides",
                    section_applied=f"Hands-On {interest} Scenarios",
                    ack_ok="Locked in",
                    ack_success="Nailed it, Ace!",
                    action_deploy_msg=f"Locked in! Loading {subject} inside {interest}.",
                    action_complete_msg="Nailed it, Ace! Concept mastered.",
                    modal_start_btn="Start Module",
                    modal_complete_btn="Mark Mastered",
                    footer_tagline=f"Bespoke {interest} Edition · Powered by Backend AI Agent",
                ),
                visuals=ThemeVisuals(
                    visual_motif="generic",
                    card_frame_style="frame-orbital",
                    display_transform="none",
                    display_tracking="0.03em",
                ),
                voice_persona=VoicePersona(
                    pitch=1.02,
                    rate=1.0,
                    intro_announcement=f"Locked in! Your entire stream is now reimagined around {interest} so {subject} clicks effortlessly.",
                ),
            )
            metaphors = [
                f"{sub_hint} core mechanics",
                f"real-world {interest} dynamics",
                f"precision {interest} control",
                f"hidden {interest} architecture",
                f"high-stakes {interest} edge cases",
                f"energy & flow inside {interest}",
                f"{interest} live simulation",
                f"{interest} failure-mode diagnosis",
                f"master-level {interest} synthesis",
            ]
            queries = [
                interest,
                f"{interest} science",
                f"{interest} engineering",
                f"{sub_hint}",
                f"{interest} technology",
                f"{interest} design",
                f"{interest} history",
                f"{interest} studio",
                f"{subject} {interest}",
            ]
            niche_key = "generic"

        # Build 9 deeply fused OTT items across 3 shelves
        items: List[CatalogItem] = []
        formats = ["video", "video", "video", "article", "article", "article", "lab", "lab", "lab"]
        durations = ["14 min watch", "11 min watch", "16 min watch", "6 min read", "8 min read", "7 min read", "15 min sim", "12 min sim", "18 min sim"]

        for idx in range(9):
            concept = concepts[idx % len(concepts)]
            metaphor = metaphors[idx % len(metaphors)]
            query = queries[idx % len(queries)]
            fmt = formats[idx]
            prefix = "Briefing" if fmt == "video" else ("Field Guide" if fmt == "article" else "Interactive Sim")
            title = f"{prefix} {idx + 1:02d}: {concept.split('&')[0].strip()} in {metaphor.title()}"
            items.append(
                self._hydrate_item(
                    {
                        "id": f"{niche_key}-{idx}",
                        "title": title,
                        "subtitle": f"Mastering {concept} through {interest}",
                        "format": fmt,
                        "duration_label": durations[idx],
                        "difficulty_badge": level,
                        "concept_tag": concept,
                        "thematic_hook": f"See exactly how {concept} governs {metaphor}—zero dry textbook fluff.",
                        "summary": (
                            f"Tailored for {level} learners ({profile.mood_sentiment} pace): unpack {concept} in {subject} "
                            f"by breaking down real-world {metaphor} inside {interest}."
                        ),
                        "key_takeaways": [
                            f"Visual mental model connecting {concept} directly to {metaphor}",
                            f"Core {subject} equations demystified at the {level} tier",
                            f"Real-world intuition check for {profile.learning_pain_point or 'exams & projects'}",
                        ],
                        "placeholder_body": (
                            f"Most textbooks introduce {concept} with lifeless symbols before showing why anyone should care. "
                            f"Instead, picture {metaphor} in {interest}: every shift, force, wave, or constraint you see in action is literally {concept} playing out in real time.\n\n"
                            f"At the {level} level in {subject}, once you anchor the governing equation to {metaphor}, edge cases and exam problems stop feeling like memorization—you can predict what happens before doing a single line of algebra."
                        ),
                        "image_query": query,
                    },
                    profile,
                    niche_key,
                )
            )

        catalog = CatalogPayload(
            hero_item=items[0],
            shelves=[
                CatalogShelf(id="videos", title=theme.microcopy.section_videos, emoji=theme.emojis.video, items=items[0:3]),
                CatalogShelf(id="articles", title=theme.microcopy.section_articles, emoji=theme.emojis.article, items=items[3:6]),
                CatalogShelf(id="labs", title=theme.microcopy.section_applied, emoji=theme.emojis.simulation, items=items[6:9]),
            ],
        )
        return theme, catalog
