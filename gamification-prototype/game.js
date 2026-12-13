"use strict";

const W = 1280;
const H = 640;
const GROUND = 538;
const SAVE_KEY = "realmweaver-topic-campaign-v2";
function topicSaveKey() { return `${SAVE_KEY}::${activeTopic.toLowerCase()}`; }

const NPC_ROSTER = [
  { name: "Mira", role: "WAYFINDER", icon: "M", color: "#78e7d4" },
  { name: "Bram", role: "GATEKEEPER", icon: "B", color: "#ffd16d" },
  { name: "Tavi", role: "ARCHIVIST", icon: "T", color: "#b9a0ff" },
  { name: "Oren", role: "BRIDGE WARDEN", icon: "O", color: "#8acbff" },
  { name: "Pip", role: "TINKER", icon: "P", color: "#a8ee7b" },
  { name: "Sana", role: "SKY PILOT", icon: "S", color: "#f3a7d1" },
  { name: "Kest", role: "NIGHT WATCH", icon: "K", color: "#ff927c" },
  { name: "The Crown Guardian", role: "FINAL TRIAL", icon: "♛", color: "#e8c77b" }
];
const NPC_NAME_BANKS = [
  ["Mira", "Bram", "Tavi", "Oren", "Pip", "Sana", "Kest", "The Crown Guardian"],
  ["Lena", "Daro", "Nima", "Arlo", "Fenn", "Isha", "Corin", "The Crown Guardian"],
  ["Ari", "Toma", "Veya", "Rook", "Eli", "Suri", "Maren", "The Crown Guardian"],
  ["Nell", "Odo", "Kiva", "Bryn", "Tillo", "Amaya", "Jory", "The Crown Guardian"],
  ["Sela", "Renn", "Ivo", "Mael", "Orla", "Tarin", "Voss", "The Crown Guardian"]
];
const CITY_TEMPLATES = [
  { title: "The Shattered Archive", module: "Foundations · recall", location: "FIRST CITY", layer: "REMEMBER", scene: "archive", mechanic: "rocks", focus: "the core idea and key vocabulary", ability: { id: "doubleJump", name: "Echo Step", description: "Unlock a second jump to clear high ledges.", icon: "↟" }, prompt: "Teach {npc} the central idea of {topic}. Define it simply, then give one example.", hint: "Start with a one-sentence definition, then connect it to something concrete.", story: "The archive roof is breaking apart. {npc} says the old city fell when its people forgot {topic}. Rebuild one clear explanation so the first seal can wake.", introTitle: "The first city is falling.", introText: "The roof groans above the old archive. A keeper waits beyond the debris, and the first knowledge seal is fading." },
  { title: "The Webwood", module: "Principles · explanation", location: "WEBWOOD", layer: "UNDERSTAND", scene: "forest", mechanic: "hunter", weapon: "Iron Sword", ability: { id: "ironSword", name: "Iron Sword", description: "Equip the sword and strike nearby foes with J.", icon: "⚔" }, focus: "how a central process works and why", prompt: "Explain how an important process in {topic} works. What causes it, and what changes as a result?", hint: "Describe the steps in order: starting condition, process, and outcome.", story: "A prowling guardian hunts by sound. {npc} offers an iron sword, but first needs you to explain a working process in {topic}. After your reasoning, the creature attacks—watch for its red leap marker and flying web shots.", introTitle: "Something stirs in the Webwood.", introText: "Branches snap. A many-legged guardian climbs the trees while the armory key waits nearby." },
  { title: "The Sunken Switchyard", module: "Connections · application", location: "SUNKEN SWITCHYARD", layer: "APPLY", scene: "ruins", mechanic: "crate", ability: { id: "forceGauntlet", name: "Force Gauntlet", description: "Push the stone block with E to set it on the pressure plate.", icon: "⬡" }, focus: "how two ideas in the topic connect", prompt: "Choose two ideas within {topic}. Explain how they affect one another and predict what changes if one is removed.", hint: "Name both ideas, describe the link between them, then predict the consequence.", story: "{npc}'s switch has lost its stone counterweight. The bridge machinery is trapped behind a pressure plate. Explain a relationship in {topic}, then use the block and plate to restore the crossing.", introTitle: "The switchyard sank overnight.", introText: "Water drains from an ancient mechanism. A stone counterweight lies beside a broken pressure plate." },
  { title: "The Broken Span", module: "Systems · prediction", location: "BROKEN SPAN", layer: "ANALYZE", scene: "mountain", mechanic: "bridge", weapon: "Bow", ability: { id: "trailBow", name: "Trail Bow", description: "Switch to the bow with 2; fire precise ranged arrows with J.", icon: "➶" }, focus: "predicting a system's behavior", prompt: "If one important condition in {topic} changed, predict the result. Explain the cause and one likely side effect.", hint: "Follow the chain: changed condition → mechanism affected → visible result → possible side effect.", story: "{npc}'s bridge extends only when three counterweights are released in sequence. Reason through a changed condition in {topic}; then use the levers and stepping stones to cross.", introTitle: "The mountain span has split.", introText: "Wind tears through a broken bridge. Its counterweight levers glow across the gap." },
  { title: "The Tinkerer's Hollow", module: "Methods · error finding", location: "TINKERER'S HOLLOW", layer: "ANALYZE & REPAIR", scene: "workshop", mechanic: "switches", weapon: "Spark Caster", ability: { id: "sparkCaster", name: "Spark Caster", description: "Switch to the caster with 3; fire charged ranged bolts with J.", icon: "✧" }, focus: "finding a mistake and choosing a correction", prompt: "A learner makes a common mistake about {topic}. Describe a plausible error, explain why it fails, and give a correction.", hint: "Use a misconception or faulty step, then explain the specific reason it breaks.", story: "The workshop's machine displays a faulty step involving {topic}. Find the flaw, then reroute the switches while the sentry patrols the floor.", introTitle: "The workshop is running wild.", introText: "A gear train spins backward. Switches spark beneath a searching metal sentinel." },
  { title: "The Skyward Causeway", module: "Evidence · collection", location: "SKYWARD CAUSEWAY", layer: "EVALUATE", scene: "sky", mechanic: "shards", weapon: "Spark Caster", ability: { id: "windCloak", name: "Wind Cloak", description: "A brief glide softens long falls; hold Space while descending.", icon: "◒" }, focus: "judging evidence and uncertainty", prompt: "What evidence would help you decide whether a claim about {topic} is reliable? Give one useful source or test and one limitation.", hint: "Separate a claim from its evidence. Consider repeatability, source quality, and what the test cannot establish.", story: "{npc}'s airship lost its navigation crystals. Distinguish useful evidence about {topic} from an unsupported claim, then collect the crystals along the windy causeway.", introTitle: "The sky roads are drifting.", introText: "Cloud bridges shift in the wind as a small airship circles above scattered navigation crystals." },
  { title: "The Moonlit Cause", module: "Design · choices", location: "MOONLIT CAUSE", layer: "DESIGN", scene: "night", mechanic: "fire", weapon: "Spark Caster", ability: { id: "guardianCrest", name: "Guardian Crest", description: "A crest grants a brief protective ward after a successful dodge.", icon: "◈" }, focus: "making and defending a design choice", prompt: "Design a small solution that applies {topic} to a real need. State your goal, two design choices, and one trade-off.", hint: "Tie each choice to the goal; name what it improves and what it costs.", story: "The night watch must protect the last city. Defend a design choice using {topic}, then cross the fire-lit courtyard to reach the final gate.", introTitle: "The watchtower has gone dark.", introText: "A warning bell sounds across the valley. Firelight reveals hazards between you and the final gate." },
  { title: "The Crown Citadel", module: "Capstone · synthesis", location: "CROWN CITADEL", layer: "SYNTHESIZE", scene: "citadel", mechanic: "boss", weapon: "Spark Caster", ability: { id: "phoenixMark", name: "Phoenix Mark", description: "Once per mission, recover from a knockout at the last safe point.", icon: "✦" }, focus: "synthesizing, analyzing, and designing", prompt: "Bring together the ideas you learned about {topic}. Explain a principle, analyze a situation, and propose a solution with a trade-off.", hint: "Build your response in three parts: principle, evidence-based analysis, and a designed response.", story: "The Crown Guardian has one last claim about {topic}: that a single rule explains every case. Four witnesses each bring a clue. Examine the evidence, challenge the claim, and design a stronger answer before facing the guardian.", introTitle: "The Crown Guardian awakens.", introText: "The citadel's eight knowledge seals flare to life. The guardian rises as the city's lost lore returns." }
];
const TOPIC_PACKS = {
  "electric machines": ["magnetic fields and circuits", "DC machine operation", "AC machine operation", "transformers and conversion", "starting and speed control", "losses and efficiency", "machine selection and trade-offs", "integrated machine design"],
  "quantum tunneling": ["wave functions and barriers", "probability and transmission", "barrier width and height", "tunneling in semiconductors", "scanning tunneling microscopy", "nuclear and device applications", "limits of classical models", "quantum device design"],
  cybersecurity: ["security principles", "threats and attack surfaces", "cryptography and trust", "network defense", "secure software", "identity and access", "incident response", "integrated defense"]
};
function buildCampaign(topic) {
  const cleanTopic = topic.trim() || "Your chosen topic";
  const key = cleanTopic.toLowerCase();
  const topicHash = [...key].reduce((sum, character) => sum + character.charCodeAt(0), 0);
  const names = NPC_NAME_BANKS[topicHash % NPC_NAME_BANKS.length];
  const modules = TOPIC_PACKS[key] || ["foundations and vocabulary", "core mechanisms", "connected ideas", "system behavior", "methods and common errors", "evidence and applications", "design choices", "integrated problem solving"];
  return CITY_TEMPLATES.map((template, index) => {
    const npc = { ...NPC_ROSTER[index], name: names[index] };
    const challenge = { generic: true, kind: ["RECALL & EXPLAIN", "KNOWLEDGE DEBATE", "CONNECTION PUZZLE", "CONDITION SCENARIO", "ERROR DETECTIVE", "EVIDENCE TRIAL", "DESIGN REVIEW", "CAPSTONE DEBATE"][index], title: `Seal ${index + 1} · ${modules[index]}`, story: template.story.replaceAll("{topic}", cleanTopic).replaceAll("{npc}", npc.name), prompt: template.prompt.replaceAll("{topic}", cleanTopic).replaceAll("{npc}", npc.name), hint: template.hint, success: `That is a defensible explanation of ${cleanTopic}. The knowledge seal responds; now complete the trial to earn your reward.` };
    const mission = { ...template, ability: { ...template.ability }, module: `${modules[index]} · ${template.layer.toLowerCase()}`, location: template.location, npc: { ...npc, x: index === 1 ? 320 : 290 }, challenge, platforms: [{ x: 300, y: 425, w: 170 }, { x: 610, y: 365, w: 175 }, { x: 900, y: 425, w: 170 }] };
    mission.subtitle = `Restore the ${modules[index]} seal of ${cleanTopic}; overcome the city's trial.`;
    mission.brief = `Learn ${modules[index]} in ${cleanTopic}, answer the city guide, and master the ${template.mechanic} challenge.`;
    mission.introText = `${template.introText} The city's lost lore concerns ${cleanTopic}.`;
    mission.background = template.scene; mission.introStyle = template.scene;
    mission.hazards = template.mechanic === "rocks" ? "rocks" : template.mechanic === "fire" ? "fire" : "";
    mission.ability.name = template.weapon ? `Unlock: ${template.weapon}` : template.ability.name;
    if (template.weapon) mission.weaponUnlock = template.weapon;
    if (template.mechanic === "hunter") mission.enemy = { kind: "spider", name: "Webwood Stalker", x: 980, hp: 7, speed: 72, color: "#e9a277", attacks: ["web", "leap"] };
    if (template.mechanic === "switches") mission.enemy = { kind: "sentinel", name: "Clockwork Sentinel", x: 980, hp: 6, speed: 86, color: "#bea6e8", attacks: ["spark", "charge"] };
    if (template.mechanic === "fire") mission.enemy = { kind: "wisp", name: "Ash Warden", x: 970, hp: 5, speed: 82, color: "#ed927a", attacks: ["orb", "leap"] };
    if (index === 2) mission.puzzle = { blockX: 660, plateX: 800, holeX: 845, solved: false };
    if (index === 3) mission.bridgePuzzle = { levers: [330, 405, 470], activated: [false, false, false], open: false };
    if (index === 4) mission.switchPuzzle = { switches: [450, 730], activated: [false, false], open: false };
    if (index === 5) mission.collectables = [{ x: 455, y: GROUND - 90 }, { x: 760, y: GROUND - 120 }, { x: 1035, y: GROUND - 85 }];
    if (index === 7) { mission.bossStations = NPC_ROSTER.slice(0, 4).map((person, stationIndex) => ({ ...person, name: names[stationIndex], x: 260 + stationIndex * 205, challenge: { ...challenge, kind: ["RECALL", "EXPLAIN", "ANALYZE", "DESIGN"][stationIndex], title: `Witness ${stationIndex + 1} · ${modules[(stationIndex * 2) % 7]}`, prompt: [ `Define one foundational idea in ${cleanTopic} and give an example.`, `Explain a mechanism in ${cleanTopic} step by step.`, `Analyze this case in ${cleanTopic}: an expected result did not occur. What evidence would you inspect first, and why?`, `Design a solution using ${cleanTopic}. State a goal, two choices, and a trade-off.` ][stationIndex] } })); mission.enemy = { kind: "boss", name: "Crown Guardian", x: 1120, hp: 10, speed: 55, color: "#e8c77b", attacks: ["orb", "ring", "slam"] }; }
    return mission;
  });
}
let activeTopic = localStorage.getItem("realmweaver-active-topic") || "Cybersecurity";
let missions = buildCampaign(activeTopic);
const abilityCatalog = {
  doubleJump: ["Echo Step", "Double jump; cross wide gaps and dodge falling debris."],
  ironSword: ["Iron Sword", "A balanced close-range weapon. Select with 1."],
  forceGauntlet: ["Force Gauntlet", "Push and pull blocks, and interact with city mechanisms."],
  trailBow: ["Trail Bow", "A long-range weapon. Select with 2."],
  sparkCaster: ["Spark Caster", "A rapid ranged weapon. Select with 3."],
  windCloak: ["Wind Cloak", "Hold Space while falling to glide across broad gaps."],
  guardianCrest: ["Guardian Crest", "A well-timed dodge briefly protects you."],
  cloudPet: ["Companion: Pip", "At 4/8 missions, Pip follows, increases movement speed, and boosts attack reach and damage."],
  auraShield: ["Crown Aura", "At 6/8 missions, a protective aura appears randomly for 3 seconds."],
  swiftBoots: ["Swift Boots", "Run faster through the rest of the journey."],
  stoneHeart: ["Stone Heart", "Gain one extra heart and a safer checkpoint recovery."],
  phoenixMark: ["Phoenix Mark", "Once per mission, recover from a knockout at the last safe point."]
};

