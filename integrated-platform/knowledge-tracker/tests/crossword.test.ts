import { describe, expect, it } from 'vitest';
import { CURATED_TOPICS } from '../src/shared/curriculum';
import { synthesizeCustomTopicGraph } from '../src/shared/curriculum/custom-synthesizer';
import { validateCrossword } from '../src/shared/curriculum/crossword-builder';
import type { CrosswordPracticeItem } from '../src/shared/types';

describe('Crossword integrity across curated and custom topics', () => {
  it('validates every curated topic crossword with zero conflicts', () => {
    for (const topic of CURATED_TOPICS) {
      const crosswords = topic.practiceItems.filter(
        (item): item is CrosswordPracticeItem => item.format === 'crossword',
      );
      expect(crosswords.length).toBeGreaterThanOrEqual(1);
      for (const cw of crosswords) {
        const res = validateCrossword(cw);
        expect(res.errors, `${topic.id} crossword errors`).toEqual([]);
        expect(res.valid).toBe(true);
        expect(cw.entries.length).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('validates dynamically synthesized custom topic crosswords cleanly', () => {
    const samples = ['Quantum Computing', 'Spanish Grammar', 'Rust Ownership'];
    for (const title of samples) {
      const topic = synthesizeCustomTopicGraph(title, 'build confidence');
      const cw = topic.practiceItems.find(
        (item): item is CrosswordPracticeItem => item.format === 'crossword',
      );
      expect(cw).toBeDefined();
      if (cw) {
        const res = validateCrossword(cw);
        expect(res.errors, `${title} crossword errors`).toEqual([]);
        expect(res.valid).toBe(true);
      }
    }
  });
});
