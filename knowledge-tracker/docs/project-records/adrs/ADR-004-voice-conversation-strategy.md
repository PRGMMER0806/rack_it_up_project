# ADR-004: Browser Web Speech API Primary Voice Flow with Editable Transcript Fallback

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

Both Onboarding and Testing require **Voice conversation / Voice answers**, and the product must work cleanly on desktop and mobile browsers, stay accessible, and run without mandatory paid speech API keys.

## Decision

Use the browser's built-in **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition` for speech-to-text and `window.speechSynthesis` for tutor voice playback with mute/speed controls) as the primary zero-key voice layer, paired with:
1. Live interim & editable final transcript review before submission (fixing accent or technical jargon misrecognition).
2. Explicit capability detection and clear fallback controls (switch seamlessly to Text conversation or typed transcript entry if microphone permission is denied or the browser lacks `SpeechRecognition`, e.g., Firefox or headless test browsers).

## Alternatives Considered

1. **Mandatory Whisper / Deepgram Server Transcription Pipeline**
   - *Rejected:* Requires paid API keys and audio file upload latency on every turn before onboarding can even begin.
2. **Silent Voice Stub Button**
   - *Rejected:* Fails the requirement for real usable voice onboarding and voice testing.

## Consequences

- **Positive:** Instant client-side speech recognition and voice readout in Chromium/Edge/Safari with zero API keys, full accessibility (`aria-live` transcript regions, mute toggle, keyboard push-to-talk shortcut), and graceful degradation on unsupported browsers.
- **Negative / Trade-offs:** Browser `SpeechRecognition` quality varies across devices and relies on the browser vendor's speech service; documented clearly under Privacy & External Integrations.