const palettes = {
  classic: { label: "Signal Teal", color: "#67e2d3", unlock: 0 },
  ember: { label: "Ember", color: "#ff9e72", unlock: 120 },
  ice: { label: "Ice", color: "#83bdff", unlock: 300 },
  violet: { label: "Violet", color: "#c2a1ff", unlock: 500 }
};
const hats = { none: { label: "No headwear", unlock: 0 }, cap: { label: "Traveler's cap", unlock: 125 }, plume: { label: "Feather plume", unlock: 250 }, crown: { label: "Royal crown", unlock: 750 } };
const outfits = { plain: { label: "Traveler's clothes", color: "#d6e3ef", unlock: 0 }, cloak: { label: "Wayfarer cloak", color: "#9e83d7", unlock: 125 }, armor: { label: "Guardian armor", color: "#63c9be", unlock: 375 }, royal: { label: "Royal regalia", color: "#ffd36e", unlock: 750 } };

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
const el = (id) => document.getElementById(id);
const ui = {
  menu: el("menuOverlay"), intro: el("introOverlay"), result: el("resultOverlay"), wardrobe: el("wardrobeOverlay"),
  challenge: el("dialoguePanel"), map: el("missionMap"), title: el("missionTitle"), subtitle: el("missionSubtitle"),
  eyebrow: el("missionEyebrow"), objective: el("objectiveText"), location: el("locationName"), brief: el("briefText"),
  xp: el("xpValue"), health: el("healthValue"), progress: el("campaignProgress"), progressFill: el("progressFill"),
  abilityTitle: el("abilityTitle"), abilityText: el("abilityText"), petStatus: el("petStatus"), auraStatus: el("auraStatus"),
  badges: el("missionBadges"), weapon: el("weaponLabel"), ability: el("abilityLabel"), toast: el("toast"), tip: el("hudTip")
};

function readSave() {
  try {
    const data = JSON.parse(localStorage.getItem(topicSaveKey()) || "{}");
    return { xp: Number(data.xp) || 0, completed: Math.max(0, Math.min(8, Number(data.completed) || 0)), abilities: Array.isArray(data.abilities) ? data.abilities : [],
      weapons: Array.isArray(data.weapons) ? data.weapons : [], weapon: data.weapon || "", look: { skin: data.look?.skin || "classic", hat: data.look?.hat || "none", outfit: data.look?.outfit || "plain" } };
  } catch { return { xp: 0, completed: 0, abilities: [], weapon: "", look: { skin: "classic", hat: "none", outfit: "plain" } }; }
}
const saved = readSave();
const game = {
  mode: "menu", missionIndex: Math.min(saved.completed, missions.length - 1), xp: saved.xp, completed: saved.completed,
    abilities: new Set(saved.abilities), weapons: saved.weapons || [], weapon: saved.weapon, look: saved.look, challengeDone: false, bossRound: 0, dialogueTurn: 0, dialogueNpc: null, puzzleBlockX: 660, leverOrder: 0,
  player: { x: 90, y: GROUND - 70, vx: 0, vy: 0, w: 26, h: 70, facing: 1, grounded: true, jumps: 0, health: 3, invulnerable: 0, dash: 0, attackAt: 0, animation: 0 },
  enemy: null, rocks: [], shots: [], enemyShots: [], particles: [], badges: [], collected: 0, npc: null, input: { left: false, right: false },
  lastFrame: 0, elapsed: 0, hazardClock: 0, laserX: 0, toastTimer: 0, auraTimer: 0, shieldUntil: 0, shieldNextAt: 0, introStarted: 0,
  answerHints: 0, activeChallenge: null, lastBlockedExit: 0, awardedMission: new Set()
};

function persist() {
  localStorage.setItem(topicSaveKey(), JSON.stringify({ xp: game.xp, completed: game.completed, abilities: [...game.abilities], weapons: game.weapons, weapon: game.weapon, look: game.look }));
  localStorage.setItem("realmweaver-active-topic", activeTopic);
}
function toast(message) {
  ui.toast.textContent = message; ui.toast.classList.add("show"); game.toastTimer = 2.4;
}
function setMode(mode) {
  game.mode = mode;
  ui.menu.classList.toggle("hidden", mode !== "menu");
  ui.intro.classList.toggle("hidden", mode !== "intro");
  ui.result.classList.toggle("hidden", !["missionComplete", "campaignComplete"].includes(mode));
}
function currentMission() { return missions[game.missionIndex]; }
function renderMap() {
  ui.map.innerHTML = "";
  missions.forEach((mission, index) => {
    const done = index < game.completed; const locked = index > game.completed;
    const button = document.createElement("button"); button.type = "button"; button.className = `map-mission${index === game.missionIndex ? " active" : ""}${done ? " done" : ""}${locked ? " locked" : ""}`;
    button.disabled = locked; button.setAttribute("aria-label", `Mission ${index + 1}: ${mission.title}${done ? ", complete" : locked ? ", locked" : ""}`);
    button.innerHTML = `<span class="map-number">${done ? "✓" : String(index + 1).padStart(2, "0")}</span><span><strong>${mission.title}</strong><small>${mission.module}</small></span><span class="map-state">${done ? "✦" : locked ? "⌑" : "›"}</span>`;
    button.addEventListener("click", () => loadMission(index)); ui.map.append(button);
  });
}
function renderHud() {
  const mission = currentMission();
  const palette = topicPalette();
  document.documentElement.style.setProperty("--cyan", palette.accent);
  document.documentElement.style.setProperty("--lime", palette.highlight);
  document.documentElement.style.setProperty("--gold", palette.highlight);
  ui.xp.textContent = `${game.xp} XP`; ui.health.textContent = `${game.player.health} / ${game.abilities.has("stoneHeart") ? 4 : 3}`;
  ui.progress.textContent = `${game.completed} / 8`; ui.progressFill.style.width = `${(game.completed / 8) * 100}%`;
  ui.title.textContent = mission.title; ui.subtitle.textContent = mission.subtitle; ui.eyebrow.textContent = `${activeTopic.toUpperCase()} · ${mission.layer}`;
  ui.location.textContent = mission.location; ui.brief.textContent = mission.brief;
  const active = [...game.abilities].map((id) => abilityCatalog[id]).filter(Boolean).at(-1);
  ui.abilityTitle.textContent = active ? active[0] : "No abilities yet"; ui.abilityText.textContent = active ? active[1] : "Complete a mission to earn XP and unlock an ability.";
  const pet = game.completed >= 4; const aura = game.completed >= 6;
  ui.petStatus.textContent = pet ? "✓ Pip active · movement and weapon boost" : `Companion unlocks at mission 4 · ${game.completed}/4`;
  ui.auraStatus.textContent = aura ? "✓ Aura shield active · 3-second bursts" : `Aura shield unlocks at mission 6 · ${game.completed}/6`;
  ui.petStatus.classList.toggle("unlocked", pet); ui.auraStatus.classList.toggle("unlocked", aura);
  ui.weapon.textContent = game.weapon ? game.weapon.toUpperCase() : "UNARMED";
  const ability = [...game.abilities].at(-1); ui.ability.textContent = `${game.weapon || "UNARMED"}${ability ? ` · ${abilityCatalog[ability]?.[0].toUpperCase() || ""}` : ""}`;
  ui.badges.innerHTML = missions.slice(0, game.completed).map((m, i) => `<span>${String(i + 1).padStart(2, "0")} · ${m.ability?.name || "XP"}</span>`).join("");
  ui.objective.textContent = objectiveLabel(); renderMap();
}
function objectiveLabel() {
  const mission = currentMission();
  if (game.mode === "intro") return "Opening sequence";
  if (mission.bossStations && game.bossRound < mission.bossStations.length) return `Knowledge station ${game.bossRound + 1} / ${mission.bossStations.length}`;
  if (!game.challengeDone) return mission.bossStations ? "Clear all four knowledge stations" : "Find the guide · press E";
  if (mission.puzzle && !mission.puzzle.solved) return "Push the stone block onto its plate · E";
  if (mission.bridgePuzzle && !mission.bridgePuzzle.open) return `Release counterweights in order · ${game.leverOrder}/3`;
  if (mission.switchPuzzle && !mission.switchPuzzle.open) return `Reroute the switches · ${mission.switchPuzzle.activated.filter(Boolean).length}/2`;
  if (game.enemy && game.enemy.hp > 0) return `${game.enemy.name} · ${game.enemy.hp} vitality`;
  if (mission.collectables && game.collected < mission.collectables.length) return `Find sky crystals · ${game.collected}/${mission.collectables.length}`;
  return "Reach the exit · press E";
}
function resetPlayer() {
  Object.assign(game.player, { x: 90, y: GROUND - 70, vx: 0, vy: 0, facing: 1, grounded: true, jumps: 0, health: game.abilities.has("stoneHeart") ? 4 : 3, invulnerable: 0, dash: 0, attackAt: 0, animation: 0 });
  game.rocks = []; game.shots = []; game.enemyShots = []; game.particles = []; game.hazardClock = 0; game.lastBlockedExit = 0; game.collected = 0; game.badges = []; game.phoenixUsed = false;
  const mission = currentMission();
  if (mission.collectables) game.badges = mission.collectables.map((item) => ({ ...item, collected: false }));
  game.enemy = mission.enemy ? { ...mission.enemy, y: GROUND - 58, maxHp: mission.enemy.hp, active: Boolean(game.challengeDone), lastAttack: 0, lastWeb: 0, lastLeap: 0, hurt: 0, facing: -1, telegraph: 0, webTelegraph: 0, leapTarget: null, leapStartX: null, leapTime: 0 } : null;
  game.puzzleBlockX = mission.puzzle?.blockX || 660; game.leverOrder = 0;
  if (mission.puzzle) mission.puzzle.solved = false;
  if (mission.bridgePuzzle) { mission.bridgePuzzle.activated = [false, false, false]; mission.bridgePuzzle.open = false; }
  if (mission.switchPuzzle) { mission.switchPuzzle.activated = [false, false]; mission.switchPuzzle.open = false; }
  if (mission.bossStations) { game.bossRound = 0; game.challengeDone = false; if (game.enemy) game.enemy.active = false; }
}
function loadMission(index) {
  if (index > game.completed) return;
  game.missionIndex = index; game.challengeDone = index < game.completed; game.bossRound = 0;
  resetPlayer(); game.introStarted = performance.now() / 1000; game.elapsed = 0; game.shieldUntil = 0; game.shieldNextAt = game.introStarted + 5 + Math.random() * 8;
  setMode("intro"); renderHud();
  el("introKicker").textContent = `MISSION ${String(index + 1).padStart(2, "0")} · ${currentMission().module.toUpperCase()}`;
  el("introTitle").textContent = currentMission().introTitle; el("introText").textContent = currentMission().introText;
  el("introCountdown").textContent = "5"; el("introProgress").style.width = "0%";
}
function startCampaign() { loadMission(Math.min(game.completed, missions.length - 1)); }

