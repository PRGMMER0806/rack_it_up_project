import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Award,
  CheckCircle2,
  Flame,
  Grid,
  HelpCircle,
  Mic,
  MicOff,
  Puzzle,
  RefreshCw,
  Sparkles,
  Trophy,
  Volume2,
} from 'lucide-react';
import type {
  BadgeAward,
  ConceptMasteryState,
  CrosswordPracticeItem,
  DailyQuest,
  LearnerProfile,
  MatchPuzzleItem,
  PracticeAttemptRecord,
  PracticeEvaluationResult,
  PracticeFormat,
  PracticeItem,
  SequencePuzzleItem,
  TopicGraph,
} from '../../shared/types';
import { submitPractice } from '../lib/api';
import {
  createInitialConceptMastery,
  selectAdaptivePracticeQueue,
} from '../../shared/engine/mastery';
import type { SubmittedPracticePayload } from '../../shared/engine/evaluator';
import {
  isSpeechRecognitionSupported,
  speakTutorText,
  startVoiceCapture,
  stopTutorSpeech,
  type VoiceCaptureHandle,
} from '../lib/speech';

interface TestingModeProps {
  topic: TopicGraph;
  calibratedLevel: LearnerProfile extends never ? never : 'beginner' | 'intermediate' | 'advanced';
  masteryByConcept: Record<string, ConceptMasteryState>;
  dailyQuests: DailyQuest[];
  recentAttempts: PracticeAttemptRecord[];
  initialConceptFilter?: string | null;
  voiceReadoutEnabled: boolean;
  voiceRate: number;
  onPracticeEvaluated: (result: PracticeEvaluationResult) => void;
  onReviewInExplorer: (conceptId: string) => void;
}

type FormatFilter = 'adaptive' | PracticeFormat | 'challenge';

const FORMAT_LABELS: Record<PracticeFormat, string> = {
  mcq: 'Multiple Choice',
  text: 'Text Question',
  voice: 'Voice Answer',
  puzzle: 'Interactive Puzzle',
  crossword: 'Crossword Game',
};

