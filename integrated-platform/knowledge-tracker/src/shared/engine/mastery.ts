import type {
  BadgeAward,
  ConceptMasteryState,
  ConceptStatus,
  ConfidenceTier,
  DailyQuest,
  KnowledgeNode,
  LearnerLevel,
  PracticeFormat,
  PracticeItem,
  TopicGraph,
} from '../types';

export interface MasteryTransparencySpec {
  explorerWeightPercent: number;
  practiceWeightPercent: number;
  masteredThreshold: number;
  requiredDistinctFormats: number;
  minimumEvidenceForMastery: number;
  summary: string;
  rules: string[];
}

export const MASTERY_TRANSPARENCY_SPEC: MasteryTransparencySpec = {
  explorerWeightPercent: 25,
  practiceWeightPercent: 75,
  masteredThreshold: 80,
  requiredDistinctFormats: 2,
  minimumEvidenceForMastery: 2,
  summary:
    'Mastery is always shown as an estimate with an uncertainty range (±%), never false certainty. Reading Explorer builds familiarity (up to 25%), while varied Testing formats confirm durable understanding (up to 75%).',
  rules: [
    'Explorer completion alone caps at 25% ("Exploring")—you cannot reach Mastered from passive reading alone.',
    'Testing uses a recency-weighted score across attempts, giving slightly higher signal to generative answers (Text, Voice, Puzzles, Crosswords) than single Multiple-Choice checks.',
    'A concept reaches "Mastered" only when Estimated Mastery >= 80% AND verified across at least 2 distinct practice formats.',
    'Mistakes never subtract XP; instead, low recent scores flag the concept as "Needs Practice" with an explicit reason and adapted hint.',
    'Uncertainty narrows as evidence grows (±28% untested -> ±22% 1 check -> ±14% 2–3 checks -> ±7% 4+ checks across 2+ formats) and widens gently if concepts sit unreviewed.',
  ],
};

const FORMAT_SIGNAL_WEIGHT: Record<PracticeFormat, number> = {
  mcq: 0.9,
  crossword: 1.0,
  puzzle: 1.05,
  text: 1.15,
  voice: 1.15,
};

export function createInitialConceptMastery(
  conceptId: string,
  nowIso = new Date().toISOString(),
): ConceptMasteryState {
  return {
    conceptId,
    status: 'unexplored',
    masteryEstimate: 0,
    uncertaintyMargin: 28,
    confidenceTier: 'early',
    explorerCoverage: 0,
    completedSubtopics: [],
    practiceAttemptsCount: 0,
    correctAttemptsCount: 0,
    formatsPracticed: [],
    recentScores: [],
    needsPracticeReason: null,
    lastPracticedAt: null,
    updatedAt: nowIso,
  };
}

export function computeConfidenceTier(
  attemptsCount: number,
  distinctFormats: number,
): { tier: ConfidenceTier; baseMargin: number } {
  if (attemptsCount >= 4 && distinctFormats >= 2) {
    return { tier: 'strong', baseMargin: 7 };
  }
  if (attemptsCount >= 2) {
    return { tier: 'moderate', baseMargin: 14 };
  }
  if (attemptsCount === 1) {
    return { tier: 'early', baseMargin: 22 };
  }
  return { tier: 'early', baseMargin: 28 };
}