function normalize(text) { return String(text || "").toLowerCase().replace(/[^a-z0-9+#\s-]/g, " ").replace(/\s+/g, " ").trim(); }
function evaluateAnswer(text, challenge) {
  const answer = normalize(text);
  if (!answer) return { ok: false, note: "Add an answer or explanation first." };
  if (challenge.generic) {
    const words = answer.split(/\s+/).filter((word) => word.length > 2);
    if (words.length < 7 || answer.length < 38) return { ok: false, note: "Give the guide a little more reasoning: aim for at least a short explanation with a cause, example, or trade-off." };
    return { ok: true };
  }
  if (challenge.accept?.some((term) => answer === normalize(term) || (normalize(term).length > 6 && answer.includes(normalize(term))))) return { ok: true };
  if (challenge.groups) {
    const hits = challenge.groups.filter((group) => group.some((term) => answer.includes(normalize(term)))).length;
    if (hits >= (challenge.minGroups || challenge.groups.length)) return { ok: true };
    return { ok: false, note: `Your answer supports ${hits} of ${challenge.minGroups || challenge.groups.length} needed reasoning points.` };
  }
  return { ok: false, note: "That does not match the mission's answer guide yet. Try the hint, then explain the key idea." };
}

function challengeForCurrentNpc() {
  const mission = currentMission();
  if (mission.bossStations) return mission.bossStations[game.bossRound];
  return mission.npc ? { ...mission.npc, challenge: mission.challenge } : null;
}
function openChallenge() {
  const person = challengeForCurrentNpc();
  if (!person) return;
  if (missionBossFight()) { toast("The Crown Guardian is exposed—switch weapons, strike with J, and dodge its attacks."); return; }
  game.activeChallenge = person.challenge; game.activeNpc = person;
  game.dialogueNpc = person; game.dialogueTurn = 0;
  el("dialogueName").textContent = person.name; el("dialogueRole").textContent = person.role; el("dialoguePortrait").textContent = person.icon;
  el("dialogueText").textContent = `${person.challenge.story} ${person.challenge.prompt}`;
  el("answerInput").value = ""; el("answerInput").disabled = false; el("submitAnswer").disabled = false; el("submitAnswer").textContent = "Reply";
  el("answerInput").classList.remove("hidden"); el("hintButton").classList.remove("hidden");
  el("dialogueReply").classList.remove("hidden");
  delete el("submitAnswer").dataset.solved;
  el("hintButton").disabled = false; el("answerFeedback").textContent = ""; el("answerFeedback").className = "answer-feedback"; game.answerHints = 0;
  ui.challenge.classList.remove("hidden"); el("answerInput").focus();
}
function missionBossFight() { return Boolean(currentMission().bossStations && game.challengeDone && game.enemy?.active && game.enemy.hp > 0); }
function closeChallenge() { ui.challenge.classList.add("hidden"); game.activeChallenge = null; game.dialogueNpc = null; }
function submitChallenge() {
  const challenge = game.activeChallenge;
  if (!challenge) return;
  const result = evaluateAnswer(el("answerInput").value, challenge);
  const feedback = el("answerFeedback");
  if (!result.ok) { feedback.textContent = result.note; feedback.className = "answer-feedback bad"; return; }
  feedback.className = "answer-feedback good";
  if (game.dialogueTurn === 0) {
    game.dialogueTurn = 1;
    const rebuttal = currentMission().bossStations ? "Your reasoning has weight, but what evidence or example would persuade someone who disagrees?" : `Interesting. A traveler might object: “That explanation of ${activeTopic} sounds plausible, but how would it behave in a different situation?”`;
    el("dialogueText").textContent = `${game.dialogueNpc.name}: “${rebuttal}”`;
    el("answerFeedback").textContent = `${game.dialogueNpc.name} considers your point and raises a counterargument. Answer once more to complete the debate.`;
    el("answerInput").value = ""; el("answerInput").focus(); el("submitAnswer").textContent = "Answer the counterpoint";
    return;
  }
  feedback.textContent = challenge.success; el("dialogueText").textContent = `${game.dialogueNpc.name}: “${challenge.success}”`;
  el("answerInput").classList.add("hidden"); el("hintButton").classList.add("hidden");
  el("submitAnswer").disabled = false; el("submitAnswer").textContent = "Seal the pact →"; el("submitAnswer").dataset.solved = "true"; el("submitAnswer").focus();
}
function resolveChallenge() {
  const mission = currentMission();
  if (mission.bossStations) {
    game.bossRound += 1;
    if (game.bossRound >= mission.bossStations.length) {
      game.challengeDone = true; if (game.enemy) game.enemy.active = true;
      toast("Four witnesses agree. The Crown Guardian is vulnerable!");
    } else toast(`${mission.bossStations[game.bossRound - 1].role} station complete. Move to the next ally.`);
  } else {
    game.challengeDone = true;
    if (mission.enemy && game.enemy) {
      game.enemy.active = true;
      const combatStarted = performance.now() / 1000;
      game.enemy.lastLeap = combatStarted;
      game.enemy.lastWeb = combatStarted;
    }
    if (mission.weaponUnlock && !game.weapons.includes(mission.weaponUnlock)) { game.weapons.push(mission.weaponUnlock); game.weapon = mission.weaponUnlock; }
    persist();
    toast(mission.npc.name + " clears the way. The knowledge seal is yours—now face the city's trial!");
  }
  renderHud();
}
function nearestNpc() {
  const mission = currentMission();
  if (mission.bossStations) return mission.bossStations[Math.min(game.bossRound, mission.bossStations.length - 1)];
  return mission.npc;
}
function interact() {
  if (game.mode !== "playing") return;
  const mission = currentMission(); const player = game.player;
  if (mission.bossStations && game.bossRound >= mission.bossStations.length && game.enemy?.active) { toast("The breach boss is shielded only by its attacks now. Strike with J!"); return; }
  const npc = nearestNpc();
  if (npc && Math.abs(player.x - npc.x) < 88 && !game.challengeDone) { openChallenge(); return; }
  if (mission.puzzle && game.challengeDone && !mission.puzzle.solved && Math.abs(player.x - game.puzzleBlockX) < 105) {
    game.puzzleBlockX = Math.max(570, Math.min(820, game.puzzleBlockX + player.facing * 68));
    if (Math.abs(game.puzzleBlockX - mission.puzzle.plateX) < 66) { mission.puzzle.solved = true; toast("The counterweight settles onto the plate. A stone bridge rises!"); }
    else toast("The stone slides across the floor. Line it up with the glowing plate.");
    renderHud(); return;
  }
  if (mission.bridgePuzzle && game.challengeDone && !mission.bridgePuzzle.open) {
    const index = mission.bridgePuzzle.levers.findIndex((x) => Math.abs(player.x - x) < 32);
    if (index >= 0) { if (index === game.leverOrder) { mission.bridgePuzzle.activated[index] = true; game.leverOrder++; mission.bridgePuzzle.open = game.leverOrder === 3; toast(game.leverOrder === 3 ? "All counterweights released. The bridge unfolds!" : `Counterweight ${game.leverOrder}/3 released. Follow the glowing sequence.`); } else { game.leverOrder = 0; mission.bridgePuzzle.activated = [false, false, false]; toast("Wrong order! The levers reset. Watch their light sequence."); } renderHud(); return; }
  }
  if (mission.switchPuzzle && game.challengeDone && !mission.switchPuzzle.open) {
    const index = mission.switchPuzzle.switches.findIndex((x) => Math.abs(player.x - x) < 62);
    if (index >= 0) { mission.switchPuzzle.activated[index] = !mission.switchPuzzle.activated[index]; mission.switchPuzzle.open = mission.switchPuzzle.activated.every(Boolean); toast(mission.switchPuzzle.open ? "Both switches align. The workshop gate lifts!" : "Switch changed. Find and set the other switch."); renderHud(); return; }
  }
  if (player.x >= 1120) {
    if (!game.challengeDone) { toast("The exit is sealed. Find the mission guide and answer the knowledge check."); return; }
    if (mission.collectables && game.collected < mission.collectables.length) { toast("Collect all three access badges before leaving the spire."); return; }
    if (game.enemy && game.enemy.hp > 0) { toast(`Defeat ${game.enemy.name} first. Switch gear, attack with J, and evade its pattern.`); return; }
    if (mission.puzzle && !mission.puzzle.solved) { toast("The spike trench is still open. Move the stone block to the plate."); return; }
    if (mission.bridgePuzzle && !mission.bridgePuzzle.open) { toast("The broken span needs all three counterweights released in order."); return; }
    if (mission.switchPuzzle && !mission.switchPuzzle.open) { toast("The exit mechanism needs both workshop switches."); return; }
    completeMission(); return;
  }
  if (npc && Math.abs(player.x - npc.x) >= 88) toast(`Move closer to ${npc.name}, then press E.`);
}

function attack() {
  const p = game.player; const now = performance.now() / 1000;
  if (game.mode !== "playing" || !game.weapon || now - p.attackAt < 0.34) return;
  p.attackAt = now;
  const petBoost = game.abilities.has("cloudPet");
  const ranged = ["Trail Bow", "Spark Caster"].includes(game.weapon);
  if (ranged) {
    game.shots.push({ x: p.x + p.facing * 25, y: p.y + 37, vx: p.facing * (game.weapon === "Trail Bow" ? 760 : 620) + (p.facing * petBoost * 90), life: 1.4, color: game.weapon === "Trail Bow" ? "#ffe19a" : "#a8ee7b", damage: petBoost ? 2 : 1 });
    burst(p.x + p.facing * 26, p.y + 38, "#73e2d5", 5);
  } else {
    p.swing = 0.18;
    if (game.enemy?.active && Math.abs(p.x - game.enemy.x) < (petBoost ? 132 : 92) && Math.sign(game.enemy.x - p.x) === p.facing) damageEnemy(petBoost ? 2 : 1);
    else burst(p.x + p.facing * 36, p.y + 40, "#c2efff", 3);
  }
}
function damageEnemy(amount) {
  if (!game.enemy?.active || game.enemy.hp <= 0) return;
  game.enemy.hp = Math.max(0, game.enemy.hp - amount); game.enemy.hurt = 0.22; burst(game.enemy.x, game.enemy.y, game.enemy.color, 12);
  if (game.enemy.hp === 0) { toast(`${game.enemy.name} defeated. Reach the mission exit.`); renderHud(); }
}
function burst(x, y, color, count) {
  for (let i = 0; i < count; i++) game.particles.push({ x, y, vx: (Math.random() - .5) * 190, vy: (Math.random() - .75) * 190, life: .35 + Math.random() * .45, max: .8, color, r: 2 + Math.random() * 3 });
}
function hitPlayer(x, y, damage = 1, source = "Hit", ignoreHitCooldown = false) {
  const p = game.player;
  if ((!ignoreHitCooldown && p.invulnerable > 0) || p.dash > 0 || game.shieldUntil > performance.now() / 1000) { burst(x, y, "#9af0e4", 7); return; }
  p.health -= damage; p.invulnerable = 1.15; p.vy = -300; p.vx = p.x < x ? -175 : 175; burst(p.x, p.y + 30, "#ff7384", 8); renderHud();
  if (source !== "Hit") toast(`${source} · −${damage} heart${damage === 1 ? "" : "s"}`);
  if (p.health <= 0 && game.abilities.has("phoenixMark") && !game.phoenixUsed) { game.phoenixUsed = true; p.health = game.abilities.has("stoneHeart") ? 2 : 1; p.x = Math.max(80, p.x - 230); p.y = GROUND - 70; p.vx = 0; p.vy = 0; p.invulnerable = 2.8; renderHud(); toast("Phoenix Mark! You rise again at the last safe point."); }
  else if (p.health <= 0) {
    toast("Rebooted at the mission checkpoint. Take another route through the hazard.");
    p.health = game.abilities.has("stoneHeart") ? 4 : 3; p.x = Math.max(80, p.x - 230); p.y = GROUND - 70; p.vx = 0; p.vy = 0; p.invulnerable = 2.1;
    renderHud();
  }
}

function segmentIntersectsRect(x1, y1, x2, y2, left, top, right, bottom) {
  const dx = x2 - x1; const dy = y2 - y1; let enter = 0; let exit = 1;
  for (const [p, q] of [[-dx, x1 - left], [dx, right - x1], [-dy, y1 - top], [dy, bottom - y1]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) { if (t > exit) return false; enter = Math.max(enter, t); }
    else { if (t < enter) return false; exit = Math.min(exit, t); }
  }
  return true;
}
function projectileHitsPlayer(shot, fromX, fromY, player) {
  const radius = shot.radius || (shot.kind === "web" ? 13 : 10);
  return segmentIntersectsRect(fromX, fromY, shot.x, shot.y,
    player.x - player.w / 2 - radius, player.y + 4 - radius,
    player.x + player.w / 2 + radius, player.y + player.h - 3 + radius);
}

function completeMission() {
  const mission = currentMission(); const alreadyDone = game.missionIndex < game.completed;
  if (!alreadyDone) {
    game.xp += 125; game.completed = Math.max(game.completed, game.missionIndex + 1);
    if (mission.ability) game.abilities.add(mission.ability.id);
    if (game.completed >= 4) game.abilities.add("cloudPet");
    if (game.completed >= 6) game.abilities.add("auraShield");
    if (game.missionIndex === 4) game.abilities.add("swiftBoots");
    if (game.missionIndex === 6) game.abilities.add("stoneHeart");
    if (game.missionIndex === 7) { game.xp += 100; }
    persist();
  }
  renderHud();
  const final = game.missionIndex === missions.length - 1;
  setMode(final ? "campaignComplete" : "missionComplete");
  el("resultMark").textContent = final ? "★" : "✦";
  el("resultKicker").textContent = final ? "CAMPAIGN CLEARED" : "MISSION COMPLETE";
  el("resultTitle").textContent = final ? "The kingdom remembers." : "City restored.";
  el("resultText").textContent = final ? `You restored the lost lore of ${activeTopic}, brought the eight cities together, and overcame the Crown Guardian.` : `City ${game.missionIndex + 1} remembers ${activeTopic}. Your knowledge opened the seal; now explore your new reward and prepare for the next trial.`;
  const reward = alreadyDone ? "Replay complete · no duplicate XP" : `+${game.missionIndex === 7 ? 225 : 125} XP · ${mission.ability.name}${game.completed === 2 ? " · new hat unlocked" : ""}${game.completed === 4 ? " · Pip the companion unlocked" : ""}${game.completed === 6 ? " · 3-second aura unlocked" : ""}${game.completed === 8 ? " · Crown skin unlocked" : ""}`;
  el("rewardBanner").textContent = reward; el("nextButton").textContent = final ? "Play again" : "Next mission →";
  el("nextButton").onclick = () => final ? loadMission(0) : loadMission(game.missionIndex + 1);
}

function wardrobeOptions(select, data, selected) {
  select.innerHTML = "";
  Object.entries(data).forEach(([id, option]) => {
    const choice = document.createElement("option"); choice.value = id; choice.textContent = option.unlock > game.xp ? `${option.label} · ${option.unlock} XP` : option.label;
    choice.disabled = option.unlock > game.xp; choice.selected = id === selected; select.append(choice);
  });
}
function openWardrobe() {
  wardrobeOptions(el("skinSelect"), palettes, game.look.skin); wardrobeOptions(el("hatSelect"), hats, game.look.hat); wardrobeOptions(el("outfitSelect"), outfits, game.look.outfit);
  el("wardrobeXp").textContent = `${game.xp} XP`; el("wardrobeUnlockHint").textContent = "Mission rewards unlock new colors and gear.";
  ui.wardrobe.classList.remove("hidden"); drawAvatarPreview();
}
function saveWardrobe() {
  game.look = { skin: el("skinSelect").value, hat: el("hatSelect").value, outfit: el("outfitSelect").value }; persist(); ui.wardrobe.classList.add("hidden"); toast("Look saved. Your stickman is ready.");
}
function drawAvatarPreview() {
  const preview = el("avatarPreview").getContext("2d"); preview.clearRect(0, 0, 180, 180); drawStick(preview, 90, 142, 2.4, 0, false, game.look, false);
}

function handleKeyDown(event) {
  const key = event.key.toLowerCase();
  if (event.target instanceof HTMLElement && (event.target.matches("input, textarea, select") || event.target.isContentEditable)) return;
  if (["arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (ui.challenge.classList.contains("hidden") === false) {
    if (key === "escape") { closeChallenge(); return; }
    if (key === "e" && !event.repeat) { event.preventDefault(); if (el("submitAnswer").dataset.solved) { delete el("submitAnswer").dataset.solved; resolveChallenge(); closeChallenge(); } else submitChallenge(); return; }
    if (key === "j" && !event.repeat) attack();
    if (key === "a" || key === "arrowleft") game.input.left = true;
    if (key === "d" || key === "arrowright") game.input.right = true;
    if (key === " " && !event.repeat) jump();
    if (key === "shift" && !event.repeat) dash();
    return;
  }
  if (ui.wardrobe.classList.contains("hidden") === false) { if (key === "escape") ui.wardrobe.classList.add("hidden"); return; }
  if (game.mode === "menu" && (key === "enter" || key === " ")) { startCampaign(); return; }
  if (game.mode !== "playing") return;
  if (key === "a" || key === "arrowleft") game.input.left = true;
  if (key === "d" || key === "arrowright") game.input.right = true;
  if (key === " " && !event.repeat) { if (game.abilities.has("windCloak") && !game.player.grounded) game.input.glide = true; else jump(); }
  if (key === "e" && !event.repeat) { event.preventDefault(); interact(); }
  if (key === "j" && !event.repeat) attack();
  if (["1", "2", "3"].includes(key) && !event.repeat) selectWeapon(Number(key));
  if (key === "shift" && !event.repeat) dash();
  if (key === "c" && !event.repeat) openWardrobe();
}
function handleKeyUp(event) {
  const key = event.key.toLowerCase();
  if (key === "a" || key === "arrowleft") game.input.left = false;
  if (key === "d" || key === "arrowright") game.input.right = false;
  if (key === " ") game.input.glide = false;
}
function jump() {
  const p = game.player;
  if (p.grounded) { p.vy = -650; p.grounded = false; p.jumps = 1; }
  else if (game.abilities.has("doubleJump") && p.jumps < 2) { p.vy = -620; p.jumps = 2; burst(p.x, p.y + 60, "#b5f36c", 7); }
}
function selectWeapon(slot) {
  const choice = game.weapons[slot - 1];
  if (!choice) { toast("That weapon has not been earned yet. Clear another city's trial."); return; }
  game.weapon = choice; persist(); renderHud(); toast(`${choice} equipped · J to attack.`);
}
function cycleWeapon() {
  if (!game.weapons.length) { toast("Earn your first weapon by clearing a city's trial."); return; }
  const index = game.weapons.indexOf(game.weapon);
  const next = game.weapons[(index + 1 + game.weapons.length) % game.weapons.length];
  game.weapon = next; persist(); renderHud(); toast(`${next} equipped.`);
}
function dash() {
  const p = game.player;
  if (game.mode !== "playing" || p.dash > 0) return;
  p.dash = game.abilities.has("swiftBoots") ? .3 : .18; p.vx = p.facing * (game.abilities.has("swiftBoots") ? 900 : 620);
  p.invulnerable = Math.max(p.invulnerable, game.abilities.has("guardianCrest") ? .48 : .18); burst(p.x, p.y + 48, "#e7c77e", 7);
}
window.addEventListener("keydown", handleKeyDown);
window.addEventListener("keyup", handleKeyUp);
window.addEventListener("blur", () => { game.input.left = false; game.input.right = false; });

el("startButton").addEventListener("click", startCampaign);
el("interactButton").addEventListener("click", interact);
el("wardrobeButton").addEventListener("click", openWardrobe);
el("closeWardrobe").addEventListener("click", () => ui.wardrobe.classList.add("hidden"));
el("saveWardrobe").addEventListener("click", saveWardrobe);
el("skinSelect").addEventListener("change", drawAvatarPreview); el("hatSelect").addEventListener("change", drawAvatarPreview); el("outfitSelect").addEventListener("change", drawAvatarPreview);
el("submitAnswer").addEventListener("click", () => {
  if (el("submitAnswer").dataset.solved) { delete el("submitAnswer").dataset.solved; resolveChallenge(); closeChallenge(); }
  else submitChallenge();
});
el("answerInput").addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); submitChallenge(); } });
el("hintButton").addEventListener("click", () => { if (game.activeChallenge) { el("answerFeedback").textContent = `${game.dialogueNpc.name}: “${game.activeChallenge.hint}”`; el("answerFeedback").className = "answer-feedback"; game.answerHints++; } });
el("challengeClose").addEventListener("click", closeChallenge);
el("resetButton").addEventListener("click", () => { if (confirm(`Reset the ${activeTopic} campaign progress and XP on this browser?`)) { localStorage.removeItem(topicSaveKey()); location.reload(); } });
el("topicInput").value = activeTopic;
el("topicForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const nextTopic = el("topicInput").value.trim().slice(0, 80);
  if (!nextTopic) { toast("Enter a topic to shape your adventure."); return; }
  if (nextTopic.toLowerCase() === activeTopic.toLowerCase()) { toast(`${activeTopic} is already the active realm.`); return; }
  activeTopic = nextTopic; missions = buildCampaign(activeTopic);
  const profile = readSave(); game.completed = profile.completed; game.missionIndex = Math.min(profile.completed, missions.length - 1); game.weapon = profile.weapon; game.weapons = profile.weapons || []; game.challengeDone = false; game.bossRound = 0;
  game.abilities = new Set(profile.abilities); game.xp = profile.xp; game.look = profile.look;
  closeChallenge(); resetPlayer(); setMode("menu"); persist(); renderHud();
  toast(`The eight cities reshape around ${activeTopic}.`);
});
document.querySelectorAll("[data-control]").forEach((button) => {
  const control = button.dataset.control;
  button.addEventListener("pointerdown", (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); if (control === "left" || control === "right") game.input[control] = true; else if (control === "jump") jump(); else if (control === "attack") attack(); else if (control === "gear") cycleWeapon(); else interact(); });
  const release = () => { if (control === "left" || control === "right") game.input[control] = false; };
  button.addEventListener("pointerup", release); button.addEventListener("pointercancel", release); button.addEventListener("lostpointercapture", release);
});

