# Recall Arcade — Engagement Engine

An independent, standalone web app for turning a study topic into short memory-recall games. It does not import or modify the existing Vidhatri app.

## Run locally

From this folder:

```powershell
python -m uvicorn app:app --reload --port 8011
```

Open `http://127.0.0.1:8011`. The app supports nine games: Crossword, Word Jumble, Hangman, Error Detective, Picture Rebus, ASCII Riddle, Word Search, Diagram Label Blitz, and Memory Match. Word Search uses definition clues, accepts the hidden term or an accepted alternate, and has a reveal control. Surprise Me randomly chooses a mode. XP and Sparks are awarded for correct answers and stored in the browser.

The **Understanding** layer includes the Feynman Study Listener, an editable concept-map whiteboard, Predict–Observe–Explain, an Analogy Builder with text or browser speech input, and source-grounded example/non-example classification. Map nodes are movable, use five labeled shape presets, and can be connected with editable labeled arrows. The AI reviews learner work against lesson notes supplied for each activity. Speech transcription uses the browser.

The **Research** layer includes comparison of two learner-supplied study excerpts and an experiment-design review. The app does not search for or verify papers: comparison is limited to content the learner provides, and unstated details are identified as such. The research activities also review proposed methods against supplied background notes. AI requests use the existing parent `.env` Gemini key server-side. Activity notes/transcripts are submitted only when the learner requests feedback and are not saved by the app. Topic-specific local glossary sets keep memorization games playable without AI.

The **Analysis & Evaluation** layer includes changed-condition prediction (baseline plus explicit changed condition, then behavior/output/system-effect predictions and causal reasoning), a turn-based Justification Debate that recognizes evidence-based arguments, application-to-implementation diagnosis using scenario clues, and comparison of plausible solutions under constraints.

The **Design** layer includes a symbolic whiteboard for building from a brief, improving an AI-generated baseline design, decomposing a described system, and reasoning about design/material choices. The canvas supports movable labeled parts, five shape presets, directed connections, and editable arrow labels. It describes systems symbolically and does not calculate or simulate them.

## API

- `GET /api/health` — app and AI-key status (never returns the key)
- `POST /api/generate` — `{ "topic": "Cybersecurity", "difficulty": "medium", "game": "mix" }`
- `/api/understanding/*` — concept-map review, Predict–Observe–Explain, analogy review, and example/non-example activities
- `/api/research/*` — study comparison and experiment-method review
- `/api/analysis/*` — changed-condition scenarios, justification debate, application investigation, and constrained solution comparison
- `/api/design/*` — scratch design review, improvement challenge/review, system decomposition, and design-choice reasoning

The service is independent of `backend/` and `frontend/`.