export function recomputeConceptMastery(params: {
  current: ConceptMasteryState;
  node: KnowledgeNode;
  completedSubtopics?: string[];
  newAttempt?: {
    format: PracticeFormat;
    score: number; // 0..1
    isCorrect: boolean;
  };
  nowIso?: string;
}): ConceptMasteryState {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const completedSubtopics = Array.from(
    new Set(params.completedSubtopics ?? params.current.completedSubtopics),
  );
  const totalSubtopics = Math.max(1, params.node.subtopics.length);
  const explorerCoverage = Math.min(1, completedSubtopics.length / totalSubtopics);

  let practiceAttemptsCount = params.current.practiceAttemptsCount;
  let correctAttemptsCount = params.current.correctAttemptsCount;
  const formatsPracticed = new Set<PracticeFormat>(params.current.formatsPracticed);
  let recentScores = [...params.current.recentScores];
  let lastPracticedAt = params.current.lastPracticedAt;

  if (params.newAttempt) {
    practiceAttemptsCount += 1;
    if (params.newAttempt.isCorrect) {
      correctAttemptsCount += 1;
    }
    formatsPracticed.add(params.newAttempt.format);
    const weightedScore = Math.min(
      1,
      params.newAttempt.score * FORMAT_SIGNAL_WEIGHT[params.newAttempt.format],
    );
    recentScores = [...recentScores, Number(weightedScore.toFixed(3))].slice(-6);
    lastPracticedAt = nowIso;
  }

  // Recency-weighted practice average (most recent attempts carry higher weight)
  let practiceScore = 0;
  if (recentScores.length > 0) {
    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = 0; i < recentScores.length; i++) {
      const recencyWeight = i + 1;
      weightedSum += recentScores[i] * recencyWeight;
      weightTotal += recencyWeight;
    }
    practiceScore = weightedSum / weightTotal;
  }

  // Format breadth bonus (up to +5% inside practice portion when practicing multiple formats)
  const formatBonus = formatsPracticed.size >= 2 ? 0.05 : 0;
  const effectivePractice = Math.min(1, practiceScore + (practiceAttemptsCount > 0 ? formatBonus : 0));

  const explorerPoints = explorerCoverage * 25;
  const practicePoints = practiceAttemptsCount > 0 ? effectivePractice * 75 : 0;
  const masteryEstimate = Math.round(Math.min(100, explorerPoints + practicePoints));

  const { tier, baseMargin } = computeConfidenceTier(
    practiceAttemptsCount,
    formatsPracticed.size,
  );

  // Determine status & explicit reason if needs practice
  let status: ConceptStatus = 'unexplored';
  let needsPracticeReason: string | null = null;

  const latestScore = recentScores.length > 0 ? recentScores[recentScores.length - 1] : null;
  const recentAvg =
    recentScores.length > 0
      ? recentScores.reduce((acc, s) => acc + s, 0) / recentScores.length
      : 0;

  if (practiceAttemptsCount === 0 && explorerCoverage === 0) {
    status = 'unexplored';
  } else if (practiceAttemptsCount === 0 && explorerCoverage > 0) {
    status = 'exploring';
  } else if (
    (latestScore !== null && latestScore < 0.6) ||
    recentAvg < 0.62
  ) {
    status = 'needs_practice';
    if (latestScore !== null && latestScore < 0.6) {
      needsPracticeReason =
        'Your latest check showed a misconception or missing key idea—one focused review and a fresh retry will strengthen it.';
    } else {
      needsPracticeReason =
        'Recent practice accuracy is still below 62%; try switching formats (e.g. Explorer review + Puzzle or Text explanation).';
    }
  } else if (
    masteryEstimate >= MASTERY_TRANSPARENCY_SPEC.masteredThreshold &&
    practiceAttemptsCount >= MASTERY_TRANSPARENCY_SPEC.minimumEvidenceForMastery &&
    formatsPracticed.size >= MASTERY_TRANSPARENCY_SPEC.requiredDistinctFormats
  ) {
    status = 'mastered';
  } else {
    status = 'developing';
  }

  return {
    conceptId: params.node.id,
    status,
    masteryEstimate,
    uncertaintyMargin: baseMargin,
    confidenceTier: tier,
    explorerCoverage: Number(explorerCoverage.toFixed(2)),
    completedSubtopics,
    practiceAttemptsCount,
    correctAttemptsCount,
    formatsPracticed: Array.from(formatsPracticed),
    recentScores,
    needsPracticeReason,
    lastPracticedAt,
    updatedAt: nowIso,
  };
}

/**
 * Periodic spaced-repetition confidence update executed by Cloudflare Cron Trigger.
 * Widens uncertainty gently on stale concepts and flags previously mastered concepts
 * for refresh if untouched for >10 days.
 */