const themes = {
  archive: { sky: "#132e3b", horizon: "#21495b", floor: "#172632", accent: "#69e2cb" },
  mirror: { sky: "#211c3b", horizon: "#453558", floor: "#211f32", accent: "#ca9aff" },
  vault: { sky: "#0c2d47", horizon: "#174e68", floor: "#142d41", accent: "#72d8ff" },
  metro: { sky: "#17293e", horizon: "#344961", floor: "#1c2b39", accent: "#f0c86b" },
  forge: { sky: "#102d30", horizon: "#1b5852", floor: "#1a302b", accent: "#a8f477" },
  cloud: { sky: "#31425e", horizon: "#7182a4", floor: "#374361", accent: "#f4a9d4" },
  soc: { sky: "#241d35", horizon: "#47344c", floor: "#211b2c", accent: "#ff777f" },
  core: { sky: "#1c1839", horizon: "#452353", floor: "#201d37", accent: "#e079ff" },
  forest: { sky: "#182c31", horizon: "#395448", floor: "#263b32", accent: "#a8d981" },
  ruins: { sky: "#25313a", horizon: "#6b766e", floor: "#394238", accent: "#ebcf8b" },
  mountain: { sky: "#26374b", horizon: "#78899a", floor: "#444b4d", accent: "#d6e5f2" },
  workshop: { sky: "#342a2a", horizon: "#795649", floor: "#4b3930", accent: "#f4bc75" },
  sky: { sky: "#395a78", horizon: "#93b6c7", floor: "#61797d", accent: "#fff0b2" },
  night: { sky: "#151c31", horizon: "#353b52", floor: "#252a36", accent: "#ffc878" },
  citadel: { sky: "#332c3b", horizon: "#71616b", floor: "#484048", accent: "#ffe19a" }
};
const topicHues = ["#78e7d4", "#ffd16d", "#b9a0ff", "#8acbff", "#a8ee7b", "#f3a7d1", "#ff927c", "#e8c77b"];
function topicPalette() {
  let hash = 2166136261;
  for (const char of activeTopic.toLowerCase()) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  const accent = topicHues[(hash >>> 0) % topicHues.length];
  const highlight = topicHues[((hash >>> 8) + 3) % topicHues.length];
  return { accent, highlight };
}
function themeFor(mission) {
  const base = themes[mission.scene] || themes.archive;
  const palette = topicPalette();
  return { ...base, accent: palette.accent };
}

