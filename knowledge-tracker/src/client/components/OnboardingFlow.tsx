import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ConversationMode,
  LearnerLevel,
  OnboardingSession,
  TopicWorkspacePayload,
} from '../../shared/types';
import {
  confirmOnboarding,
  sendOnboardingReply,
  startOnboarding,
  type TopicListItem,
} from '../lib/api';
import {
  isSpeechRecognitionSupported,
  speakTutorText,
  startVoiceCapture,
  stopTutorSpeech,
  type VoiceCaptureHandle,
} from '../lib/speech';

interface OnboardingFlowProps {
  initialSession: OnboardingSession | null;
  curatedTopics: TopicListItem[];
  customTopics: TopicListItem[];
  voiceReadoutEnabled: boolean;
  voiceRate: number;
  onEnterWorkspace: (workspace: TopicWorkspacePayload) => void;
  onJumpToTopic: (topicId: string) => void;
  onToggleVoiceReadout: () => void;
}

export function OnboardingFlow({
  initialSession,
  curatedTopics,
  customTopics,
  voiceReadoutEnabled,
  voiceRate,
  onEnterWorkspace,
  onJumpToTopic,
  onToggleVoiceReadout,
}: OnboardingFlowProps) {
  const [session, setSession] = useState<OnboardingSession | null>(
    initialSession && initialSession.status !== 'completed' ? initialSession : null,
  );
  const [draft, setDraft] = useState('');
  const [selectedLevel, setSelectedLevel] = useState<LearnerLevel>('beginner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const captureRef = useRef<VoiceCaptureHandle | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const lastSpokenIdRef = useRef<string | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    if (session?.confirmedLevel || session?.estimatedLevel) {
      setSelectedLevel(session.confirmedLevel ?? session.estimatedLevel ?? 'beginner');
    }
  }, [session?.confirmedLevel, session?.estimatedLevel]);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
    const lastMsg = session?.messages[session.messages.length - 1];
    if (
      lastMsg &&
      lastMsg.role === 'tutor' &&
      lastMsg.id !== lastSpokenIdRef.current &&
      (session?.mode === 'voice' || voiceReadoutEnabled)
    ) {
      lastSpokenIdRef.current = lastMsg.id;
      speakTutorText(lastMsg.content, voiceRate);
    }
  }, [session?.messages, session?.mode, voiceReadoutEnabled, voiceRate]);

  useEffect(() => {
    return () => {
      captureRef.current?.abort();
      stopTutorSpeech();
    };
  }, []);

  async function handleStart(mode: ConversationMode) {
    setError(null);
    setVoiceNotice(null);
    setLoading(true);
    try {
      const res = await startOnboarding(mode);
      setSession(res.session);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start onboarding.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSend(textToSend?: string) {
    if (!session) return;
    const content = (textToSend ?? draft).trim();
    if (!content) {
      setError('Please enter or speak an answer before sending.');
      return;
    }
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
    }

    setError(null);
    setLoading(true);
    try {
      const res = await sendOnboardingReply(session.id, {
        content,
        mode: session.mode,
      });
      setSession(res.session);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply.');
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmLevel() {
    if (!session) return;
    setError(null);
    setLoading(true);
    try {
      const res = await confirmOnboarding(session.id, selectedLevel);
      stopTutorSpeech();
      onEnterWorkspace(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not finalize onboarding.');
    } finally {
      setLoading(false);
    }
  }

  function toggleVoiceMic() {
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
      return;
    }
    setVoiceNotice(null);
    setError(null);
    stopTutorSpeech();
    setIsListening(true);
    captureRef.current = startVoiceCapture({
      onTranscript: (text) => {
        setDraft(text);
      },
      onError: (msg) => {
        setVoiceNotice(msg);
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  }

  function switchMode(nextMode: ConversationMode) {
    if (!session) return;
    if (nextMode === 'text' && isListening) {
      captureRef.current?.stop();
      setIsListening(false);
    }
    setSession({ ...session, mode: nextMode });
  }

  if (!session) {
    return (
      <section className="onboarding-hero" aria-labelledby="onboarding-title">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--brand-primary)', fontWeight: 700, fontSize: '0.88rem' }}>
            <Sparkles size={16} aria-hidden="true" />
            <span>WELCOME TO THE KNOWLEDGE GRAPH</span>
          </div>
          <h1 id="onboarding-title" style={{ margin: '8px 0 6px', fontFamily: 'var(--font-display)', fontSize: '1.85rem' }}>
            How would you like to talk with your personal tutor?
          </h1>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', maxWidth: 680 }}>
            We’ll have a quick 4-step conversation to understand what you want to learn, why it matters to you,
            your current background, and your preferred pace—then launch you directly into your interactive Knowledge Graph.
          </p>

          {error && (
            <div className="banner banner-error" role="alert" style={{ marginTop: 16 }}>
              <span>{error}</span>
            </div>
          )}

          <div className="mode-choice-grid">
            <button
              type="button"
              className="mode-choice-card"
              onClick={() => handleStart('text')}
              disabled={loading}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="hud-pill hud-pill--xp">1. Text Conversation</span>
                <MessageSquare size={22} color="var(--brand-primary)" aria-hidden="true" />
              </div>
              <strong style={{ fontSize: '1.12rem' }}>Chat by typing or quick replies</strong>
              <span style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                Great for focused reading, typing custom topics, or working quietly anywhere.
              </span>
            </button>

            <button
              type="button"
              className="mode-choice-card"
              onClick={() => handleStart('voice')}
              disabled={loading}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span className="hud-pill hud-pill--xp">2. Voice Conversation</span>
                <Mic size={22} color="var(--brand-primary)" aria-hidden="true" />
              </div>
              <strong style={{ fontSize: '1.12rem' }}>Speak naturally with voice readout</strong>
              <span style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                Uses browser speech recognition &amp; voice playback—with editable transcripts so nothing is misheard.
              </span>
            </button>
          </div>

          {loading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--brand-primary)', fontWeight: 600 }}>
              <Loader2 size={18} className="spin-icon" aria-hidden="true" />
              <span>Preparing your personal tutor session…</span>
            </div>
          )}
        </div>

        <div className="card" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Compass size={18} color="var(--brand-primary)" aria-hidden="true" />
            <h2 style={{ margin: 0, fontSize: '1.08rem' }}>Or jump straight into an existing topic graph</h2>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            {[...customTopics, ...curatedTopics].map((t) => (
              <button
                key={t.id}
                type="button"
                className="card-muted"
                onClick={() => onJumpToTopic(t.id)}
                style={{ textAlign: 'left', cursor: 'pointer' }}
              >
                <div style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  {t.isCustom ? 'Custom Synthesized' : t.category} · {t.conceptCount} concepts
                </div>
                <div style={{ fontWeight: 700, marginTop: 4 }}>{t.title}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                  {t.subtitle}
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const awaitingConfirmation = session.status === 'awaiting_level_confirmation';
  const latestTutorMsg = [...session.messages].reverse().find((m) => m.role === 'tutor');

  return (
    <section aria-labelledby="active-onboarding-heading">
      <div className="onboarding-grid">
        <div className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <div>
              <h1 id="active-onboarding-heading" style={{ margin: 0, fontSize: '1.3rem', fontFamily: 'var(--font-display)' }}>
                Personal Tutor Calibration
              </h1>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-muted)' }}>
                Mode: <strong>{session.mode === 'voice' ? 'Voice Conversation' : 'Text Conversation'}</strong>
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => switchMode(session.mode === 'text' ? 'voice' : 'text')}
              >
                {session.mode === 'text' ? <Mic size={15} /> : <MessageSquare size={15} />}
                <span>Switch to {session.mode === 'text' ? 'Voice' : 'Text'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  stopTutorSpeech();
                  onToggleVoiceReadout();
                }}
                aria-pressed={voiceReadoutEnabled}
              >
                {voiceReadoutEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                <span>{voiceReadoutEnabled ? 'Readout On' : 'Readout Off'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  stopTutorSpeech();
                  setSession(null);
                }}
              >
                Start Over
              </button>
            </div>
          </div>

          {error && (
            <div className="banner banner-error" role="alert">
              <span>{error}</span>
            </div>
          )}

          {voiceNotice && (
            <div className="banner banner-warning" role="status">
              <span>{voiceNotice}</span>
            </div>
          )}

          <div
            ref={feedRef}
            className="chat-feed"
            role="log"
            aria-live="polite"
            aria-label="Onboarding conversation history"
          >
            {session.messages.map((msg) => (
              <div
                key={msg.id}
                className={`chat-bubble ${msg.role === 'tutor' ? 'chat-bubble--tutor' : 'chat-bubble--learner'}`}
              >
                <div style={{ fontSize: '0.75rem', fontWeight: 700, opacity: 0.78, marginBottom: 3 }}>
                  {msg.role === 'tutor' ? 'LuminaGraph Tutor' : 'You'}
                </div>
                <div>{msg.content}</div>
              </div>
            ))}
          </div>

          {!awaitingConfirmation && latestTutorMsg?.quickReplies && latestTutorMsg.quickReplies.length > 0 && (
            <div className="quick-replies" aria-label="Suggested quick replies">
              {latestTutorMsg.quickReplies.map((qr) => (
                <button
                  key={qr}
                  type="button"
                  className="btn btn-sm btn-pill"
                  onClick={() => handleSend(qr)}
                  disabled={loading}
                >
                  {qr}
                </button>
              ))}
            </div>
          )}

          {awaitingConfirmation ? (
            <div className="card-muted" style={{ marginTop: 14 }}>
              <h2 style={{ margin: '0 0 6px', fontSize: '1.04rem' }}>
                Confirm or Adjust Your Estimated Level
              </h2>
              <p style={{ margin: '0 0 12px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                Estimated: <strong>{(session.estimatedLevel ?? 'beginner').toUpperCase()}</strong>.
                Does that match how you want explanations and practice tuned?
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }} role="radiogroup" aria-label="Select starting level">
                {(['beginner', 'intermediate', 'advanced'] as LearnerLevel[]).map((lvl) => {
                  const selected = selectedLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`btn ${selected ? 'btn-primary' : ''}`}
                      onClick={() => setSelectedLevel(lvl)}
                    >
                      {lvl.charAt(0).toUpperCase() + lvl.slice(1)}
                      {session.estimatedLevel === lvl ? ' (Estimated)' : ''}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-success"
                onClick={handleConfirmLevel}
                disabled={loading}
              >
                <CheckCircle2 size={18} aria-hidden="true" />
                <span>{loading ? 'Preparing your graph…' : 'Enter Knowledge Graph'}</span>
              </button>
            </div>
          ) : (
            <form
              style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
              onSubmit={(e) => {
                e.preventDefault();
                void handleSend();
              }}
            >
              {session.mode === 'voice' && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className={`btn ${isListening ? 'btn-danger' : 'btn-primary'}`}
                    onClick={toggleVoiceMic}
                    disabled={loading}
                  >
                    {isListening ? <MicOff size={17} /> : <Mic size={17} />}
                    <span>{isListening ? 'Stop Listening' : 'Speak Your Answer'}</span>
                  </button>
                  <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    {speechSupported
                      ? isListening
                        ? 'Listening… review/edit transcript below before sending.'
                        : 'Press Speak, or edit/type your message below.'
                      : 'Browser speech capture unavailable here—type below or switch to Text mode.'}
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <label htmlFor="onboarding-reply-input" className="skip-link">
                  Your onboarding reply
                </label>
                <input
                  id="onboarding-reply-input"
                  className="input"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={
                    session.mode === 'voice'
                      ? 'Your spoken transcript appears here (editable anytime)…'
                      : 'Type your answer or pick a quick reply above…'
                  }
                  disabled={loading}
                />
                <button type="submit" className="btn btn-primary" disabled={loading || !draft.trim()}>
                  <Send size={16} aria-hidden="true" />
                  <span>{loading ? 'Sending…' : 'Send'}</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Live Structured Profile Card */}
        <aside className="card" aria-label="Captured learner profile">
          <h2 style={{ margin: '0 0 10px', fontSize: '1.08rem', fontFamily: 'var(--font-display)' }}>
            What Your Tutor Has Recorded
          </h2>
          <dl style={{ margin: 0, display: 'grid', gap: 10 }}>
            <div className="card-muted">
              <dt style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>TOPIC TO LEARN</dt>
              <dd style={{ margin: '3px 0 0', fontWeight: 600 }}>
                {session.topicQuery || 'Waiting for your topic…'}
              </dd>
            </div>
            <div className="card-muted">
              <dt style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>WHY &amp; GOAL</dt>
              <dd style={{ margin: '3px 0 0' }}>
                {session.goalWhy || 'Will capture next…'}
              </dd>
            </div>
            <div className="card-muted">
              <dt style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>KNOWLEDGE &amp; CONFIDENCE</dt>
              <dd style={{ margin: '3px 0 0' }}>
                {session.priorKnowledge
                  ? `${session.priorKnowledge}${session.confidenceRating ? ` (${session.confidenceRating}/5)` : ''}`
                  : 'Not yet assessed'}
              </dd>
            </div>
            <div className="card-muted">
              <dt style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>PACE &amp; STYLE</dt>
              <dd style={{ margin: '3px 0 0' }}>
                {session.preferredPace && session.learningStyle
                  ? `${session.preferredPace} pace · ${session.learningStyle.replace('_', ' ')}`
                  : 'Pending preference step'}
              </dd>
            </div>
            <div className="card-muted">
              <dt style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--ink-muted)' }}>ESTIMATED LEVEL</dt>
              <dd style={{ margin: '3px 0 0', fontWeight: 700, color: 'var(--brand-primary)' }}>
                {session.estimatedLevel ? session.estimatedLevel.toUpperCase() : 'Calculated after step 4'}
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </section>
  );
}