export function applyRetentionDecay(
  current: ConceptMasteryState,
  nowMs = Date.now(),
): { updated: ConceptMasteryState; changed: boolean } {
  if (!current.lastPracticedAt || current.practiceAttemptsCount === 0) {
    return { updated: current, changed: false };
  }

  const lastMs = Date.parse(current.lastPracticedAt);
  if (Number.isNaN(lastMs)) {
    return { updated: current, changed: false };
  }

  const daysElapsed = Math.max(0, (nowMs - lastMs) / (1000 * 60 * 60 * 24));
  if (daysElapsed < 3) {
    return { updated: current, changed: false };
  }

  const extraUncertainty = Math.min(16, Math.floor((daysElapsed - 2) * 1.5));
  const { baseMargin } = computeConfidenceTier(
    current.practiceAttemptsCount,
    current.formatsPracticed.length,
  );
  const newMargin = Math.min(28, baseMargin + extraUncertainty);
  const decayPenalty = daysElapsed >= 10 ? Math.min(14, Math.floor((daysElapsed - 9) * 2)) : 0;
  const newEstimate = Math.max(20, current.masteryEstimate - decayPenalty);

  let newStatus = current.status;
  let newReason = current.needsPracticeReason;
  let newTier = current.confidenceTier;

  if (daysElapsed >= 10 && current.status === 'mastered') {
    newStatus = 'needs_practice';
    newReason = `It has been ${Math.floor(daysElapsed)} days since your last check—try a quick spaced-repetition refresh to confirm retention.`;
    newTier = 'moderate';
  }

  if (
    newMargin === current.uncertaintyMargin &&
    newEstimate === current.masteryEstimate &&
    newStatus === current.status
  ) {
    return { updated: current, changed: false };
  }

  return {
    changed: true,
    updated: {
      ...current,
      masteryEstimate: newEstimate,
      uncertaintyMargin: newMargin,
      confidenceTier: newTier,
      status: newStatus,
      needsPracticeReason: newReason,
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

export interface TopicProgressSummary {
  overallMastery: number;
  overallUncertainty: number;
  masteredCount: number;
  needsPracticeCount: number;
  developingCount: number;
  exploringCount: number;
  unexploredCount: number;
  readyNextConceptIds: string[];
  recommendedConceptId: string;
}

export function computeTopicSummary(
  topic: TopicGraph,
  masteryByConcept: Record<string, ConceptMasteryState>,
): TopicProgressSummary {
  const nodes = topic.nodes;
  let sumMastery = 0;
  let sumUncertainty = 0;
  let masteredCount = 0;
  let needsPracticeCount = 0;
  let developingCount = 0;
  let exploringCount = 0;
  let unexploredCount = 0;

  for (const node of nodes) {
    const state = masteryByConcept[node.id] ?? createInitialConceptMastery(node.id);
    sumMastery += state.masteryEstimate;
    sumUncertainty += state.uncertaintyMargin;
    switch (state.status) {
      case 'mastered':
        masteredCount += 1;
        break;
      case 'needs_practice':
        needsPracticeCount += 1;
        break;
      case 'developing':
        developingCount += 1;
        break;
      case 'exploring':
        exploringCount += 1;
        break;
      default:
        unexploredCount += 1;
        break;
    }
  }

  const prereqsByNode = new Map<string, string[]>();
  for (const edge of topic.edges) {
    if (edge.relation === 'requires') {
      const list = prereqsByNode.get(edge.to) ?? [];
      list.push(edge.from);
      prereqsByNode.set(edge.to, list);
    }
  }

  const readyNextConceptIds: string[] = [];
  for (const node of nodes) {
    const state = masteryByConcept[node.id] ?? createInitialConceptMastery(node.id);
    if (state.status === 'mastered') continue;
    const prereqs = prereqsByNode.get(node.id) ?? [];
    const prereqsReady = prereqs.every((pid) => {
      const ps = masteryByConcept[pid];
      return ps && (ps.status === 'mastered' || ps.masteryEstimate >= 60);
    });
    if (prereqsReady) {
      readyNextConceptIds.push(node.id);
    }
  }

  // Recommend Needs Practice first, then Developing, then Ready Next, then first node
  const needsPracticeNode = nodes.find(
    (n) => masteryByConcept[n.id]?.status === 'needs_practice',
  );
  const developingNode = nodes.find(
    (n) => masteryByConcept[n.id]?.status === 'developing',
  );
  const recommendedConceptId =
    needsPracticeNode?.id ??
    developingNode?.id ??
    readyNextConceptIds[0] ??
    nodes[0]?.id ??
    '';

  return {
    overallMastery: nodes.length > 0 ? Math.round(sumMastery / nodes.length) : 0,
    overallUncertainty: nodes.length > 0 ? Math.round(sumUncertainty / nodes.length) : 28,
    masteredCount,
    needsPracticeCount,
    developingCount,
    exploringCount,
    unexploredCount,
    readyNextConceptIds,
    recommendedConceptId,
  };
}

/**
 * Selects and orders practice items adaptively based on concept mastery,
 * learner level, and variety of formats.
 */
export function selectAdaptivePracticeQueue(params: {
  topic: TopicGraph;
  masteryByConcept: Record<string, ConceptMasteryState>;
  level: LearnerLevel;
  includeChallenges?: boolean;
}): PracticeItem[] {
  const { topic, masteryByConcept, level, includeChallenges = true } = params;
  const items = topic.practiceItems.filter(
    (item) => includeChallenges || !item.isChallenge,
  );

  const levelRank: Record<LearnerLevel, number> = {
    beginner: 0,
    intermediate: 1,
    advanced: 2,
  };

  return [...items].sort((a, b) => {
    const ma = masteryByConcept[a.conceptId] ?? createInitialConceptMastery(a.conceptId);
    const mb = masteryByConcept[b.conceptId] ?? createInitialConceptMastery(b.conceptId);

    const priorityScore = (item: PracticeItem, m: ConceptMasteryState) => {
      let score = 0;
      if (m.status === 'needs_practice') score += 100;
      else if (m.status === 'developing') score += 60;
      else if (m.status === 'exploring') score += 45;
      else if (m.status === 'unexplored') score += 20;
      else if (m.status === 'mastered') score -= 30;

      // Boost formats not yet practiced on this concept
      if (!m.formatsPracticed.includes(item.format)) {
        score += 35;
      }

      // Match difficulty proximity to learner's calibrated level
      const diffDelta = Math.abs(levelRank[item.difficulty] - levelRank[level]);
      score -= diffDelta * 12;

      if (item.isChallenge && level !== 'advanced' && m.masteryEstimate < 70) {
        score -= 20;
      }
      return score;
    };

    return priorityScore(b, mb) - priorityScore(a, ma);
  });
}

export function createInitialQuests(topicTitle: string): DailyQuest[] {
  return [
    {
      id: 'quest-explore',
      title: 'Map the Territory',
      description: `Read and mark 2 subtopics complete in ${topicTitle} Explorer`,
      target: 2,
      progress: 0,
      completed: false,
      xpReward: 40,
    },
    {
      id: 'quest-variety',
      title: 'Multi-Format Thinker',
      description: 'Try 2 different Testing formats (e.g. Quiz + Puzzle, Text, Voice, or Crossword)',
      target: 2,
      progress: 0,
      completed: false,
      xpReward: 60,
    },
    {
      id: 'quest-mastery',
      title: 'Anchor a Concept',
      description: 'Bring at least 1 concept in the Knowledge Graph to Mastered status',
      target: 1,
      progress: 0,
      completed: false,
      xpReward: 80,
    },
  ];
}

export function evaluateBadges(params: {
  existingBadges: BadgeAward[];
  totalAttempts: number;
  formatsUsedAcrossTopic: PracticeFormat[];
  masteredCount: number;
  passedChallenge: boolean;
  completedCrossword: boolean;
  nowIso?: string;
}): BadgeAward[] {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const owned = new Set(params.existingBadges.map((b) => b.id));
  const newlyEarned: BadgeAward[] = [];

  const maybeAdd = (id: string, title: string, description: string, icon: string) => {
    if (!owned.has(id)) {
      newlyEarned.push({ id, title, description, icon, earnedAt: nowIso });
    }
  };

  if (params.totalAttempts >= 1) {
    maybeAdd(
      'first-spark',
      'First Hypothesis',
      'Completed your first active practice check and calibrated the Knowledge Graph.',
      'sparkles',
    );
  }
  if (params.formatsUsedAcrossTopic.length >= 3) {
    maybeAdd(
      'polyglot-learner',
      'Multi-Modal Explorer',
      'Practiced across at least 3 distinct assessment formats.',
      'compass',
    );
  }
  if (params.completedCrossword) {
    maybeAdd(
      'crossword-architect',
      'Crossword Connector',
      'Solved a concept crossword linking key domain terms.',
      'grid',
    );
  }
  if (params.masteredCount >= 1) {
    maybeAdd(
      'concept-anchor',
      'Concept Anchor',
      'Earned multi-format mastery (>=80% across 2+ formats) on a concept.',
      'award',
    );
  }
  if (params.passedChallenge) {
    maybeAdd(
      'deep-diver',
      'Deep Synthesis Challenger',
      'Completed an optional mastery synthesis challenge.',
      'flame',
    );
  }

  return newlyEarned;
}