function roundRect(context, x, y, w, h, radius, fill, stroke) {
  context.beginPath(); context.roundRect(x, y, w, h, radius);
  if (fill) { context.fillStyle = fill; context.fill(); }
  if (stroke) { context.strokeStyle = stroke; context.stroke(); }
}
function drawBackground(context, mission, time) {
  const theme = themeFor(mission);
  const gradient = context.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, theme.sky); gradient.addColorStop(.68, theme.horizon); gradient.addColorStop(1, theme.floor);
  context.fillStyle = gradient; context.fillRect(0, 0, W, H);
  const glow = context.createRadialGradient(W * .68, 190, 30, W * .68, 190, 520);
  glow.addColorStop(0, theme.accent + "35"); glow.addColorStop(1, "transparent"); context.fillStyle = glow; context.fillRect(0, 0, W, H);
  // Distant stone keeps and watchtowers define the shared kingdom world.
  for (let i = 0; i < 8; i++) {
    const width = 88 + (i % 3) * 28; const height = 105 + ((i * 47) % 145); const x = i * 178 - 25 - Math.sin(time * .12 + i) * 10;
    context.fillStyle = i % 2 ? "rgba(23,32,34,.42)" : "rgba(32,38,37,.48)"; context.fillRect(x, GROUND - height, width, height);
    context.beginPath(); context.moveTo(x - 9, GROUND - height + 2); context.lineTo(x + width / 2, GROUND - height - 45); context.lineTo(x + width + 9, GROUND - height + 2); context.closePath(); context.fill();
    for (let tower = 0; tower < 3; tower++) context.fillRect(x + 8 + tower * 28, GROUND - height - 10, 13, 12);
    context.fillStyle = "rgba(230,213,166,.16)"; context.fillRect(x + width * .42, GROUND - 62, 14, 40);
  }
  drawBackdropMotif(context, mission, time, theme);
  // floor
  const gap = mission.puzzle && !mission.puzzle.solved ? [mission.puzzle.holeX - 52, mission.puzzle.holeX + 52] : mission.bridgePuzzle && !mission.bridgePuzzle.open ? [485, 825] : null;
  context.fillStyle = "rgba(20,25,28,.92)";
  if (gap) { context.fillRect(0, GROUND, gap[0], H - GROUND); context.fillRect(gap[1], GROUND, W - gap[1], H - GROUND); }
  else context.fillRect(0, GROUND, W, H - GROUND);
  context.fillStyle = theme.accent + "70";
  if (gap) { context.fillRect(0, GROUND, gap[0], 2); context.fillRect(gap[1], GROUND, W - gap[1], 2); }
  else context.fillRect(0, GROUND, W, 2);
  mission.platforms.forEach((platform) => {
    roundRect(context, platform.x, platform.y, platform.w, 12, 5, "#15283a", "rgba(186,221,239,.27)");
    context.fillStyle = theme.accent; context.fillRect(platform.x + 10, platform.y + 1, platform.w - 20, 2);
  });
  drawExit(context, mission, time);
}
function drawBackdropMotif(context, mission, time, theme) {
  switch (mission.scene) {
    case "forest": {
      for (let i = 0; i < 13; i++) { const x = i * 112 - 30; const h = 105 + (i * 47) % 120; context.fillStyle = i % 2 ? "rgba(12,29,27,.64)" : "rgba(20,39,32,.75)"; context.fillRect(x, GROUND - h, 25 + i % 4 * 7, h); context.beginPath(); context.arc(x + 14, GROUND - h, 48 + i % 3 * 9, 0, Math.PI * 2); context.fill(); }
      break;
    }
    case "ruins": {
      for (let i = 0; i < 7; i++) { const x = 60 + i * 190; const h = 120 + (i % 3) * 56; context.fillStyle = "rgba(33,42,39,.62)"; context.fillRect(x, GROUND - h, 90, h); context.clearRect(x + 22, GROUND - h + 30, 18, 25); context.clearRect(x + 54, GROUND - h + 30, 18, 25); }
      break;
    }
    case "mountain": {
      context.fillStyle = "rgba(20,32,46,.42)"; context.beginPath(); context.moveTo(0, 420); for (let x = 0; x <= W; x += 80) context.lineTo(x, 250 + Math.abs(Math.sin(x * .013)) * 170); context.lineTo(W, GROUND); context.lineTo(0, GROUND); context.fill();
      break;
    }
    case "workshop": {
      for (let i = 0; i < 8; i++) { const x = 110 + i * 150; context.strokeStyle = "rgba(255,213,164,.2)"; context.lineWidth = 5; context.beginPath(); context.arc(x, 270 + (i % 2) * 32, 32 + i % 3 * 10, 0, Math.PI * 2); context.stroke(); context.beginPath(); context.moveTo(x - 22, 270); context.lineTo(x + 22, 270); context.moveTo(x, 248); context.lineTo(x, 292); context.stroke(); }
      break;
    }
    case "sky": {
      for (let i = 0; i < 8; i++) { const x = (i * 190 + time * (7 + i)) % (W + 220) - 100; const y = 140 + (i % 3) * 65; context.fillStyle = "rgba(255,255,255,.2)"; context.beginPath(); context.ellipse(x, y, 66, 16, 0, 0, Math.PI * 2); context.ellipse(x + 20, y - 14, 38, 23, 0, 0, Math.PI * 2); context.ellipse(x + 48, y, 40, 15, 0, 0, Math.PI * 2); context.fill(); }
      break;
    }
    case "night": {
      for (let i = 0; i < 55; i++) { context.fillStyle = i % 4 ? "rgba(255,245,211,.58)" : "rgba(255,195,123,.8)"; context.beginPath(); context.arc((i * 83) % W, (i * 43) % 260, i % 7 === 0 ? 2 : 1, 0, Math.PI * 2); context.fill(); }
      break;
    }
    case "citadel": {
      context.fillStyle = "rgba(25,26,39,.45)"; for (let i = 0; i < 6; i++) { const x = i * 225 + 35; context.fillRect(x, 190 + (i % 2) * 30, 110, 300); context.beginPath(); context.arc(x + 55, 190 + (i % 2) * 30, 55, Math.PI, 0); context.fill(); }
      break;
    }
    case "archive": {
      for (let i = 0; i < 5; i++) { const x = 80 + i * 250; roundRect(context, x, 222 + Math.sin(time + i) * 3, 145, 235, 10, "rgba(7,19,30,.48)", "rgba(138,218,218,.2)"); context.fillStyle = theme.accent + "80"; context.fillRect(x + 16, 247, 52, 3); }
      if (game.mode === "intro" && Math.sin(time * 27) > .4) { context.fillStyle = "rgba(255,106,90,.18)"; context.fillRect(0, 0, W, H); }
      break;
    }
    case "mirror": {
      context.strokeStyle = "rgba(214,192,255,.22)"; context.lineWidth = 3;
      for (let i = 0; i < 4; i++) { context.save(); context.translate(180 + i * 320, 260); context.beginPath(); context.ellipse(0, 0, 66, 127, Math.sin(time * .2 + i) * .04, 0, Math.PI * 2); context.stroke(); context.restore(); }
      for (let i = 0; i < 7; i++) { context.fillStyle = "rgba(219,143,255,.18)"; context.beginPath(); context.arc((i * 167 + time * 19) % W, 160 + Math.sin(time + i) * 45, 2, 0, Math.PI * 2); context.fill(); }
      break;
    }
    case "vault": {
      context.save(); context.translate(930, 275); for (let r = 205; r > 40; r -= 34) { context.beginPath(); context.arc(0, 0, r, 0, Math.PI * 2); context.strokeStyle = `rgba(115,218,255,${.09 + (r / 205) * .09})`; context.lineWidth = 2; context.stroke(); }
      context.rotate(time * .22); context.strokeStyle = theme.accent + "85"; context.lineWidth = 7; context.beginPath(); context.moveTo(-115, 0); context.lineTo(115, 0); context.moveTo(0, -115); context.lineTo(0, 115); context.stroke(); context.restore();
      break;
    }
    case "metro": {
      context.fillStyle = "rgba(9,18,31,.58)"; context.fillRect(0, 275, W, 230);
      for (let i = 0; i < 14; i++) { const x = (i * 105 - time * 58) % (W + 100); const px = (x + W + 100) % (W + 100) - 30; context.fillStyle = i % 2 ? "#52a7ce" : "#efcd73"; context.globalAlpha = .25; context.fillRect(px, 330 + (i % 3) * 48, 31, 3); context.globalAlpha = 1; }
      context.strokeStyle = "rgba(133,214,239,.18)"; context.lineWidth = 4; context.beginPath(); context.moveTo(0, 294); context.quadraticCurveTo(500, 210, W, 294); context.stroke();
      break;
    }
    case "cloud": {
      for (let i = 0; i < 6; i++) { const x = (i * 240 + time * (9 + i)) % (W + 250) - 140; const y = 135 + (i % 3) * 67; context.fillStyle = "rgba(240,244,255,.13)"; context.beginPath(); context.ellipse(x, y, 70, 17, 0, 0, Math.PI * 2); context.ellipse(x + 27, y - 13, 42, 28, 0, 0, Math.PI * 2); context.ellipse(x + 55, y, 47, 17, 0, 0, Math.PI * 2); context.fill(); }
      for (let i = 0; i < 7; i++) { const x = 55 + i * 190; roundRect(context, x, 300 + (i % 2) * 24, 105, 188, 10, "rgba(30,41,65,.5)", "rgba(239,202,230,.2)"); context.fillStyle = "rgba(244,169,212,.22)"; context.fillRect(x + 17, 325, 70, 4); }
      break;
    }
    case "core": {
      context.save(); context.translate(640, 280); for (let i = 0; i < 9; i++) { context.rotate(.07); context.beginPath(); context.ellipse(0, 0, 90 + i * 37, 48 + i * 19, 0, 0, Math.PI * 2); context.strokeStyle = `rgba(205,106,255,${.25 - i * .018})`; context.lineWidth = 2; context.stroke(); } context.restore();
      for (let i = 0; i < 50; i++) { const x = (i * 83 + Math.sin(time + i) * 15) % W; const y = (i * 37 + time * (15 + i % 13)) % GROUND; context.fillStyle = i % 5 === 0 ? "#ff6c8c" : "rgba(211,135,255,.38)"; context.fillRect(x, y, i % 5 === 0 ? 3 : 1, i % 5 === 0 ? 3 : 1); }
      break;
    }
  }
}
function drawExit(context, mission, time) {
  const unlocked = game.challengeDone && (!game.enemy || game.enemy.hp <= 0) && (!mission.collectables || game.collected >= mission.collectables.length) && (!mission.puzzle || mission.puzzle.solved) && (!mission.bridgePuzzle || mission.bridgePuzzle.open) && (!mission.switchPuzzle || mission.switchPuzzle.open);
  const color = unlocked ? "#a7f475" : "#f3c66d";
  context.save(); context.translate(1195, GROUND);
  context.strokeStyle = color + "aa"; context.lineWidth = 4; context.beginPath(); context.moveTo(-35, 0); context.lineTo(-35, -100); context.quadraticCurveTo(0, -158, 35, -100); context.lineTo(35, 0); context.stroke();
  context.fillStyle = color + (unlocked ? "18" : "0b"); context.fillRect(-29, -94, 58, 92);
  context.fillStyle = color; context.globalAlpha = .45 + Math.sin(time * 3) * .17; context.beginPath(); context.arc(0, -46, 10 + Math.sin(time * 2) * 2, 0, Math.PI * 2); context.fill();
  context.restore(); context.globalAlpha = 1;
}

