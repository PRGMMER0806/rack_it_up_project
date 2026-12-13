# Realmweaver: Lost Lore Kingdom

A standalone, topic-shaped 2D RPG prototype. It stays separate from `integrated-platform/` and does not register itself as an Engagement Engine layer.

Enter a topic in the top search field (for example, **Cybersecurity**, **Electric Machines**, or **Quantum Tunneling**) and choose **Shape world**. The eight-city campaign keeps its story and mechanics while adapting module labels, NPC identities, dialogue, and learning prompts to the topic. Common example topics have tailored concept roadmaps; any other topic receives a reusable foundations-to-capstone sequence. Campaign saves are separate per topic in this browser.

## Run

From this folder:

```powershell
python -m http.server 8123
```

Open `http://127.0.0.1:8123`. No packages, API keys, or network calls are required.

## Controls

- **A / D** or **← / →**: move
- **Space**: jump; hold while falling after unlocking Wind Cloak to glide
- **E**: interact with an NPC, mechanism, or exit; in dialogue, submit a reply
- **J**: attack with equipped weapon
- **1 / 2 / 3**: select each earned weapon
- **Shift**: dodge
- **C**: open wardrobe

Touch controls are available on small screens. Dialogue appears below the game view; movement, hazards, and enemy attacks continue while it is open.

## Eight-city journey

1. **Shattered Archive:** recall and explain a core idea while dodging falling roof debris; start unarmed and earn Echo Step.
2. **Webwood:** a two-turn debate unlocks the Iron Sword. Fight a guardian that marks its leap destination and launches web shots.
3. **Sunken Switchyard:** connect ideas, push a stone counterweight onto a pressure plate, and bridge a spike trench.
4. **Broken Span:** predict changed conditions, release counterweight levers in sequence, and cross a gap; earn a bow.
5. **Tinkerer's Hollow:** find and repair a misconception, reroute switches, and evade a clockwork sentinel; earn a spark caster and Swift Boots.
6. **Skyward Causeway:** assess evidence and collect three crystals across moving platforms; unlock the Wind Cloak.
7. **Moonlit Cause:** defend a design choice and cross timed fire hazards; earn Guardian Crest and Stone Heart.
8. **Crown Citadel:** four witness stations test recall, explanation, analysis, and design before a multi-pattern boss fight; earn Phoenix Mark.

Mission completion awards XP. Pip the companion unlocks at 4/8 and boosts speed and attack reach. A three-second Crown Aura triggers randomly after 6/8. Skin palettes, hats, outfits, and gear are selectable as rewards become available. Across the eight missions and two milestones the character has twelve ability/reward unlocks.

This remains a local prototype: open-topic checks require a short explanation and a counterargument response; they do not judge factual correctness. The curated example-topic packs are hand-authored, while arbitrary topics use the generic sequence. A connected AI evaluator and curriculum service would be needed for accurate concept generation and assessment.
