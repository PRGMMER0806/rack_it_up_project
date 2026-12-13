import type {
  CrosswordPracticeItem,
  MatchPuzzleItem,
  McqPracticeItem,
  PracticeItem,
  SequencePuzzleItem,
  TextOrVoicePracticeItem,
} from '../types';

export type SubmittedPracticePayload =
  | { format: 'mcq'; selectedOptionId: string }
  | { format: 'text'; text: string }
  | { format: 'voice'; transcript: string }
  | { format: 'puzzle'; puzzleKind: 'sequence'; orderedIds: string[] }
  | { format: 'puzzle'; puzzleKind: 'match'; pairs: Record<string, string> } // leftPairId -> selectedRightText
  | { format: 'crossword'; entryAnswers: Record<string, string> }; // entryId -> word

export interface RawEvaluation {
  score: number; // 0..1
  isCorrect: boolean;
  xpEarned: number; // Always >= 10 for honest attempt (never punitive!)
  feedbackHeadline: string;
  feedbackDetail: string;
  mistakeExplanation: string | null;
  matchedConcepts: string[];
  missingConcepts: string[];
}

function normalizeToken(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim();
}

export function evaluatePracticeSubmission(
  item: PracticeItem,
  submission: SubmittedPracticePayload,
): RawEvaluation {
  if (item.format === 'mcq' && submission.format === 'mcq') {
    return evaluateMcq(item, submission.selectedOptionId);
  }
  if (
    (item.format === 'text' || item.format === 'voice') &&
    (submission.format === 'text' || submission.format === 'voice')
  ) {
    const answerText =
      submission.format === 'text' ? submission.text : submission.transcript;
    return evaluateFreeResponse(item, answerText);
  }
  if (
    item.format === 'puzzle' &&
    item.puzzleKind === 'sequence' &&
    submission.format === 'puzzle' &&
    submission.puzzleKind === 'sequence'
  ) {
    return evaluateSequencePuzzle(item, submission.orderedIds);
  }
  if (
    item.format === 'puzzle' &&
    item.puzzleKind === 'match' &&
    submission.format === 'puzzle' &&
    submission.puzzleKind === 'match'
  ) {
    return evaluateMatchPuzzle(item, submission.pairs);
  }
  if (item.format === 'crossword' && submission.format === 'crossword') {
    return evaluateCrossword(item, submission.entryAnswers);
  }

  return {
    score: 0,
    isCorrect: false,
    xpEarned: 10,
    feedbackHeadline: 'Submission format mismatch',
    feedbackDetail: 'Please submit using the matching interactive control for this item.',
    mistakeExplanation: 'Submitted payload format did not match the exercise type.',
    matchedConcepts: [],
    missingConcepts: [],
  };
}

function evaluateMcq(item: McqPracticeItem, selectedOptionId: string): RawEvaluation {
  const chosen = item.options.find((o) => o.id === selectedOptionId);
  const correctOpt = item.options.find((o) => o.id === item.correctOptionId);
  const isCorrect = selectedOptionId === item.correctOptionId;

  if (isCorrect) {
    return {
      score: 1,
      isCorrect: true,
      xpEarned: item.isChallenge ? 45 : 30,
      feedbackHeadline: 'Spot on — principle verified!',
      feedbackDetail: item.explanation,
      mistakeExplanation: null,
      matchedConcepts: [correctOpt?.label ?? 'Core principle'],
      missingConcepts: [],
    };
  }

  return {
    score: 0.25,
    isCorrect: false,
    xpEarned: 15, // Reward honest attempt + diagnostic reflection
    feedbackHeadline: 'Good intuition check — let’s unpack the misconception',
    feedbackDetail: item.explanation,
    mistakeExplanation:
      chosen?.distractorFeedback ||
      `That choice misses a key constraint. The stronger answer is: "${correctOpt?.label ?? ''}".`,
    matchedConcepts: [],
    missingConcepts: [correctOpt?.label ?? 'Correct mechanism'],
  };
}