function drawStick(context, x, footY, scale, time, walking, look, equipped) {
  const palette = palettes[look?.skin || "classic"] || palettes.classic;
  const outfit = outfits[look?.outfit || "plain"] || outfits.plain;
  const swing = walking ? Math.sin(time * 13) * 12 : Math.sin(time * 2) * 2;
  context.save(); context.translate(x, footY); context.scale(scale, scale); context.lineCap = "round"; context.lineJoin = "round";
  // cape/outfit accessory
  if (look?.outfit === "cloak" || look?.outfit === "armor") {
    context.fillStyle = outfit.color; context.globalAlpha = .86; context.beginPath(); context.moveTo(-5, -51); context.lineTo(-20, -16); context.lineTo(-7, -19); context.lineTo(2, -44); context.closePath(); context.fill(); context.globalAlpha = 1;
  }
  context.strokeStyle = outfit.color; context.lineWidth = 4;
  context.beginPath(); context.moveTo(-4, -22); context.lineTo(-8 + swing, -2); context.moveTo(-4, -22); context.lineTo(6 - swing, -2); context.stroke();
  context.strokeStyle = palette.color; context.lineWidth = 4.3;
  context.beginPath(); context.moveTo(0, -55); context.lineTo(0, -24); context.stroke();
  context.beginPath(); context.moveTo(0, -49); context.lineTo(-12 - swing * .3, -34); context.moveTo(0, -49); context.lineTo(12 + swing * .3, -35); context.stroke();
  context.fillStyle = palette.color; context.beginPath(); context.arc(0, -66, 10, 0, Math.PI * 2); context.fill();
  context.strokeStyle = "#112232"; context.lineWidth = 2; context.beginPath(); context.arc(0, -66, 10, 0, Math.PI * 2); context.stroke();
  context.fillStyle = "#102333"; context.beginPath(); context.arc(3, -67, 1.1, 0, Math.PI * 2); context.fill();
  if (look?.hat === "cap") { context.fillStyle = "#ffd36e"; context.beginPath(); context.arc(0, -72, 8, Math.PI, Math.PI * 2); context.fill(); context.fillRect(0, -72, 11, 2); }
  if (look?.hat === "plume") { context.fillStyle = "#f2a87e"; context.beginPath(); context.ellipse(3, -78, 4, 13, -.35, 0, Math.PI * 2); context.fill(); context.fillStyle = "#caa96a"; context.fillRect(-9, -72, 18, 3); }
  if (look?.hat === "visor") { context.fillStyle = "#a8f47a"; context.fillRect(-10, -70, 20, 4); context.fillStyle = "rgba(110,252,229,.45)"; context.fillRect(-8, -66, 16, 2); }
  if (look?.hat === "crown") { context.fillStyle = "#ffd36e"; context.beginPath(); context.moveTo(-8, -72); context.lineTo(-7, -81); context.lineTo(-2, -75); context.lineTo(2, -83); context.lineTo(7, -75); context.lineTo(8, -72); context.closePath(); context.fill(); }
  if (equipped === "Trail Bow") { context.strokeStyle = "#b87b42"; context.lineWidth = 3; context.beginPath(); context.arc(21, -37, 14, -1.2, 1.2); context.stroke(); context.strokeStyle = "#f3e7ce"; context.lineWidth = 1; context.beginPath(); context.moveTo(25, -50); context.lineTo(25, -24); context.stroke(); }
  else if (equipped === "Spark Caster") { context.strokeStyle = "#c99d5d"; context.lineWidth = 6; context.beginPath(); context.moveTo(13, -35); context.lineTo(29, -43); context.stroke(); context.fillStyle = "#fff0a8"; context.beginPath(); context.arc(30, -43, 3, 0, Math.PI * 2); context.fill(); }
  else if (equipped) { context.strokeStyle = "#c9efff"; context.lineWidth = 3; context.beginPath(); context.moveTo(14, -35); context.lineTo(25, -53); context.stroke(); context.strokeStyle = "#f6d17c"; context.lineWidth = 4; context.beginPath(); context.moveTo(10, -32); context.lineTo(17, -39); context.stroke(); }
  context.restore();
}

