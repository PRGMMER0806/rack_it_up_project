import { describe, expect, it } from 'vitest';
import { machineLearningTopic } from '../src/shared/curriculum/topics/machine-learning';
import {
  applyRetentionDecay,
  createInitialConceptMastery,
  recomputeConceptMastery,
} from '../src/shared/engine/mastery';

describe('Mastery estimation with uncertainty & non-punitive behavior', () => {
  const node = machineLearningTopic.nodes[0];

  it('caps passive Explorer completion at 25% and never grants Mastered without Testing', () => {
    let state = createInitialConceptMastery(node.id);
    state = recomputeConceptMastery({
      current: state,
      node,
      completedSubtopics: node.subtopics.map((s) => s.id),
    });

    expect(state.status).toBe('exploring');
    expect(state.masteryEstimate).toBe(25);
    expect(state.uncertaintyMargin).toBe(28);
  });

  it('requires >= 2 distinct practice formats before marking Mastered', () => {
    let state = createInitialConceptMastery(node.id);
    state = recomputeConceptMastery({
      current: state,
      node,
      completedSubtopics: node.subtopics.map((s) => s.id),
    });

    // Two perfect MCQs (same format) should stay developing, NOT mastered
    state = recomputeConceptMastery({
      current: state,
      node,
      newAttempt: { format: 'mcq', score: 1, isCorrect: true },
    });
    state = recomputeConceptMastery({
      current: state,
      node,
      newAttempt: { format: 'mcq', score: 1, isCorrect: true },
    });

    expect(state.status).toBe('developing');
    expect(state.formatsPracticed).toEqual(['mcq']);

    // Adding a second distinct format (puzzle) unlocks mastered
    state = recomputeConceptMastery({
      current: state,
      node,
      newAttempt: { format: 'puzzle', score: 1, isCorrect: true },
    });
    expect(state.status).toBe('mastered');
    expect(state.masteryEstimate).toBeGreaterThanOrEqual(80);
    expect(state.uncertaintyMargin).toBe(14);
  });

  it('flags needs_practice with a helpful explanation on weak attempts', () => {
    let state = createInitialConceptMastery(node.id);
    state = recomputeConceptMastery({
      current: state,
      node,
      newAttempt: { format: 'mcq', score: 0.25, isCorrect: false },
    });

    expect(state.status).toBe('needs_practice');
    expect(state.needsPracticeReason).toBeTruthy();
  });

  it('widens uncertainty and flags stale mastered concepts on spaced-repetition decay', () => {
    const oldDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const mastered = {
      ...createInitialConceptMastery(node.id),
      status: 'mastered' as const,
      masteryEstimate: 92,
      uncertaintyMargin: 7,
      confidenceTier: 'strong' as const,
      practiceAttemptsCount: 4,
      formatsPracticed: ['mcq' as const, 'text' as const],
      lastPracticedAt: oldDate,
    };

    const decayed = applyRetentionDecay(mastered, Date.now());
    expect(decayed.changed).toBe(true);
    expect(decayed.updated.uncertaintyMargin).toBeGreaterThan(7);
    expect(decayed.updated.status).toBe('needs_practice');
    expect(decayed.updated.needsPracticeReason).toContain('days');
  });
});