export function TestingMode({
  topic,
  calibratedLevel,
  masteryByConcept,
  dailyQuests,
  recentAttempts,
  initialConceptFilter,
  voiceReadoutEnabled,
  voiceRate,
  onPracticeEvaluated,
  onReviewInExplorer,
}: TestingModeProps) {
  const [formatFilter, setFormatFilter] = useState<FormatFilter>('adaptive');
  const [conceptFilter, setConceptFilter] = useState<string>(initialConceptFilter ?? 'all');
  const [activeItemId, setActiveItemId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<PracticeEvaluationResult | null>(null);
  const [momentumCount, setMomentumCount] = useState(0);

  // Per-format input states
  const [mcqChoice, setMcqChoice] = useState('');
  const [freeText, setFreeText] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const [seqOrder, setSeqOrder] = useState<string[]>([]);
  const [matchSelections, setMatchSelections] = useState<Record<string, string>>({});
  const [crosswordGrid, setCrosswordGrid] = useState<Record<string, string>>({});
  const [activeClueId, setActiveClueId] = useState<string>('');

  const captureRef = useRef<VoiceCaptureHandle | null>(null);
  const cellRefs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    if (initialConceptFilter) {
      setConceptFilter(initialConceptFilter);
    }
  }, [initialConceptFilter]);

  const adaptiveQueue = useMemo(() => {
    const ordered = selectAdaptivePracticeQueue({
      topic,
      masteryByConcept,
      level: calibratedLevel,
      includeChallenges: true,
    });

    return ordered.filter((item) => {
      if (conceptFilter !== 'all' && item.conceptId !== conceptFilter) return false;
      if (formatFilter === 'adaptive') return true;
      if (formatFilter === 'challenge') return item.isChallenge;
      return item.format === formatFilter;
    });
  }, [topic, masteryByConcept, calibratedLevel, formatFilter, conceptFilter]);

  const activeItem: PracticeItem | undefined =
    adaptiveQueue.find((i) => i.id === activeItemId) ?? adaptiveQueue[0];

  // Reset per-item interactive state when activeItem changes
  useEffect(() => {
    if (!activeItem) return;
    setFeedback(null);
    setError(null);
    setVoiceNotice(null);
    setMcqChoice('');
    setFreeText('');
    setVoiceTranscript('');

    if (activeItem.format === 'puzzle' && activeItem.puzzleKind === 'sequence') {
      // Deterministic non-solved initial order so learner must actually reorder
      const ids = activeItem.items.map((x) => x.id);
      const reversed = [...ids].reverse();
      setSeqOrder(reversed);
    }
    if (activeItem.format === 'puzzle' && activeItem.puzzleKind === 'match') {
      setMatchSelections({});
    }
    if (activeItem.format === 'crossword') {
      setCrosswordGrid({});
      setActiveClueId(activeItem.entries[0]?.id ?? '');
    }
  }, [activeItem?.id]);

  useEffect(() => {
    return () => {
      captureRef.current?.abort();
      stopTutorSpeech();
    };
  }, []);

  function buildCrosswordEntryAnswers(item: CrosswordPracticeItem): Record<string, string> {
    const out: Record<string, string> = {};
    for (const entry of item.entries) {
      let word = '';
      for (let i = 0; i < entry.answer.length; i++) {
        const r = entry.direction === 'across' ? entry.row : entry.row + i;
        const c = entry.direction === 'across' ? entry.col + i : entry.col;
        word += (crosswordGrid[`${r},${c}`] ?? ' ').toUpperCase();
      }
      out[entry.id] = word.replace(/\s+/g, '');
    }
    return out;
  }

  async function handleSubmit() {
    if (!activeItem) return;
    setError(null);

    let payload: SubmittedPracticePayload | null = null;
    if (activeItem.format === 'mcq') {
      if (!mcqChoice) {
        setError('Choose one option before submitting.');
        return;
      }
      payload = { format: 'mcq', selectedOptionId: mcqChoice };
    } else if (activeItem.format === 'text') {
      if (!freeText.trim()) {
        setError('Write a brief explanation before checking.');
        return;
      }
      payload = { format: 'text', text: freeText };
    } else if (activeItem.format === 'voice') {
      if (!voiceTranscript.trim()) {
        setError('Speak or type your answer transcript before submitting.');
        return;
      }
      if (isListening) {
        captureRef.current?.stop();
        setIsListening(false);
      }
      payload = { format: 'voice', transcript: voiceTranscript };
    } else if (activeItem.format === 'puzzle' && activeItem.puzzleKind === 'sequence') {
      payload = { format: 'puzzle', puzzleKind: 'sequence', orderedIds: seqOrder };
    } else if (activeItem.format === 'puzzle' && activeItem.puzzleKind === 'match') {
      if (Object.keys(matchSelections).length < activeItem.pairs.length) {
        setError('Pair all items before checking your solution.');
        return;
      }
      payload = { format: 'puzzle', puzzleKind: 'match', pairs: matchSelections };
    } else if (activeItem.format === 'crossword') {
      payload = {
        format: 'crossword',
        entryAnswers: buildCrosswordEntryAnswers(activeItem),
      };
    }

    if (!payload) return;

    setSubmitting(true);
    try {
      const result = await submitPractice(topic.id, activeItem.id, payload);
      setFeedback(result);
      setMomentumCount((m) => m + 1);
      onPracticeEvaluated(result);
      if (voiceReadoutEnabled) {
        speakTutorText(
          `${result.feedbackHeadline}. ${result.mistakeExplanation ?? result.feedbackDetail}`,
          voiceRate,
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate submission.');
    } finally {
      setSubmitting(false);
    }
  }

  function moveSeqItem(index: number, delta: -1 | 1) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= seqOrder.length) return;
    const copy = [...seqOrder];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    setSeqOrder(copy);
  }

  function toggleVoiceAnswerMic() {
    if (isListening) {
      captureRef.current?.stop();
      setIsListening(false);
      return;
    }
    setVoiceNotice(null);
    setIsListening(true);
    captureRef.current = startVoiceCapture({
      onTranscript: (text) => setVoiceTranscript(text),
      onError: (msg) => setVoiceNotice(msg),
      onEnd: () => setIsListening(false),
    });
  }

  function revealCrosswordHint(item: CrosswordPracticeItem) {
    // Non-punitive hint: reveals one blank or incorrect cell for the active clue
    const targetEntry =
      item.entries.find((e) => e.id === activeClueId) ?? item.entries[0];
    if (!targetEntry) return;
    for (let i = 0; i < targetEntry.answer.length; i++) {
      const r = targetEntry.direction === 'across' ? targetEntry.row : targetEntry.row + i;
      const c = targetEntry.direction === 'across' ? targetEntry.col + i : targetEntry.col;
      const k = `${r},${c}`;
      if ((crosswordGrid[k] ?? '').toUpperCase() !== targetEntry.answer[i]) {
        setCrosswordGrid((prev) => ({ ...prev, [k]: targetEntry.answer[i] }));
        return;
      }
    }
  }

  function handleNextRecommended() {
    const idx = adaptiveQueue.findIndex((i) => i.id === activeItem?.id);
    const next = adaptiveQueue[(idx + 1) % Math.max(1, adaptiveQueue.length)];
    if (next) setActiveItemId(next.id);
  }

  const activeNode = topic.nodes.find((n) => n.id === activeItem?.conceptId);
  const activeConceptMastery = activeNode
    ? (masteryByConcept[activeNode.id] ?? createInitialConceptMastery(activeNode.id))
    : null;

  return (
    <section aria-labelledby="testing-heading">
      {/* Learning Game Quests & Non-Punitive Momentum Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12,
          marginBottom: 16,
        }}
      >
        {dailyQuests.map((q) => (
          <div key={q.id} className="card" style={{ padding: '14px 16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: '0.92rem' }}>{q.title}</strong>
              <span className={`status-chip ${q.completed ? 'status-mastered' : 'status-developing'}`}>
                {q.completed ? 'Done' : `${q.progress}/${q.target}`} · +{q.xpReward} XP
              </span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              {q.description}
            </p>
          </div>
        ))}
        <div className="card" style={{ padding: '14px 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, color: 'var(--brand-primary)' }}>
            <Flame size={17} aria-hidden="true" />
            <span>Session Momentum: {momentumCount} checks</span>
          </div>
          <p style={{ margin: '6px 0 0', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
            Zero point penalties for mistakes—every attempt narrows uncertainty and refines your path.
          </p>
        </div>
      </div>

      {/* Format & Concept Filters */}
      <div className="card" style={{ marginBottom: 16, padding: '14px 16px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }} role="group" aria-label="Filter practice formats">
            {(
              [
                ['adaptive', 'Adaptive Mix'],
                ['mcq', 'Quizzes'],
                ['text', 'Text'],
                ['voice', 'Voice'],
                ['puzzle', 'Puzzles'],
                ['crossword', 'Crosswords'],
                ['challenge', 'Optional Challenges'],
              ] as Array<[FormatFilter, string]>
            ).map(([fmt, label]) => (
              <button
                key={fmt}
                type="button"
                className={`btn btn-sm btn-pill ${formatFilter === fmt ? 'btn-primary' : ''}`}
                onClick={() => {
                  setFormatFilter(fmt);
                  setActiveItemId('');
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label htmlFor="concept-practice-filter" style={{ fontSize: '0.85rem', fontWeight: 700 }}>
              Concept:
            </label>
            <select
              id="concept-practice-filter"
              className="select"
              style={{ width: 'auto', minWidth: 190 }}
              value={conceptFilter}
              onChange={(e) => {
                setConceptFilter(e.target.value);
                setActiveItemId('');
              }}
            >
              <option value="all">All Concepts (Adaptive Priority)</option>
              {topic.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="testing-layout">
        {/* Practice Queue Sidebar */}
        <aside className="card" aria-label="Practice challenge queue">
          <h2 id="testing-heading" style={{ margin: '0 0 10px', fontSize: '1.05rem', fontFamily: 'var(--font-display)' }}>
            Adaptive Queue ({adaptiveQueue.length})
          </h2>
          {adaptiveQueue.length === 0 ? (
            <div className="card-muted">
              <p style={{ margin: '0 0 8px', fontSize: '0.88rem' }}>
                No items match this filter combination.
              </p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  setFormatFilter('adaptive');
                  setConceptFilter('all');
                }}
              >
                Show Adaptive Mix
              </button>
            </div>
          ) : (
            <div className="concept-nav-list">
              {adaptiveQueue.map((item) => {
                const node = topic.nodes.find((n) => n.id === item.conceptId);
                const m = masteryByConcept[item.conceptId];
                const isSelected = item.id === activeItem?.id;
                const attempted = recentAttempts.some((a) => a.itemId === item.id && a.isCorrect);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="concept-nav-btn"
                    aria-current={isSelected ? 'step' : undefined}
                    onClick={() => setActiveItemId(item.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="status-chip status-developing">
                        {FORMAT_LABELS[item.format]}
                      </span>
                      {item.isChallenge && (
                        <span className="status-chip status-exploring">Challenge</span>
                      )}
                    </div>
                    <strong style={{ fontSize: '0.9rem', marginTop: 4 }}>
                      {'title' in item ? item.title : (node?.title ?? item.conceptId)}
                    </strong>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
                      <span>{m?.status === 'needs_practice' ? 'Needs practice priority' : item.difficulty}</span>
                      <span>{attempted ? '✓ Passed' : 'Ready'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Active Practice Arena */}
        <div className="card">
          {!activeItem ? (
            <p>Select an item from the queue to start practicing.</p>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <span className="hud-pill hud-pill--xp">{FORMAT_LABELS[activeItem.format]}</span>
                  {activeNode && (
                    <span className="hud-pill">
                      Concept: {activeNode.title}
                      {activeConceptMastery ? ` (~${activeConceptMastery.masteryEstimate}%)` : ''}
                    </span>
                  )}
                  {activeItem.isChallenge && (
                    <span className="status-chip status-exploring">
                      <Trophy size={13} aria-hidden="true" /> Optional Challenge
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => speakTutorText(activeItem.prompt, voiceRate)}
                >
                  <Volume2 size={14} aria-hidden="true" />
                  <span>Read Prompt</span>
                </button>
              </div>

              <h3 style={{ margin: '0 0 12px', fontSize: '1.16rem' }}>
                {'title' in activeItem ? `${activeItem.title}: ` : ''}
                {activeItem.prompt}
              </h3>

              {error && (
                <div className="banner banner-error" role="alert">
                  <span>{error}</span>
                </div>
              )}

              {/* 1. MCQ FORMAT */}
              {activeItem.format === 'mcq' && (
                <div role="radiogroup" aria-label="Multiple choice answers" style={{ display: 'grid', gap: 10 }}>
                  {activeItem.options.map((opt, idx) => {
                    const checked = mcqChoice === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        className="mcq-option"
                        onClick={() => setMcqChoice(opt.id)}
                      >
                        <strong style={{ color: 'var(--brand-primary)' }}>
                          {String.fromCharCode(65 + idx)}.
                        </strong>
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 2. TEXT FORMAT */}
              {activeItem.format === 'text' && (
                <div>
                  <p style={{ margin: '0 0 8px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                    <strong>Hint:</strong> {activeItem.guidance}
                  </p>
                  <label htmlFor="practice-text-answer" className="skip-link">
                    Your written explanation
                  </label>
                  <textarea
                    id="practice-text-answer"
                    className="textarea"
                    value={freeText}
                    onChange={(e) => setFreeText(e.target.value)}
                    placeholder="Explain the mechanism in your own words…"
                    rows={5}
                  />
                </div>
              )}

              {/* 3. VOICE ANSWER FORMAT */}
              {activeItem.format === 'voice' && (
                <div>
                  <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                    <strong>Coaching tip:</strong> {activeItem.guidance}
                  </p>

                  {voiceNotice && (
                    <div className="banner banner-warning" role="status">
                      <span>{voiceNotice}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <button
                      type="button"
                      className={`btn ${isListening ? 'btn-danger' : 'btn-primary'}`}
                      onClick={toggleVoiceAnswerMic}
                    >
                      {isListening ? <MicOff size={17} /> : <Mic size={17} />}
                      <span>{isListening ? 'Stop Recording' : 'Record Voice Answer'}</span>
                    </button>
                    <span style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                      {isSpeechRecognitionSupported()
                        ? isListening
                          ? 'Listening… your transcript updates live below.'
                          : 'Speak clearly, then review or edit your transcript before submitting.'
                        : 'Speech capture unsupported in this browser—type your spoken response below.'}
                    </span>
                  </div>

                  <label htmlFor="practice-voice-transcript" className="skip-link">
                    Editable voice answer transcript
                  </label>
                  <textarea
                    id="practice-voice-transcript"
                    className="textarea"
                    value={voiceTranscript}
                    onChange={(e) => setVoiceTranscript(e.target.value)}
                    placeholder="Your spoken transcript will appear here (and you can refine typos anytime)…"
                    rows={4}
                  />
                </div>
              )}

              {/* 4A. SEQUENCE PUZZLE */}
              {activeItem.format === 'puzzle' && activeItem.puzzleKind === 'sequence' && (
                <SequencePuzzleEditor
                  item={activeItem}
                  order={seqOrder}
                  onMove={moveSeqItem}
                />
              )}

              {/* 4B. MATCH PUZZLE */}
              {activeItem.format === 'puzzle' && activeItem.puzzleKind === 'match' && (
                <MatchPuzzleEditor
                  item={activeItem}
                  selections={matchSelections}
                  onChange={(leftId, rightVal) =>
                    setMatchSelections((prev) => ({ ...prev, [leftId]: rightVal }))
                  }
                />
              )}

              {/* 5. CROSSWORD GAME */}
              {activeItem.format === 'crossword' && (
                <CrosswordGameEditor
                  item={activeItem}
                  gridValues={crosswordGrid}
                  activeClueId={activeClueId}
                  cellRefs={cellRefs}
                  onSelectClue={setActiveClueId}
                  onChangeCell={(key, val) =>
                    setCrosswordGrid((prev) => ({ ...prev, [key]: val }))
                  }
                  onRevealHint={() => revealCrosswordHint(activeItem)}
                />
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSubmit}
                  disabled={submitting}
                >
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{submitting ? 'Evaluating…' : 'Check Answer'}</span>
                </button>
                <button type="button" className="btn" onClick={handleNextRecommended}>
                  <RefreshCw size={16} aria-hidden="true" />
                  <span>Try Different Item</span>
                </button>
              </div>

              {/* Post-Response Constructive Feedback */}
              {feedback && (
                <div
                  className={`card-muted`}
                  style={{
                    marginTop: 18,
                    borderWidth: 2,
                    borderColor: feedback.isCorrect ? 'var(--mastered)' : 'var(--needs-practice)',
                    background: feedback.isCorrect ? 'var(--mastered-bg)' : 'var(--needs-practice-bg)',
                  }}
                  role="region"
                  aria-live="polite"
                  aria-label="Practice feedback"
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '1.05rem' }}>{feedback.feedbackHeadline}</strong>
                    <span className="hud-pill hud-pill--xp">
                      <Sparkles size={14} aria-hidden="true" />+{feedback.xpEarned} XP · Concept ~
                      {feedback.updatedMastery.masteryEstimate}% (±
                      {feedback.updatedMastery.uncertaintyMargin}%)
                    </span>
                  </div>

                  <p style={{ margin: '8px 0', fontSize: '0.93rem' }}>{feedback.feedbackDetail}</p>

                  {feedback.mistakeExplanation && (
                    <p style={{ margin: '8px 0', fontSize: '0.9rem', fontWeight: 600, color: 'var(--needs-practice)' }}>
                      Why to adjust: {feedback.mistakeExplanation}
                    </p>
                  )}

                  {feedback.newlyEarnedBadges.length > 0 && (
                    <div className="banner banner-success" style={{ marginTop: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Award size={18} aria-hidden="true" />
                        <span>
                          Badge Unlocked:{' '}
                          {feedback.newlyEarnedBadges.map((b: BadgeAward) => b.title).join(', ')}!
                        </span>
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleNextRecommended}
                    >
                      <span>Next Recommended Practice</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onReviewInExplorer(activeItem.conceptId)}
                    >
                      <span>Review Concept in Explorer</span>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SequencePuzzleEditor({
  item,
  order,
  onMove,
}: {
  item: SequencePuzzleItem;
  order: string[];
  onMove: (index: number, delta: -1 | 1) => void;
}) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
        <Puzzle size={16} aria-hidden="true" />
        <span>Use Move Up / Move Down buttons (keyboard-accessible) to place steps in order from 1 to {order.length}.</span>
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {order.map((stepId, idx) => {
          const stepObj = item.items.find((x) => x.id === stepId);
          return (
            <div key={stepId} className="sequence-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="hud-pill">{idx + 1}</span>
                <span>{stepObj?.text ?? stepId}</span>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={idx === 0}
                  onClick={() => onMove(idx, -1)}
                  aria-label={`Move step ${idx + 1} up`}
                >
                  <ArrowUp size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={idx === order.length - 1}
                  onClick={() => onMove(idx, 1)}
                  aria-label={`Move step ${idx + 1} down`}
                >
                  <ArrowDown size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MatchPuzzleEditor({
  item,
  selections,
  onChange,
}: {
  item: MatchPuzzleItem;
  selections: Record<string, string>;
  onChange: (pairId: string, rightOption: string) => void;
}) {
  // Deterministic shuffled right options so order doesn't match 1:1
  const rightOptions = useMemo(() => {
    return [...item.pairs]
      .map((p) => p.right)
      .sort((a, b) => a.localeCompare(b));
  }, [item.pairs]);

  return (
    <div className="match-grid">
      {item.pairs.map((pair) => (
        <div
          key={pair.id}
          className="card-muted"
          style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: 12, alignItems: 'center' }}
        >
          <strong>{pair.left}</strong>
          <div>
            <label htmlFor={`match-${pair.id}`} className="skip-link">
              Match for {pair.left}
            </label>
            <select
              id={`match-${pair.id}`}
              className="select"
              value={selections[pair.id] ?? ''}
              onChange={(e) => onChange(pair.id, e.target.value)}
            >
              <option value="">Choose matching mechanism…</option>
              {rightOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>
      ))}
    </div>
  );
}

function CrosswordGameEditor({
  item,
  gridValues,
  activeClueId,
  cellRefs,
  onSelectClue,
  onChangeCell,
  onRevealHint,
}: {
  item: CrosswordPracticeItem;
  gridValues: Record<string, string>;
  activeClueId: string;
  cellRefs: React.MutableRefObject<Record<string, HTMLInputElement | null>>;
  onSelectClue: (id: string) => void;
  onChangeCell: (key: string, val: string) => void;
  onRevealHint: () => void;
}) {
  // Build lookup maps for active cells, start numbers, and active clue highlight
  const cellMeta = useMemo(() => {
    const activeCells = new Map<string, { startNumber?: number; entryIds: string[] }>();
    for (const entry of item.entries) {
      for (let i = 0; i < entry.answer.length; i++) {
        const r = entry.direction === 'across' ? entry.row : entry.row + i;
        const c = entry.direction === 'across' ? entry.col + i : entry.col;
        const k = `${r},${c}`;
        const existing = activeCells.get(k) ?? { entryIds: [] };
        if (i === 0) existing.startNumber = entry.number;
        existing.entryIds.push(entry.id);
        activeCells.set(k, existing);
      }
    }
    return activeCells;
  }, [item]);

  const activeEntry = item.entries.find((e) => e.id === activeClueId) ?? item.entries[0];

  function focusCell(r: number, c: number) {
    const el = cellRefs.current[`${r},${c}`];
    if (el) el.focus();
  }

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
          <Grid size={16} aria-hidden="true" />
          <span>Click any clue or use arrow keys to navigate squares.</span>
        </div>
        <button type="button" className="btn btn-sm" onClick={onRevealHint}>
          <HelpCircle size={14} aria-hidden="true" />
          <span>Reveal 1 Hint Letter (No Penalty)</span>
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 18, alignItems: 'start' }}>
        <div style={{ overflowX: 'auto' }}>
          <div
            className="crossword-grid"
            style={{ gridTemplateColumns: `repeat(${item.cols}, auto)` }}
            role="grid"
            aria-label={item.title}
          >
            {Array.from({ length: item.rows }).map((_, r) =>
              Array.from({ length: item.cols }).map((__, c) => {
                const k = `${r},${c}`;
                const meta = cellMeta.get(k);
                if (!meta) {
                  return <div key={k} className="crossword-cell--blocked" aria-hidden="true" />;
                }
                const inActiveWord = activeEntry
                  ? meta.entryIds.includes(activeEntry.id)
                  : false;

                return (
                  <div
                    key={k}
                    className={`crossword-cell ${inActiveWord ? 'crossword-cell--active' : ''}`}
                  >
                    {meta.startNumber && <span className="crossword-num">{meta.startNumber}</span>}
                    <input
                      ref={(el) => {
                        cellRefs.current[k] = el;
                      }}
                      className="crossword-input"
                      maxLength={1}
                      value={gridValues[k] ?? ''}
                      aria-label={`Row ${r + 1}, Column ${c + 1}${meta.startNumber ? `, Clue ${meta.startNumber}` : ''}`}
                      onFocus={() => {
                        if (!meta.entryIds.includes(activeClueId)) {
                          onSelectClue(meta.entryIds[0]);
                        }
                      }}
                      onChange={(e) => {
                        const letter = e.target.value.toUpperCase().replace(/[^A-Z]/g, '');
                        onChangeCell(k, letter);
                        if (letter && activeEntry) {
                          const nextR = activeEntry.direction === 'across' ? r : r + 1;
                          const nextC = activeEntry.direction === 'across' ? c + 1 : c;
                          if (cellMeta.has(`${nextR},${nextC}`)) {
                            focusCell(nextR, nextC);
                          }
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowRight') focusCell(r, c + 1);
                        else if (e.key === 'ArrowLeft') focusCell(r, c - 1);
                        else if (e.key === 'ArrowDown') focusCell(r + 1, c);
                        else if (e.key === 'ArrowUp') focusCell(r - 1, c);
                        else if (e.key === 'Backspace' && !gridValues[k] && activeEntry) {
                          const prevR = activeEntry.direction === 'across' ? r : r - 1;
                          const prevC = activeEntry.direction === 'across' ? c - 1 : c;
                          focusCell(prevR, prevC);
                        }
                      }}
                    />
                  </div>
                );
              }),
            )}
          </div>
        </div>

        {/* Clues List */}
        <div style={{ display: 'grid', gap: 8 }}>
          {item.entries.map((entry) => {
            const isSelected = entry.id === activeEntry?.id;
            return (
              <button
                key={entry.id}
                type="button"
                className="concept-nav-btn"
                aria-pressed={isSelected}
                style={{
                  borderColor: isSelected ? 'var(--brand-primary)' : undefined,
                  background: isSelected ? 'var(--brand-soft)' : undefined,
                }}
                onClick={() => {
                  onSelectClue(entry.id);
                  focusCell(entry.row, entry.col);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700, color: 'var(--brand-primary)' }}>
                  <span>
                    {entry.number} {entry.direction.toUpperCase()}
                  </span>
                  <span>{entry.answer.length} letters</span>
                </div>
                <span style={{ fontSize: '0.9rem' }}>{entry.clue}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