function drawPlayer(context, time) {
  const p = game.player;
  context.save(); if (p.invulnerable > 0 && Math.floor(time * 14) % 2) context.globalAlpha = .45;
  drawStick(context, p.x, p.y + p.h, 1, time + p.animation, Math.abs(p.vx) > 40, game.look, game.weapon); context.restore();
  if (p.swing > 0) { context.save(); context.translate(p.x + p.facing * 36, p.y + 38); context.strokeStyle = "rgba(180,245,255,.9)"; context.lineWidth = 4; context.beginPath(); context.arc(0, 0, 24, -1.1, 1.1); context.stroke(); context.restore(); }
  if (game.completed >= 4) drawPet(context, p.x - 42 + Math.sin(time * 2) * 5, p.y + p.h - 8, time);
  if (game.shieldUntil > time) { context.strokeStyle = "rgba(127,236,227,.75)"; context.lineWidth = 3; context.beginPath(); context.ellipse(p.x, p.y + 34, 32, 48, 0, 0, Math.PI * 2); context.stroke(); context.fillStyle = "rgba(97,226,208,.08)"; context.fill(); }
}
function drawPet(context, x, foot, time) {
  const bob = Math.sin(time * 5) * 3;
  context.fillStyle = "#b8ef79"; context.beginPath(); context.ellipse(x, foot - 14 + bob, 16, 12, 0, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.moveTo(x - 10, foot - 23 + bob); context.lineTo(x - 14, foot - 35 + bob); context.lineTo(x - 5, foot - 27 + bob); context.moveTo(x + 7, foot - 25 + bob); context.lineTo(x + 13, foot - 36 + bob); context.lineTo(x + 13, foot - 21 + bob); context.fill();
  context.fillStyle = "#163228"; context.beginPath(); context.arc(x + 5, foot - 15 + bob, 1.5, 0, Math.PI * 2); context.fill();
  context.strokeStyle = "#b8ef79"; context.lineWidth = 3; context.beginPath(); context.moveTo(x - 10, foot - 4 + bob); context.lineTo(x - 14, foot + 1 + bob); context.moveTo(x + 8, foot - 4 + bob); context.lineTo(x + 12, foot + 1 + bob); context.stroke();
}

function drawNpc(context, npc, time, active) {
  drawStick(context, npc.x, GROUND, .9, time, false, { skin: "ice", hat: "none", outfit: "plain" }, false);
  context.fillStyle = npc.color; context.beginPath(); context.arc(npc.x, GROUND - 67, 9, 0, Math.PI * 2); context.fill();
  context.fillStyle = "#071421"; context.font = "bold 9px Manrope, sans-serif"; context.textAlign = "center"; context.fillText(npc.icon, npc.x, GROUND - 64);
  context.textAlign = "center"; context.font = "10px Manrope, sans-serif"; context.fillStyle = "#e7f1fa"; context.fillText(npc.name, npc.x, GROUND + 22);
  context.font = "8px 'DM Mono',monospace"; context.fillStyle = "#91a9bf"; context.fillText(npc.role, npc.x, GROUND + 36);
  if (active) {
    context.fillStyle = "rgba(97,226,208,.85)"; context.beginPath(); context.roundRect(npc.x - 13, GROUND - 105 + Math.sin(time * 4) * 3, 26, 19, 6); context.fill();
    context.fillStyle = "#09202a"; context.font = "bold 10px 'DM Mono',monospace"; context.fillText("E", npc.x, GROUND - 92 + Math.sin(time * 4) * 3);
  }
}
function drawEnemy(context, enemy, time) {
  if (!enemy || !enemy.active || enemy.hp <= 0) return;
  const x = enemy.x; const y = enemy.kind === "boss" ? GROUND - 145 : (enemy.y || GROUND - 63);
  context.save();
  if (enemy.hurt > 0 && Math.floor(time * 25) % 2) context.globalAlpha = .35;
  if (enemy.kind === "spider") {
    context.strokeStyle = enemy.color; context.lineWidth = 6; context.lineCap = "round";
    for (let i = 0; i < 4; i++) { const wave = Math.sin(time * 9 + i) * 10; const dx = 31 + i * 6; context.beginPath(); context.moveTo(x - 6, y + 22); context.lineTo(x - dx, y + 5 + wave); context.lineTo(x - dx - 16, y + 26 + wave); context.moveTo(x + 6, y + 22); context.lineTo(x + dx, y + 5 - wave); context.lineTo(x + dx + 16, y + 26 - wave); context.stroke(); }
    context.fillStyle = enemy.color; context.beginPath(); context.ellipse(x, y + 22, 35, 24, 0, 0, Math.PI * 2); context.fill(); context.beginPath(); context.arc(x + enemy.facing * 23, y + 15, 19, 0, Math.PI * 2); context.fill();
    context.fillStyle = "#fff2e6"; for (let i = 0; i < 3; i++) { context.beginPath(); context.arc(x + enemy.facing * (15 + i * 7), y + 11, 3, 0, Math.PI * 2); context.fill(); }
    context.fillStyle = "#20213a"; context.beginPath(); context.arc(x + enemy.facing * 15, y + 11, 1.4, 0, Math.PI * 2); context.fill();
    if (enemy.leapTarget !== null && (enemy.telegraph > 0 || enemy.leapTime > 0)) { context.save(); context.globalAlpha = .75; context.strokeStyle = "#ff554d"; context.lineWidth = 4; context.setLineDash([9, 6]); context.beginPath(); context.ellipse(enemy.leapTarget, GROUND - 3, 58, 16, 0, 0, Math.PI * 2); context.stroke(); context.setLineDash([]); context.restore(); }
    if (enemy.webTelegraph > 0 && enemy.webAimX !== undefined) { context.save(); context.globalAlpha = .35 + .45 * (1 - enemy.webTelegraph / .55); context.strokeStyle = "#f3dac1"; context.fillStyle = "#fff0d6"; context.lineWidth = 2; context.setLineDash([7, 7]); context.beginPath(); context.moveTo(x + enemy.facing * 34, y + 30); context.lineTo(enemy.webAimX, enemy.webAimY); context.stroke(); context.setLineDash([]); context.beginPath(); context.arc(enemy.webAimX, enemy.webAimY, 8, 0, Math.PI * 2); context.fill(); context.restore(); }
  } else if (enemy.kind === "boss") {
    context.translate(x, y);
    const pulse = 1 + Math.sin(time * 3) * .05; context.scale(pulse, pulse);
    context.strokeStyle = "rgba(236,121,255,.55)"; context.lineWidth = 5; for (let i = 0; i < 3; i++) { context.beginPath(); context.ellipse(0, 29, 62 + i * 13, 27 + i * 8, time * .3 + i * .7, 0, Math.PI * 2); context.stroke(); }
    const glow = context.createRadialGradient(0, 7, 5, 0, 7, 64); glow.addColorStop(0, "#ff83b2"); glow.addColorStop(1, "#6b2d9d"); context.fillStyle = glow; context.beginPath(); context.arc(0, 10, 54, 0, Math.PI * 2); context.fill();
    context.fillStyle = "#fff0fa"; context.beginPath(); context.arc(18, 1, 7, 0, Math.PI * 2); context.arc(-18, 1, 7, 0, Math.PI * 2); context.fill();
    context.fillStyle = "#39204e"; context.beginPath(); context.arc(18, 1, 3, 0, Math.PI * 2); context.arc(-18, 1, 3, 0, Math.PI * 2); context.fill();
  } else {
    context.fillStyle = enemy.color; context.beginPath(); context.arc(x, y + 25, enemy.kind === "sentinel" ? 30 : 26, 0, Math.PI * 2); context.fill();
    context.strokeStyle = "rgba(238,248,255,.8)"; context.lineWidth = 3; context.beginPath(); context.moveTo(x - 16, y + 8); context.lineTo(x - 29, y - 5 + Math.sin(time * 4) * 5); context.moveTo(x + 16, y + 8); context.lineTo(x + 29, y - 5 - Math.sin(time * 4) * 5); context.stroke();
    context.fillStyle = "#142232"; context.fillRect(x - 10, y + 20, 5, 4); context.fillRect(x + 5, y + 20, 5, 4);
  }
  context.restore();
  const barW = enemy.kind === "boss" ? 140 : 88; const bx = x - barW / 2; const by = enemy.kind === "boss" ? y - 82 : y - 32;
  roundRect(context, bx, by, barW, 7, 4, "rgba(3,8,16,.75)"); roundRect(context, bx, by, barW * (enemy.hp / enemy.maxHp), 7, 4, enemy.kind === "boss" ? "#f179f1" : "#ff7987");
  context.fillStyle = "#f0eaf5"; context.textAlign = "center"; context.font = "9px 'DM Mono',monospace"; context.fillText(`${enemy.name} · ${enemy.hp}/${enemy.maxHp}`, x, by - 6);
}
function drawMissionObjects(context, time) {
  const mission = currentMission(); const npc = nearestNpc();
  if (mission.puzzle) {
    const solved = mission.puzzle.solved;
    context.fillStyle = solved ? "rgba(98,210,165,.18)" : "rgba(244,95,94,.24)"; context.fillRect(mission.puzzle.holeX - 52, GROUND - 5, 105, 32);
    context.fillStyle = "#b9aa91"; context.fillRect(game.puzzleBlockX - 34, GROUND - 54, 68, 49); context.strokeStyle = "#e2cf9f"; context.lineWidth = 3; context.strokeRect(game.puzzleBlockX - 34, GROUND - 54, 68, 49);
    context.fillStyle = "#f6d67c"; context.beginPath(); context.ellipse(mission.puzzle.plateX, GROUND - 4, 37, 8, 0, 0, Math.PI * 2); context.fill(); context.fillStyle = "#f8e8b5"; context.font = "9px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText("PRESSURE PLATE", mission.puzzle.plateX, GROUND - 68);
    if (solved) { context.strokeStyle = "#a9e1b1"; context.lineWidth = 7; context.beginPath(); context.moveTo(mission.puzzle.holeX - 55, GROUND - 8); context.lineTo(mission.puzzle.holeX + 60, GROUND - 8); context.stroke(); }
  }
  if (mission.bridgePuzzle) mission.bridgePuzzle.levers.forEach((x, index) => { const on = mission.bridgePuzzle.activated[index]; context.fillStyle = on ? "#a5dca4" : index === game.leverOrder ? "#f5d486" : "#aa9b83"; context.fillRect(x - 16, GROUND - 66, 32, 62); context.save(); context.translate(x, GROUND - 66); context.rotate(on ? -.8 : .45); context.fillRect(-4, -23, 8, 29); context.restore(); context.fillStyle = "#f4e9ce"; context.font = "9px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText(String(index + 1), x, GROUND - 79); });
  if (mission.switchPuzzle) mission.switchPuzzle.switches.forEach((x, index) => { const on = mission.switchPuzzle.activated[index]; context.fillStyle = on ? "#a8d981" : "#b48b68"; context.fillRect(x - 22, GROUND - 80, 44, 65); context.fillStyle = on ? "#f6e5b2" : "#342c2a"; context.fillRect(x - 8, GROUND - (on ? 64 : 44), 16, 24); context.fillStyle = "#fff0cf"; context.font = "8px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText(`SWITCH ${index + 1}`, x, GROUND - 90); });
  if (mission.bossStations) {
    mission.bossStations.forEach((station, index) => drawNpc(context, station, time, index === game.bossRound && !game.challengeDone));
  } else if (mission.npc) drawNpc(context, mission.npc, time, !game.challengeDone);
  if (mission.collectables) {
    game.badges.forEach((badge) => { if (badge.collected) return; const glow = .45 + Math.sin(time * 5 + badge.x) * .15; context.save(); context.shadowColor = "#ffcfee"; context.shadowBlur = 18; context.fillStyle = `rgba(255,195,232,${glow + .3})`; context.beginPath(); context.arc(badge.x, badge.y + Math.sin(time * 3 + badge.x) * 5, 10, 0, Math.PI * 2); context.fill(); context.fillStyle = "#21314b"; context.font = "bold 8px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText("ID", badge.x, badge.y + 3); context.restore(); });
  }
  if (mission.hazards === "laser") {
    const x = game.laserX; context.fillStyle = "rgba(255,210,109,.17)"; context.fillRect(x - 35, 165, 70, GROUND - 165); context.fillStyle = "#ffd66d"; context.shadowColor = "#ffcf60"; context.shadowBlur = 22; context.fillRect(x - 3, 145, 6, GROUND - 145); context.shadowBlur = 0;
    context.fillStyle = "#ffe9ab"; context.font = "9px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText("PACKET SWEEP", x, 133);
    if (game.abilities.has("keyPulse")) { context.fillStyle = "#8ce9ff"; context.font = "8px 'DM Mono',monospace"; context.fillText("KEY-SENSE · SWEEP TRACKED", 640, 164); }
  }
  if (mission.hazards === "fire") {
    [365, 650, 920].forEach((x, i) => { const active = Math.sin(time * 2.7 + i * 1.4) > -.25; context.fillStyle = active ? "rgba(255,88,73,.18)" : "rgba(255,88,73,.05)"; context.fillRect(x - 49, GROUND - 43, 98, 42); if (active) { context.fillStyle = "#ff775f"; for (let j = 0; j < 5; j++) { const h = 17 + Math.sin(time * 14 + j * 2 + i) * 8; context.beginPath(); context.moveTo(x - 40 + j * 18, GROUND); context.quadraticCurveTo(x - 37 + j * 18, GROUND - h, x - 31 + j * 18, GROUND - 5); context.fill(); } } if (game.abilities.has("roleLens")) { context.fillStyle = active ? "#ffaba0" : "#b5f36c"; context.font = "8px 'DM Mono',monospace"; context.textAlign = "center"; context.fillText(active ? "HOT" : "SAFE WINDOW", x, GROUND - 52); } });
  }
  if (mission.hazards === "barriers") {
    [560, 840].forEach((x, i) => { const active = Math.sin(time * 2.1 + i * 2) > -.15; context.fillStyle = active ? "rgba(245,143,204,.22)" : "rgba(245,143,204,.06)"; context.fillRect(x - 25, GROUND - 55, 50, 53); context.fillStyle = active ? "#f5a3ce" : "#78647e"; context.fillRect(x - 22, GROUND - 50, 44, 3); });
  }
  if (mission.hazards === "rocks" || mission.hazards === "cipher" || mission.hazards === "code") {
    game.rocks.forEach((rock) => { if (rock.kind === "data" && mission.hazards === "code" && game.abilities.has("routeSense")) { context.save(); context.setLineDash([4, 5]); context.strokeStyle = "rgba(181,243,108,.7)"; context.beginPath(); context.ellipse(rock.x, GROUND - 4, 21, 6, 0, 0, Math.PI * 2); context.stroke(); context.setLineDash([]); context.restore(); } context.save(); context.translate(rock.x, rock.y); context.rotate(rock.rotation); context.fillStyle = rock.color; context.beginPath(); if (rock.kind === "rock") { context.moveTo(-rock.size, -rock.size * .4); context.lineTo(-rock.size * .35, -rock.size); context.lineTo(rock.size, -rock.size * .65); context.lineTo(rock.size * .65, rock.size); context.lineTo(-rock.size * .8, rock.size * .65); context.closePath(); } else { context.rect(-rock.size * .65, -rock.size * .65, rock.size * 1.3, rock.size * 1.3); } context.fill(); context.restore(); });
  }
  game.shots.forEach((shot) => { context.fillStyle = shot.color; context.shadowColor = shot.color; context.shadowBlur = 18; context.beginPath(); context.ellipse(shot.x, shot.y, 11, 5, 0, 0, Math.PI * 2); context.fill(); context.shadowBlur = 0; });
  game.particles.forEach((particle) => { context.globalAlpha = Math.max(0, particle.life / particle.max); context.fillStyle = particle.color; context.beginPath(); context.arc(particle.x, particle.y, particle.r, 0, Math.PI * 2); context.fill(); context.globalAlpha = 1; });
  drawEnemy(context, game.enemy, time);
  game.enemyShots.forEach((shot) => {
    context.save(); context.strokeStyle = shot.color || "#f6a77a"; context.fillStyle = shot.color || "#f6a77a"; context.shadowColor = shot.color || "#f6a77a"; context.shadowBlur = 14;
    if (shot.kind === "web") { context.lineWidth = 4; context.beginPath(); context.moveTo(shot.x - 8, shot.y - 7); context.lineTo(shot.x + 8, shot.y + 7); context.moveTo(shot.x + 8, shot.y - 7); context.lineTo(shot.x - 8, shot.y + 7); context.stroke(); context.beginPath(); context.arc(shot.x, shot.y, 12, 0, Math.PI * 2); context.stroke(); }
    else { context.beginPath(); context.arc(shot.x, shot.y, shot.kind === "orb" ? 11 : 7, 0, Math.PI * 2); context.fill(); }
    context.restore();
  });
}

function update(dt, time) {
  game.elapsed += dt;
  if (game.toastTimer > 0) { game.toastTimer -= dt; if (game.toastTimer <= 0) ui.toast.classList.remove("show"); }
  if (game.mode === "intro") {
    const progress = Math.min(1, (time - game.introStarted) / 5.4); el("introProgress").style.width = `${progress * 100}%`; el("introCountdown").textContent = String(Math.max(0, Math.ceil(5.4 - (time - game.introStarted))));
    game.player.x = 90 + Math.min(1, progress * 2) * 24; game.player.animation += dt;
    if (progress >= 1) { setMode("playing"); toast("Opening scene complete. Find the guide and press E."); }
    return;
  }
  if (game.mode !== "playing" || !ui.wardrobe.classList.contains("hidden")) return;
  const p = game.player; const mission = currentMission(); p.animation += dt; p.invulnerable = Math.max(0, p.invulnerable - dt); p.swing = Math.max(0, (p.swing || 0) - dt); p.dash = Math.max(0, p.dash - dt);
  const speed = (game.completed >= 4 ? 290 : 250) + (game.abilities.has("swiftBoots") ? 85 : 0);
  if (p.dash > 0) p.x += p.vx * dt;
  else {
    p.vx = game.input.left === game.input.right ? 0 : game.input.left ? -speed : speed;
    if (p.vx) p.facing = Math.sign(p.vx);
    p.x += p.vx * dt;
  }
  p.x = Math.max(32, Math.min(W - 35, p.x));
  const oldBottom = p.y + p.h; p.vy += (game.abilities.has("windCloak") && p.vy > 0 && game.input.glide ? 620 : 1600) * dt; p.y += p.vy * dt; p.grounded = false;
  const overBridgeGap = mission.bridgePuzzle && !mission.bridgePuzzle.open && p.x > 485 && p.x < 825;
  const overSpikeGap = mission.puzzle && !mission.puzzle.solved && p.x > 815 && p.x < 895;
  if (p.y + p.h >= GROUND && !overBridgeGap && !overSpikeGap) { p.y = GROUND - p.h; p.vy = 0; p.grounded = true; p.jumps = 0; }
  if (p.y > H + 40) { p.x = 120; p.y = GROUND - p.h; p.vy = 0; hitPlayer(p.x, GROUND - 10); p.invulnerable = 2; }
  if (mission.puzzle && game.challengeDone && !mission.puzzle.solved && Math.abs(p.x - game.puzzleBlockX) < 39 && p.y + p.h >= GROUND - 5 && p.vx) game.puzzleBlockX = Math.max(570, Math.min(830, game.puzzleBlockX + Math.sign(p.vx) * 95 * dt));
  for (const platform of mission.platforms) {
    if (oldBottom <= platform.y + 5 && p.y + p.h >= platform.y && p.x > platform.x - 15 && p.x < platform.x + platform.w + 15 && p.vy >= 0) {
      p.y = platform.y - p.h; p.vy = 0; p.grounded = true; p.jumps = 0;
    }
  }

  game.hazardClock += dt;
  const hazardIntervals = { rocks: 1.35, cipher: 1.65, code: 1.4 };
  const interval = hazardIntervals[mission.hazards];
  if (interval && game.hazardClock >= interval) {
    game.hazardClock = 0;
    game.rocks.push({ x: 100 + Math.random() * 1060, y: -24, vy: 250 + Math.random() * 140, size: 12 + Math.random() * 9,
      kind: mission.hazards === "rocks" ? "rock" : "data", color: mission.hazards === "rocks" ? "#897f76" : mission.hazards === "cipher" ? "#66d9ff" : "#8bea72", rotation: Math.random() * 3, vx: (Math.random() - .5) * 24 });
  }
  for (const rock of game.rocks) {
    rock.y += rock.vy * dt; rock.x += rock.vx * dt; rock.rotation += dt * .8;
    if (Math.abs(rock.x - p.x) < rock.size + 15 && Math.abs(rock.y - (p.y + 42)) < rock.size + 24) { rock.y = H + 100; hitPlayer(rock.x, rock.y); }
  }
  game.rocks = game.rocks.filter((rock) => rock.y < H + 40);

  if (mission.hazards === "laser") {
    game.laserX = 120 + ((time * 190) % 1040);
    if (game.laserX > p.x - 22 && game.laserX < p.x + 22 && p.y + p.h > GROUND - 78) hitPlayer(game.laserX, GROUND - 30);
  }
  if (mission.hazards === "barriers") {
    [560, 840].forEach((x, i) => { const active = Math.sin(time * 2.1 + i * 2) > -.15; if (active && Math.abs(p.x - x) < 36 && p.y + p.h > GROUND - 57) hitPlayer(x, GROUND - 20); });
  }
  if (mission.hazards === "fire") {
    [365, 650, 920].forEach((x, i) => { const active = Math.sin(time * 2.7 + i * 1.4) > -.25; if (active && Math.abs(p.x - x) < 45 && p.y + p.h > GROUND - 44) hitPlayer(x, GROUND - 15); });
  }

  if (mission.collectables) {
    game.badges.forEach((badge) => { if (!badge.collected && Math.abs(badge.x - p.x) < 26 && Math.abs(badge.y - (p.y + 38)) < 65) { badge.collected = true; game.collected++; toast(`Access badge ${game.collected}/3 collected.`); } });
  }
  game.shots.forEach((shot) => {
    shot.x += shot.vx * dt; shot.life -= dt;
    if (game.enemy?.active && game.enemy.hp > 0 && Math.abs(shot.x - game.enemy.x) < 32 && Math.abs(shot.y - (GROUND - 45)) < 88) { shot.life = 0; damageEnemy(shot.damage || 1); }
  });
  game.shots = game.shots.filter((shot) => shot.life > 0 && shot.x > 0 && shot.x < W);
  game.particles.forEach((part) => { part.x += part.vx * dt; part.y += part.vy * dt; part.vy += 250 * dt; part.life -= dt; });
  game.particles = game.particles.filter((part) => part.life > 0);

  if (game.enemy?.active && game.enemy.hp > 0) {
    const enemy = game.enemy; enemy.hurt = Math.max(0, enemy.hurt - dt); enemy.telegraph = Math.max(0, enemy.telegraph - dt);
    if (enemy.kind === "boss") {
      enemy.x += Math.sin(time * .9) * 25 * dt;
      if (time - enemy.lastAttack > 1.8) { enemy.lastAttack = time; const angle = Math.atan2(p.y + 34 - (GROUND - 145), p.x - enemy.x); game.enemyShots.push({ x: enemy.x, y: GROUND - 130, vx: Math.cos(angle) * 260, vy: Math.sin(angle) * 260, life: 4, kind: "orb", color: enemy.color }); }
      if (enemy.hp < enemy.maxHp / 2 && time - enemy.lastAttack > .8) { enemy.lastAttack = time; for (let i = -1; i <= 1; i++) game.enemyShots.push({ x: enemy.x, y: GROUND - 100, vx: i * 135 - 250, vy: 85, life: 3, kind: "orb", color: "#f4d58d" }); }
    } else {
      const distance = p.x - enemy.x;
      if (enemy.kind === "spider") {
        enemy.facing = distance === 0 ? enemy.facing : Math.sign(distance);
        if (enemy.webTelegraph > 0) {
          enemy.webTelegraph = Math.max(0, enemy.webTelegraph - dt);
          if (enemy.webTelegraph === 0 && enemy.webAimX !== undefined) {
            const startX = enemy.x + enemy.facing * 34; const startY = enemy.y + 30;
            const dx = enemy.webAimX - startX; const dy = enemy.webAimY - startY; const magnitude = Math.hypot(dx, dy) || 1; const speed = 440;
            game.enemyShots.push({ x: startX, y: startY, vx: dx / magnitude * speed, vy: dy / magnitude * speed, life: 2.8, kind: "web", color: "#f3dac1", radius: 13 });
            delete enemy.webAimX; delete enemy.webAimY;
          }
        }
        if (enemy.leapTime > 0) {
          enemy.leapTime = Math.max(0, enemy.leapTime - dt);
          const progress = 1 - enemy.leapTime / .72; const eased = progress * progress * (3 - 2 * progress);
          enemy.x = enemy.leapStartX + (enemy.leapTarget - enemy.leapStartX) * eased;
          enemy.y = GROUND - 58 - Math.sin(progress * Math.PI) * 145;
          if (enemy.leapTime === 0) {
            const landingX = enemy.leapTarget; enemy.x = landingX; enemy.y = GROUND - 58; enemy.leapTarget = null; enemy.leapStartX = null;
            const playerInLandingZone = Math.abs(p.x - landingX) < 68 && p.y + p.h > GROUND - 52;
            burst(landingX, GROUND - 8, "#ff554d", 16);
            if (playerInLandingZone) hitPlayer(landingX, GROUND - 8, 2, "Spider leap", true);
          }
        }
        else {
          enemy.y = GROUND - 58;
          if (Math.abs(distance) > 110) { enemy.x += Math.sign(distance) * enemy.speed * dt; enemy.facing = Math.sign(distance); }
          if (enemy.telegraph <= 0 && time - enemy.lastLeap > 3.1) { enemy.lastLeap = time; enemy.telegraph = .9; enemy.leapTarget = Math.max(110, Math.min(1110, p.x)); toast("The Webwood Stalker marks a leap! Move away from the red landing ring!"); }
          if (enemy.telegraph <= 0 && enemy.leapTarget !== null && time - enemy.lastLeap >= .9) { enemy.leapStartX = enemy.x; enemy.leapTime = .72; }
          if (enemy.webTelegraph === 0 && time - enemy.lastWeb > 2.1 && Math.abs(distance) > 140) {
            enemy.lastWeb = time; enemy.webTelegraph = .55; enemy.webAimX = p.x; enemy.webAimY = p.y + p.h * .52;
            toast("The Webwood Stalker winds up a web shot! Move or jump to evade.");
          }
        }
      } else {
        if (Math.abs(distance) > 120) { enemy.x += Math.sign(distance) * enemy.speed * dt; enemy.facing = Math.sign(distance); }
        if (time - enemy.lastAttack > (enemy.kind === "sentinel" ? 2.15 : 2.65)) { enemy.lastAttack = time; const angle = Math.atan2(p.y + 34 - (GROUND - 56), p.x - enemy.x); game.enemyShots.push({ x: enemy.x, y: GROUND - 56, vx: Math.cos(angle) * 230, vy: Math.sin(angle) * 220, life: 3.5, kind: "orb", color: enemy.color }); }
      }
      enemy.x = enemy.kind === "spider" ? Math.max(75, Math.min(1200, enemy.x)) : Math.max(620, Math.min(1120, enemy.x));
      if (!(enemy.kind === "spider" && enemy.leapTime > 0) && Math.abs(distance) < 48 && Math.abs((p.y + p.h) - GROUND) < 6) hitPlayer(enemy.x, GROUND - 30);
    }
  }
  game.enemyShots.forEach((shot) => { const fromX = shot.x; const fromY = shot.y; shot.x += shot.vx * dt; shot.y += shot.vy * dt; shot.life -= dt; if (projectileHitsPlayer(shot, fromX, fromY, p)) { shot.life = 0; hitPlayer(shot.x, shot.y, shot.damage || 1, shot.kind === "web" ? "Web shot" : "Enemy projectile"); } });
  game.enemyShots = game.enemyShots.filter((shot) => shot.life > 0 && shot.x > 0 && shot.x < W && shot.y > 0 && shot.y < H);

  if (game.completed >= 6 && time > game.shieldNextAt) {
    if (game.shieldUntil <= time) { game.shieldUntil = time + 3; game.shieldNextAt = time + 12 + Math.random() * 8; toast("Crown Aura! Three seconds of protection."); }
  }
  if (Math.floor(time * 4) !== Math.floor((time - dt) * 4)) ui.objective.textContent = objectiveLabel();
}

function drawCutscene(context, mission, time) {
  const progress = Math.min(1, (time - game.introStarted) / 5.4); const ease = progress * progress * (3 - 2 * progress);
  const shake = mission.scene === "archive" ? Math.sin(time * 29) * (1 - progress) * 11 : Math.sin(time * 14) * (1 - progress) * 3;
  context.save(); context.translate(shake, shake * .35); context.fillStyle = `rgba(15,18,22,${.08 + progress * .2})`; context.fillRect(0, 0, W, H);
  switch (mission.scene) {
    case "archive":
      context.strokeStyle = `rgba(255,213,142,${.3 + Math.sin(time * 16) * .15})`; context.lineWidth = 4; context.beginPath(); context.moveTo(185, 0); context.lineTo(205, 55); context.lineTo(177, 93); context.lineTo(221, 138); context.stroke();
      for (let i = 0; i < 5; i++) { const y = ((time * 125 + i * 170) % (H + 60)) - 30; context.fillStyle = "#958675"; context.beginPath(); context.moveTo(300 + i * 185, y); context.lineTo(321 + i * 185, y + 8); context.lineTo(313 + i * 185, y + 28); context.closePath(); context.fill(); } break;
    case "forest": {
      const scale = Math.min(1, progress * 2); context.save(); context.translate(1000, 335); context.scale(scale, scale); drawEnemy(context, { ...mission.enemy, y: GROUND - 58, active: true, hp: mission.enemy.hp, maxHp: mission.enemy.hp }, time); context.restore();
      context.strokeStyle = "rgba(240,225,208,.65)"; context.lineWidth = 2; context.beginPath(); context.moveTo(930, 0); context.lineTo(930, 170 + progress * 80); context.stroke(); break;
    }
    case "ruins":
      context.fillStyle = "rgba(43,50,40,.75)"; context.fillRect(830, GROUND - 74, 70, 70); context.fillStyle = "#f3d77e"; context.beginPath(); context.arc(995, GROUND - 12, 27 + Math.sin(time * 4) * 4, 0, Math.PI * 2); context.fill(); context.strokeStyle = "rgba(243,215,126,.7)"; context.lineWidth = 5; context.beginPath(); context.arc(995, GROUND - 12, 45, Math.PI, Math.PI * 2 * ease); context.stroke(); break;
    case "mountain":
      context.fillStyle = "#aaa69b"; context.beginPath(); context.moveTo(500, GROUND); context.lineTo(500, 400); context.lineTo(680, 460); context.lineTo(820, 400); context.lineTo(820, GROUND); context.fill(); context.strokeStyle = `rgba(255,225,156,${progress})`; context.lineWidth = 6; context.beginPath(); context.moveTo(430, 410); context.lineTo(870, 410); context.stroke(); break;
    case "workshop":
      context.save(); context.translate(870, 310); context.rotate(time * 2); for (let i = 0; i < 12; i++) { context.rotate(Math.PI / 6); context.fillStyle = i % 2 ? "#e7b56e" : "#b88b54"; context.fillRect(76, -9, 27, 18); } context.beginPath(); context.arc(0, 0, 76, 0, Math.PI * 2); context.strokeStyle = "#dfb873"; context.lineWidth = 8; context.stroke(); context.restore(); break;
    case "sky":
      context.fillStyle = "rgba(245,248,236,.75)"; context.beginPath(); context.moveTo(820, 180); context.lineTo(1030, 210); context.lineTo(945, 285); context.lineTo(770, 245); context.closePath(); context.fill(); context.fillStyle = "#815b48"; context.fillRect(860, 140, 12, 130); context.strokeStyle = `rgba(255,233,154,${progress})`; context.lineWidth = 4; context.beginPath(); context.arc(945, 238, 36 + 20 * ease, 0, Math.PI * 2); context.stroke(); break;
    case "night":
      context.fillStyle = "rgba(255,155,91,.2)"; context.beginPath(); context.arc(940, 315, 100 + Math.sin(time * 5) * 8, 0, Math.PI * 2); context.fill(); context.strokeStyle = "#f3be75"; context.lineWidth = 4; context.beginPath(); context.moveTo(905, GROUND); context.lineTo(935, 365); context.lineTo(950, GROUND); context.stroke(); break;
    case "citadel":
      context.fillStyle = `rgba(240,214,157,${.08 + .25 * ease})`; context.fillRect(0, 0, W, H); drawEnemy(context, { ...mission.enemy, y: GROUND - 145, active: true, hp: mission.enemy.hp, maxHp: mission.enemy.hp }, time); for (let i = 0; i < 16; i++) burst(650 + Math.sin(time * 2 + i) * 130, 300 + Math.cos(time * 3 + i) * 110, "#f4da99", 1); break;
  }
  drawStick(context, 90 + ease * 70, GROUND, 1, time, true, game.look, game.weapon);
  context.restore();
}
function draw() {
  const time = performance.now() / 1000;
  const mission = currentMission();
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if ((game.mode === "intro" && mission.introStyle === "quake") || (game.mode === "playing" && mission.hazards === "rocks" && game.rocks.some((rock) => rock.y < 60))) {
    const amplitude = game.mode === "intro" ? 4 : 1.4; ctx.translate((Math.random() - .5) * amplitude, (Math.random() - .5) * amplitude);
  }
  drawBackground(ctx, mission, time);
  drawMissionObjects(ctx, time);
  drawPlayer(ctx, time);
  ctx.restore();
  if (game.mode === "intro") drawCutscene(ctx, mission, time);
  if (game.mode === "menu") {
    el("startButton").innerHTML = game.completed ? `Continue · mission ${Math.min(game.completed + 1, 8)} <span>→</span>` : "Start mission <span>→</span>";
    if (game.completed >= 8) el("startButton").innerHTML = "Replay campaign <span>→</span>";
  }
}

function frame(timestamp) {
  if (!game.lastFrame) game.lastFrame = timestamp;
  const dt = Math.min(.035, (timestamp - game.lastFrame) / 1000); game.lastFrame = timestamp;
  update(dt, timestamp / 1000); draw(); requestAnimationFrame(frame);
}

function initialize() {
  renderHud(); setMode("menu");
  if (game.completed >= 6) game.shieldNextAt = performance.now() / 1000 + 5 + Math.random() * 8;
  if (game.completed) { el("startButton").innerHTML = game.completed >= 8 ? "Replay campaign <span>→</span>" : `Continue · mission ${game.completed + 1} <span>→</span>`; }
  requestAnimationFrame(frame);
}
initialize();