function evaluateFreeResponse(
  item: TextOrVoicePracticeItem,
  rawAnswer: string,
): RawEvaluation {
  const answer = normalizeToken(rawAnswer);
  if (!answer || answer.length < 8) {
    return {
      score: 0.2,
      isCorrect: false,
      xpEarned: 15,
      feedbackHeadline: 'Too brief to evaluate your reasoning yet',
      feedbackDetail: `Try writing or speaking 2–3 sentences covering: ${item.guidance}`,
      mistakeExplanation:
        'A single phrase doesn’t show *why* the mechanism works—include cause and effect.',
      matchedConcepts: [],
      missingConcepts: item.expectedKeyConcepts.slice(0, 4),
    };
  }

  const matched: string[] = [];
  const missing: string[] = [];

  for (const kw of item.expectedKeyConcepts) {
    const cleanKw = normalizeToken(kw);
    if (answer.includes(cleanKw)) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const coverageRatio =
    item.expectedKeyConcepts.length > 0
      ? matched.length / item.expectedKeyConcepts.length
      : 0.6;
  const wordCount = answer.split(/\s+/).length;
  const elaborationBonus = wordCount >= 18 ? 0.12 : wordCount >= 10 ? 0.06 : 0;
  const score = Math.min(1, Math.max(0.25, Number((coverageRatio + elaborationBonus).toFixed(2))));
  const isCorrect = score >= 0.62;

  if (isCorrect) {
    return {
      score,
      isCorrect: true,
      xpEarned: item.isChallenge ? 55 : 40,
      feedbackHeadline:
        score >= 0.85
          ? 'Clear, thorough explanation!'
          : 'Solid explanation — one extra nuance to sharpen',
      feedbackDetail: `${item.explanation} Sample strong framing: "${item.sampleStrongAnswer}"`,
      mistakeExplanation:
        missing.length > 0
          ? `To make your answer even sharper next time, explicitly weave in: ${missing.slice(0, 3).join(', ')}.`
          : null,
      matchedConcepts: matched,
      missingConcepts: missing.slice(0, 3),
    };
  }

  return {
    score,
    isCorrect: false,
    xpEarned: 20,
    feedbackHeadline: 'Partial signal — let’s connect the missing links',
    feedbackDetail: `${item.explanation} Compare with this strong framing: "${item.sampleStrongAnswer}"`,
    mistakeExplanation: `You touched on ${matched.length > 0 ? matched.join(', ') : 'the general area'}, but missed key causal pieces (${missing.slice(0, 4).join(', ')}).`,
    matchedConcepts: matched,
    missingConcepts: missing.slice(0, 4),
  };
}

function evaluateSequencePuzzle(
  item: SequencePuzzleItem,
  orderedIds: string[],
): RawEvaluation {
  const total = item.correctOrder.length;
  let exactMatches = 0;
  for (let i = 0; i < total; i++) {
    if (orderedIds[i] === item.correctOrder[i]) {
      exactMatches += 1;
    }
  }
  const score = total > 0 ? Number((exactMatches / total).toFixed(2)) : 0;
  const isCorrect = exactMatches === total;

  if (isCorrect) {
    return {
      score: 1,
      isCorrect: true,
      xpEarned: 40,
      feedbackHeadline: 'Sequence locked in cleanly!',
      feedbackDetail: item.explanation,
      mistakeExplanation: null,
      matchedConcepts: ['Full causal ordering'],
      missingConcepts: [],
    };
  }

  const firstMismatchIndex = item.correctOrder.findIndex((id, idx) => orderedIds[idx] !== id);
  const expectedItem = item.items.find((i) => i.id === item.correctOrder[firstMismatchIndex]);

  return {
    score: Math.max(0.25, score),
    isCorrect: false,
    xpEarned: 20,
    feedbackHeadline: `${exactMatches} of ${total} steps in the right position`,
    feedbackDetail: item.explanation,
    mistakeExplanation: expectedItem
      ? `Check step #${firstMismatchIndex + 1}: "${expectedItem.text}" belongs earlier in the chain.`
      : 'Check prerequisite dependencies between adjacent steps.',
    matchedConcepts: [`${exactMatches}/${total} step positions`],
    missingConcepts: ['Dependency ordering'],
  };
}

function evaluateMatchPuzzle(
  item: MatchPuzzleItem,
  pairs: Record<string, string>,
): RawEvaluation {
  const total = item.pairs.length;
  let correct = 0;
  const wrongPairs: string[] = [];

  for (const pair of item.pairs) {
    if (pairs[pair.id] === pair.right) {
      correct += 1;
    } else {
      wrongPairs.push(`${pair.left} -> ${pair.right}`);
    }
  }

  const score = total > 0 ? Number((correct / total).toFixed(2)) : 0;
  const isCorrect = correct === total;

  if (isCorrect) {
    return {
      score: 1,
      isCorrect: true,
      xpEarned: 45,
      feedbackHeadline: 'Every mechanism paired accurately!',
      feedbackDetail: item.explanation,
      mistakeExplanation: null,
      matchedConcepts: item.pairs.map((p) => p.left),
      missingConcepts: [],
    };
  }

  return {
    score: Math.max(0.25, score),
    isCorrect: false,
    xpEarned: 20,
    feedbackHeadline: `${correct} of ${total} connections matched`,
    feedbackDetail: item.explanation,
    mistakeExplanation: `Review these pairings: ${wrongPairs.slice(0, 2).join(' | ')}.`,
    matchedConcepts: [`${correct}/${total} matches`],
    missingConcepts: wrongPairs,
  };
}

function evaluateCrossword(
  item: CrosswordPracticeItem,
  entryAnswers: Record<string, string>,
): RawEvaluation {
  const total = item.entries.length;
  let solvedCount = 0;
  let letterHits = 0;
  let letterTotal = 0;
  const missedWords: string[] = [];

  for (const entry of item.entries) {
    const submitted = (entryAnswers[entry.id] ?? '').toUpperCase().replace(/[^A-Z]/g, '');
    const target = entry.answer.toUpperCase();
    letterTotal += target.length;
    for (let i = 0; i < target.length; i++) {
      if (submitted[i] === target[i]) letterHits += 1;
    }
    if (submitted === target) {
      solvedCount += 1;
    } else {
      missedWords.push(`${entry.number} ${entry.direction.toUpperCase()} (${entry.answer}): ${entry.explanation}`);
    }
  }

  const score =
    letterTotal > 0 ? Number((letterHits / letterTotal).toFixed(2)) : 0;
  const isCorrect = solvedCount === total;

  if (isCorrect) {
    return {
      score: 1,
      isCorrect: true,
      xpEarned: 60,
      feedbackHeadline: 'Crossword complete — vocabulary connected!',
      feedbackDetail: item.explanation,
      mistakeExplanation: null,
      matchedConcepts: item.entries.map((e) => e.answer),
      missingConcepts: [],
    };
  }

  return {
    score: Math.max(0.2, score),
    isCorrect: false,
    xpEarned: 25,
    feedbackHeadline: `Solved ${solvedCount} of ${total} clues (${Math.round(score * 100)}% letters matched)`,
    feedbackDetail: item.explanation,
    mistakeExplanation:
      missedWords.length > 0
        ? `Check these clues next: ${missedWords.slice(0, 2).join(' • ')}`
        : null,
    matchedConcepts: [`${solvedCount}/${total} words`],
    missingConcepts: missedWords.slice(0, 2),
  };
}
