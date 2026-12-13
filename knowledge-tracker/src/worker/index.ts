import { Hono } from 'hono';
import type {
  ChatMessage,
  ConversationMode,
  LearnerLevel,
  LearnerPreferences,
  LearningStyle,
  PracticeAttemptRecord,
  PracticeFormat,
  PracticeEvaluationResult,
  PreferredPace,
  ProgressSnapshot,
  TopicWorkspacePayload,
} from '../shared/types';
import { CURATED_TOPICS, getCuratedTopicById, resolveTopicFromQuery } from '../shared/curriculum';
import { synthesizeCustomTopicGraph } from '../shared/curriculum/custom-synthesizer';
import {
  advanceOnboardingSession,
  confirmOnboardingLevel,
  createOnboardingSession,
} from '../shared/engine/onboarding';
import {
  computeTopicSummary,
  createInitialQuests,
  evaluateBadges,
  MASTERY_TRANSPARENCY_SPEC,
  recomputeConceptMastery,
  selectAdaptivePracticeQueue,
} from '../shared/engine/mastery';
import {
  evaluatePracticeSubmission,
  type SubmittedPracticePayload,
} from '../shared/engine/evaluator';
import {
  detectActiveTutorEngine,
  enhanceFreeResponseEvaluation,
  generateExplorerTutorReply,
} from './ai-adapter';
import {
  buildInitialTopicState,
  D1TutorRepository,
  extractFormatsAcrossTopic,
  type TutorRepository,
} from './repository';
import type { WorkerEnv } from './types';

type AppVariables = {
  repo: TutorRepository;
  learnerId: string;
};

function resolveIntegratedTopic(query: string, goalWhy?: string): { topic: (typeof CURATED_TOPICS)[number]; matchedCurated: boolean } {
  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const exact = CURATED_TOPICS.find(
    (item) => item.id.toLowerCase() === normalized || item.title.toLowerCase() === normalized,
  );
  if (exact) return { topic: exact, matchedCurated: true };
  const candidates: Array<[RegExp, string]> = [
    [/\b(machine learning|deep learning|neural network|gradient descent|data science)\b/, 'machine-learning-foundations'],
    [/\btypescript\b|\bjavascript\b|\basync\b|\bpromise(?:s)?\b|\bevent loop\b/, 'typescript-async-systems'],
    [/\bsystem design\b|\bdistributed system(?:s)?\b|\bscalability\b|\bcaching\b|\bbackend architecture\b/, 'distributed-system-design'],
    [/\bpersonal finance\b|\binvesting\b|\bbudget(?:ing)?\b|\bindex fund(?:s)?\b|\bretirement\b/, 'personal-finance-investing'],
  ];
  for (const [pattern, topicId] of candidates) {
    if (pattern.test(normalized)) {
      const curated = getCuratedTopicById(topicId);
      if (curated) return { topic: curated, matchedCurated: true };
    }
  }
  return { topic: synthesizeCustomTopicGraph(query, goalWhy), matchedCurated: false };
}

function makeSnapshot(params: {
  topicId: string;
  eventLabel: string;
  topic: NonNullable<Awaited<ReturnType<TutorRepository['getTopicForLearner']>>>;
  masteryMap: Awaited<ReturnType<TutorRepository['getMasteryMap']>>;
}): ProgressSnapshot {
  const summary = computeTopicSummary(params.topic, params.masteryMap);
  const conceptBreakdown: Record<string, number> = {};
  for (const node of params.topic.nodes) {
    conceptBreakdown[node.id] = params.masteryMap[node.id]?.masteryEstimate ?? 0;
  }
  return {
    id: `snap-${crypto.randomUUID().slice(0, 10)}`,
    topicId: params.topicId,
    overallMastery: summary.overallMastery,
    overallUncertainty: summary.overallUncertainty,
    masteredCount: summary.masteredCount,
    needsPracticeCount: summary.needsPracticeCount,
    eventLabel: params.eventLabel,
    conceptBreakdown,
    createdAt: new Date().toISOString(),
  };
}

export function createApiApp(customRepo?: TutorRepository) {
  const app = new Hono<{ Bindings: WorkerEnv; Variables: AppVariables }>();

  app.onError((err, c) => {
    console.error(
      JSON.stringify({
        event: 'api_error',
        method: c.req.method,
        path: c.req.path,
        error: err instanceof Error ? err.message : String(err),
      }),
    );
    return c.json({ error: 'Internal server error' }, 500);
  });

  // Resolve repository & pseudonymous learner ID cleanly per request
  app.use('/api/*', async (c, next) => {
    const start = Date.now();
    const repo = customRepo ?? new D1TutorRepository(c.env.DB, c.env.TUTOR_CACHE);
    const rawId = c.req.header('X-Learner-Id')?.trim();
    const learnerId =
      rawId && /^[a-zA-Z0-9_-]{8,64}$/.test(rawId) ? rawId : 'guest-default-learner';
    c.set('repo', repo);
    c.set('learnerId', learnerId);
    await next();
    console.log(
      JSON.stringify({
        event: 'api_request',
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Date.now() - start,
      }),
    );
  });

  app.get('/api/health', (c) => {
    return c.json({
      ok: true,
      app: c.env?.APP_NAME ?? 'LuminaGraph',
      tutorEngineMode: detectActiveTutorEngine(c.env ?? {}),
      masterySpec: MASTERY_TRANSPARENCY_SPEC,
      timestamp: new Date().toISOString(),
    });
  });

  // Integration bridge: build a Knowledge Tracker graph from the profile already
  // elicited by Personalization, without asking the learner to repeat onboarding.
  app.post('/api/integration/curriculum', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const body = (await c.req.json().catch(() => ({}))) as {
      topic?: string;
      goalWhy?: string;
      level?: LearnerLevel;
      preferredPace?: PreferredPace;
      learningStyle?: LearningStyle;
    };
    const topicQuery = body.topic?.trim();
    if (!topicQuery) return c.json({ error: 'A learning topic is required.' }, 400);
    const level: LearnerLevel =
      body.level === 'intermediate' || body.level === 'advanced' ? body.level : 'beginner';
    const { topic, matchedCurated } = resolveIntegratedTopic(topicQuery, body.goalWhy);
    if (!matchedCurated) await repo.saveCustomTopic(learnerId, topic);
    const learner = await repo.getOrCreateLearner(learnerId);
    await repo.updateLearner({ ...learner, activeTopicId: topic.id, lastActiveAt: new Date().toISOString() });
    const existingState = await repo.getTopicState(learnerId, topic.id);
    const topicState = buildInitialTopicState({
      learnerId,
      topic,
      level,
      goalWhy: body.goalWhy ?? '',
      preferredPace: body.preferredPace ?? 'steady',
      learningStyle: body.learningStyle ?? 'visual',
    });
    if (existingState) {
      topicState.navigationTrail = existingState.navigationTrail;
      topicState.conceptBookmarks = existingState.conceptBookmarks;
      topicState.dailyQuests = existingState.dailyQuests;
    }
    await repo.saveTopicState(topicState);
    return c.json({
      learnerId,
      topicId: topic.id,
      level,
      topic,
      sequence: [...topic.nodes].sort((a, b) => a.layer - b.layer),
      relationships: topic.edges,
    });
  });

  // Engagement sends only completed, evaluated activity evidence here. Module
  // viewing or module completion never changes Knowledge Tracker mastery.
  app.post('/api/integration/activity', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const body = (await c.req.json().catch(() => ({}))) as {
      topicId?: string;
      conceptId?: string;
      conceptIds?: string[];
      activityId?: string;
      activityType?: string;
      score?: number;
      isCorrect?: boolean;
      feedback?: string;
      response?: string;
    };
    const conceptIds = Array.from(new Set(body.conceptIds?.length ? body.conceptIds : body.conceptId ? [body.conceptId] : []));
    if (!body.topicId || !conceptIds.length || !body.activityId || typeof body.score !== 'number') {
      return c.json({ error: 'topicId, conceptIds, activityId, and evaluated score are required.' }, 400);
    }
    const topic = await repo.getTopicForLearner(learnerId, body.topicId);
    if (!topic) return c.json({ error: 'Topic not found for this learner.' }, 404);
    const nodes = conceptIds.map((id) => topic.nodes.find((item) => item.id === id));
    if (nodes.some((node) => !node)) return c.json({ error: 'Concept not found in this topic.' }, 404);
    const score = Math.max(0, Math.min(1, body.score));
    const activityType = (body.activityType ?? 'text').toLowerCase();
    const format: PracticeFormat = activityType.includes('crossword')
      ? 'crossword'
      : activityType.includes('voice') || activityType.includes('feynman')
        ? 'voice'
        : activityType.includes('game') || activityType.includes('puzzle') || activityType.includes('memor')
          ? 'puzzle'
          : 'text';
    const masteryMap = await repo.getMasteryMap(learnerId, topic);
    const isCorrect = body.isCorrect ?? score >= 0.7;
    const updates = [];
    const now = new Date().toISOString();
    for (const node of nodes) {
      if (!node) continue;
      const updatedMastery = recomputeConceptMastery({
        current: masteryMap[node.id], node, newAttempt: { format, score, isCorrect },
      });
      masteryMap[node.id] = updatedMastery;
      await repo.saveConceptMastery(learnerId, topic.id, updatedMastery);
      const attempt: PracticeAttemptRecord = {
        id: `eng-${body.activityId.slice(0, 24)}-${node.id.slice(-24)}`.slice(0, 64),
        conceptId: node.id,
        itemId: `engagement-${body.activityType ?? 'activity'}`.slice(0, 100),
        format,
        isChallenge: false,
        score,
        isCorrect,
        feedbackSummary: (body.feedback ?? 'Evaluated Engagement activity').slice(0, 500),
        xpEarned: 0,
        createdAt: now,
      };
      await repo.savePracticeAttempt(learnerId, topic.id, attempt, {
        format: 'text', text: (body.response ?? '').slice(0, 8000),
      });
      updates.push(updatedMastery);
    }
    const summary = computeTopicSummary(topic, masteryMap);
    const snapshot = makeSnapshot({
      topicId: topic.id,
      eventLabel: `Engagement activity: ${nodes.map((node) => node?.title).join(', ')}`,
      topic,
      masteryMap,
    });
    await repo.saveProgressSnapshot(learnerId, snapshot);
    return c.json({
      accepted: true,
      updatedMastery: updates,
      overallMastery: summary.overallMastery,
      snapshot,
    });
  });

  app.get('/api/topics', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const custom = await repo.listCustomTopics(learnerId);
    const summarize = (t: (typeof CURATED_TOPICS)[number]) => ({
      id: t.id,
      title: t.title,
      subtitle: t.subtitle,
      category: t.category,
      estimatedHours: t.estimatedHours,
      conceptCount: t.nodes.length,
      isCustom: Boolean(t.isCustom),
    });

    return c.json({
      curated: CURATED_TOPICS.map(summarize),
      custom: custom.map(summarize),
    });
  });

  app.get('/api/learner', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const [learner, latestOnboarding, customTopics] = await Promise.all([
      repo.getOrCreateLearner(learnerId),
      repo.getLatestOnboardingSession(learnerId),
      repo.listCustomTopics(learnerId),
    ]);

    return c.json({
      learner,
      latestOnboarding,
      customTopicsCount: customTopics.length,
      tutorEngineMode: detectActiveTutorEngine(c.env ?? {}),
    });
  });

  app.patch('/api/learner/preferences', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const body = (await c.req.json().catch(() => ({}))) as Partial<LearnerPreferences> & {
      displayName?: string;
    };
    const learner = await repo.getOrCreateLearner(learnerId);

    const updated = await repo.updateLearner({
      ...learner,
      displayName: body.displayName?.trim()
        ? body.displayName.trim().slice(0, 40)
        : learner.displayName,
      preferences: {
        voiceReadout: body.voiceReadout ?? learner.preferences.voiceReadout,
        voiceRate:
          typeof body.voiceRate === 'number'
            ? Math.min(1.6, Math.max(0.7, body.voiceRate))
            : learner.preferences.voiceRate,
        highContrast: body.highContrast ?? learner.preferences.highContrast,
        reducedMotion: body.reducedMotion ?? learner.preferences.reducedMotion,
      },
      lastActiveAt: new Date().toISOString(),
    });

    return c.json({ learner: updated });
  });

  app.post('/api/onboarding/start', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const body = (await c.req.json().catch(() => ({}))) as { mode?: ConversationMode };
    const mode: ConversationMode = body.mode === 'voice' ? 'voice' : 'text';

    await repo.getOrCreateLearner(learnerId);
    const session = createOnboardingSession(learnerId, mode);
    await repo.saveOnboardingSession(session);
    return c.json({ session }, 201);
  });

  app.post('/api/onboarding/:sessionId/message', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const sessionId = c.req.param('sessionId');
    const existing = await repo.getOnboardingSession(learnerId, sessionId);
    if (!existing) {
      return c.json({ error: 'Onboarding session not found.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      content?: string;
      mode?: ConversationMode;
      overridePace?: PreferredPace;
      overrideStyle?: LearningStyle;
    };

    const content = body.content?.trim();
    if (!content) {
      return c.json({ error: 'Please enter or speak a response before sending.' }, 400);
    }

    const updated = advanceOnboardingSession({
      session: existing,
      userInput: content,
      mode: body.mode === 'voice' ? 'voice' : existing.mode,
      overridePace: body.overridePace,
      overrideStyle: body.overrideStyle,
    });

    // Persist custom synthesized topic immediately when resolved
    if (updated.topicQuery) {
      const { topic, matchedCurated } = resolveTopicFromQuery(
        updated.topicQuery,
        updated.goalWhy,
      );
      updated.resolvedTopicId = topic.id;
      if (!matchedCurated) {
        await repo.saveCustomTopic(learnerId, topic);
      }
    }

    await repo.saveOnboardingSession(updated);
    return c.json({ session: updated });
  });

  app.post('/api/onboarding/:sessionId/confirm', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const sessionId = c.req.param('sessionId');
    const existing = await repo.getOnboardingSession(learnerId, sessionId);
    if (!existing) {
      return c.json({ error: 'Onboarding session not found.' }, 404);
    }

    const body = (await c.req.json().catch(() => ({}))) as {
      confirmedLevel?: LearnerLevel;
    };
    const level: LearnerLevel =
      body.confirmedLevel === 'beginner' ||
      body.confirmedLevel === 'intermediate' ||
      body.confirmedLevel === 'advanced'
        ? body.confirmedLevel
        : (existing.estimatedLevel ?? 'beginner');

    const finalized = confirmOnboardingLevel({
      session: existing,
      confirmedLevel: level,
    });
    await repo.saveOnboardingSession(finalized);

    const { topic, matchedCurated } = resolveTopicFromQuery(
      finalized.topicQuery || 'machine learning',
      finalized.goalWhy,
    );
    if (!matchedCurated) {
      await repo.saveCustomTopic(learnerId, topic);
    }

    const learner = await repo.getOrCreateLearner(learnerId);
    const updatedLearner = await repo.updateLearner({
      ...learner,
      activeTopicId: topic.id,
      xp: learner.xp + 25,
      lastActiveAt: new Date().toISOString(),
    });

    const existingState = await repo.getTopicState(learnerId, topic.id);
    const topicState = buildInitialTopicState({
      learnerId,
      topic,
      level,
      goalWhy: finalized.goalWhy ?? '',
      preferredPace: finalized.preferredPace ?? 'steady',
      learningStyle: finalized.learningStyle ?? 'visual',
    });
    if (existingState) {
      topicState.activeConceptId = existingState.activeConceptId || topicState.activeConceptId;
      topicState.activeSubtopicId = existingState.activeSubtopicId || topicState.activeSubtopicId;
      topicState.navigationTrail = existingState.navigationTrail;
      topicState.conceptBookmarks = existingState.conceptBookmarks;
      topicState.dailyQuests =
        existingState.dailyQuests.length > 0 ? existingState.dailyQuests : topicState.dailyQuests;
    }
    await repo.saveTopicState(topicState);

    const masteryMap = await repo.getMasteryMap(learnerId, topic);
    const existingSnapshots = await repo.listProgressSnapshots(learnerId, topic.id);
    if (existingSnapshots.length === 0) {
      await repo.saveProgressSnapshot(
        learnerId,
        makeSnapshot({
          topicId: topic.id,
          eventLabel: `Calibrated at ${level} level`,
          topic,
          masteryMap,
        }),
      );
    }

    const [recentAttempts, snapshots] = await Promise.all([
      repo.listPracticeAttempts(learnerId, topic.id),
      repo.listProgressSnapshots(learnerId, topic.id),
    ]);

    const queue = selectAdaptivePracticeQueue({
      topic,
      masteryByConcept: masteryMap,
      level,
    });

    const workspace: TopicWorkspacePayload = {
      learner: updatedLearner,
      topic,
      topicState,
      masteryByConcept: masteryMap,
      recentAttempts,
      snapshots,
      recommendedPracticeIds: queue.map((q) => q.id),
      tutorEngineMode: detectActiveTutorEngine(c.env ?? {}),
    };

    return c.json({ session: finalized, workspace });
  });

  app.get('/api/topics/:topicId/workspace', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const topicId = c.req.param('topicId');

    const topic = await repo.getTopicForLearner(learnerId, topicId);
    if (!topic) {
      return c.json({ error: `Topic "${topicId}" was not found.` }, 404);
    }

    const learner = await repo.getOrCreateLearner(learnerId);
    if (learner.activeTopicId !== topic.id) {
      await repo.updateLearner({ ...learner, activeTopicId: topic.id });
    }

    let topicState = await repo.getTopicState(learnerId, topic.id);
    if (!topicState) {
      topicState = buildInitialTopicState({
        learnerId,
        topic,
        level: 'beginner',
        goalWhy: '',
        preferredPace: 'steady',
        learningStyle: 'visual',
      });
      await repo.saveTopicState(topicState);
    }

    const [masteryMap, recentAttempts, snapshots] = await Promise.all([
      repo.getMasteryMap(learnerId, topic),
      repo.listPracticeAttempts(learnerId, topic.id),
      repo.listProgressSnapshots(learnerId, topic.id),
    ]);

    if (snapshots.length === 0) {
      const initialSnap = makeSnapshot({
        topicId: topic.id,
        eventLabel: 'Entered Knowledge Graph',
        topic,
        masteryMap,
      });
      await repo.saveProgressSnapshot(learnerId, initialSnap);
      snapshots.push(initialSnap);
    }

    const queue = selectAdaptivePracticeQueue({
      topic,
      masteryByConcept: masteryMap,
      level: topicState.calibratedLevel,
    });

    const payload: TopicWorkspacePayload = {
      learner: { ...learner, activeTopicId: topic.id },
      topic,
      topicState,
      masteryByConcept: masteryMap,
      recentAttempts,
      snapshots,
      recommendedPracticeIds: queue.map((q) => q.id),
      tutorEngineMode: detectActiveTutorEngine(c.env ?? {}),
    };

    return c.json(payload);
  });

  app.post('/api/topics/:topicId/navigate', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const topicId = c.req.param('topicId');
    const topic = await repo.getTopicForLearner(learnerId, topicId);
    if (!topic) return c.json({ error: 'Topic not found.' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      conceptId?: string;
      subtopicId?: string;
      note?: string;
      levelOverride?: LearnerLevel;
    };

    let state = await repo.getTopicState(learnerId, topic.id);
    if (!state) {
      state = buildInitialTopicState({
        learnerId,
        topic,
        level: 'beginner',
        goalWhy: '',
        preferredPace: 'steady',
        learningStyle: 'visual',
      });
    }

    const targetNode = topic.nodes.find((n) => n.id === body.conceptId) ?? topic.nodes[0];
    const savedBookmark = state.conceptBookmarks[targetNode.id];
    const targetSubtopic =
      targetNode.subtopics.find((s) => s.id === body.subtopicId) ??
      targetNode.subtopics.find((s) => s.id === savedBookmark?.subtopicId) ??
      targetNode.subtopics[0];

    const now = new Date().toISOString();
    const trail = state.navigationTrail.filter((t) => t.conceptId !== targetNode.id);
    trail.unshift({
      conceptId: targetNode.id,
      subtopicId: targetSubtopic?.id ?? null,
      visitedAt: now,
    });

    const bookmarks = { ...state.conceptBookmarks };
    if (targetSubtopic) {
      bookmarks[targetNode.id] = {
        subtopicId: targetSubtopic.id,
        note: body.note !== undefined ? body.note : (savedBookmark?.note ?? ''),
        updatedAt: now,
      };
    }

    const updatedState = {
      ...state,
      calibratedLevel: body.levelOverride ?? state.calibratedLevel,
      activeConceptId: targetNode.id,
      activeSubtopicId: targetSubtopic?.id ?? '',
      navigationTrail: trail.slice(0, 10),
      conceptBookmarks: bookmarks,
      updatedAt: now,
    };

    await repo.saveTopicState(updatedState);
    return c.json({ topicState: updatedState });
  });

  app.post('/api/topics/:topicId/explorer/complete-subtopic', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const topicId = c.req.param('topicId');
    const topic = await repo.getTopicForLearner(learnerId, topicId);
    if (!topic) return c.json({ error: 'Topic not found.' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      conceptId?: string;
      subtopicId?: string;
    };
    const node = topic.nodes.find((n) => n.id === body.conceptId);
    const subtopic = node?.subtopics.find((s) => s.id === body.subtopicId);
    if (!node || !subtopic) {
      return c.json({ error: 'Invalid concept or subtopic.' }, 400);
    }

    const masteryMap = await repo.getMasteryMap(learnerId, topic);
    const current = masteryMap[node.id];
    const alreadyDone = current.completedSubtopics.includes(subtopic.id);
    const updatedSubtopics = alreadyDone
      ? current.completedSubtopics
      : [...current.completedSubtopics, subtopic.id];

    const updatedMastery = recomputeConceptMastery({
      current,
      node,
      completedSubtopics: updatedSubtopics,
    });
    masteryMap[node.id] = updatedMastery;
    await repo.saveConceptMastery(learnerId, topic.id, updatedMastery);

    const learner = await repo.getOrCreateLearner(learnerId);
    let xpBonus = alreadyDone ? 0 : 15;
    let topicState = await repo.getTopicState(learnerId, topic.id);
    if (!topicState) {
      topicState = buildInitialTopicState({
        learnerId,
        topic,
        level: 'beginner',
        goalWhy: '',
        preferredPace: 'steady',
        learningStyle: 'visual',
      });
    }

    const totalCompletedSubtopics = Object.values(masteryMap).reduce(
      (sum, m) => sum + m.completedSubtopics.length,
      0,
    );

    const updatedQuests = (
      topicState.dailyQuests.length > 0
        ? topicState.dailyQuests
        : createInitialQuests(topic.title)
    ).map((q) => {
      if (q.id !== 'quest-explore') return q;
      const nextProgress = Math.min(q.target, totalCompletedSubtopics);
      const justCompleted = !q.completed && nextProgress >= q.target;
      if (justCompleted) xpBonus += q.xpReward;
      return {
        ...q,
        progress: nextProgress,
        completed: q.completed || nextProgress >= q.target,
      };
    });

    topicState = {
      ...topicState,
      dailyQuests: updatedQuests,
      updatedAt: new Date().toISOString(),
    };
    await repo.saveTopicState(topicState);

    const updatedLearner = await repo.updateLearner({
      ...learner,
      xp: learner.xp + xpBonus,
      lastActiveAt: new Date().toISOString(),
    });

    if (!alreadyDone) {
      const snap = makeSnapshot({
        topicId: topic.id,
        eventLabel: `Explored: ${subtopic.title}`,
        topic,
        masteryMap,
      });
      const writeSnap = repo.saveProgressSnapshot(learnerId, snap);
      let queuedInBg = false;
      try {
        c.executionCtx.waitUntil(writeSnap);
        queuedInBg = true;
      } catch {
        // Non-Worker environment (e.g. Vitest) has no ExecutionContext
      }
      if (!queuedInBg) {
        await writeSnap;
      }
    }

    return c.json({
      updatedMastery,
      learner: updatedLearner,
      dailyQuests: updatedQuests,
      xpEarned: xpBonus,
    });
  });

  app.get('/api/topics/:topicId/explorer/:conceptId/chat', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const messages = await repo.getExplorerChat(
      learnerId,
      c.req.param('topicId'),
      c.req.param('conceptId'),
    );
    return c.json({ messages });
  });

  app.post('/api/topics/:topicId/explorer/ask', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const topicId = c.req.param('topicId');
    const topic = await repo.getTopicForLearner(learnerId, topicId);
    if (!topic) return c.json({ error: 'Topic not found.' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      conceptId?: string;
      question?: string;
      mode?: ConversationMode;
    };

    const node = topic.nodes.find((n) => n.id === body.conceptId);
    const question = body.question?.trim();
    if (!node || !question) {
      return c.json({ error: 'Select a concept and enter a question.' }, 400);
    }

    const topicState = await repo.getTopicState(learnerId, topic.id);
    const level = topicState?.calibratedLevel ?? 'beginner';
    const style = topicState?.learningStyle ?? 'visual';
    const goalWhy = topicState?.goalWhy ?? '';

    const { reply, engineUsed } = await generateExplorerTutorReply({
      env: c.env ?? {},
      topicTitle: topic.title,
      node,
      level,
      style,
      goalWhy,
      question,
    });

    const existingMessages = await repo.getExplorerChat(learnerId, topic.id, node.id);
    const now = new Date().toISOString();
    const mode: ConversationMode = body.mode === 'voice' ? 'voice' : 'text';
    const learnerMsg: ChatMessage = {
      id: `ec-${crypto.randomUUID().slice(0, 8)}`,
      role: 'learner',
      content: question,
      mode,
      timestamp: now,
    };
    const tutorMsg: ChatMessage = {
      id: `ec-${crypto.randomUUID().slice(0, 8)}`,
      role: 'tutor',
      content: reply,
      mode,
      timestamp: now,
    };
    const nextMessages: ChatMessage[] = [...existingMessages, learnerMsg, tutorMsg].slice(-20);

    await repo.saveExplorerChat(learnerId, topic.id, node.id, nextMessages);
    return c.json({ messages: nextMessages, engineUsed });
  });

  app.post('/api/topics/:topicId/practice/submit', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const topicId = c.req.param('topicId');
    const topic = await repo.getTopicForLearner(learnerId, topicId);
    if (!topic) return c.json({ error: 'Topic not found.' }, 404);

    const body = (await c.req.json().catch(() => ({}))) as {
      itemId?: string;
      submission?: SubmittedPracticePayload;
    };

    const item = topic.practiceItems.find((p) => p.id === body.itemId);
    if (!item || !body.submission) {
      return c.json({ error: 'Practice item or submission payload missing.' }, 400);
    }

    const node = topic.nodes.find((n) => n.id === item.conceptId) ?? topic.nodes[0];
    let topicState = await repo.getTopicState(learnerId, topic.id);
    if (!topicState) {
      topicState = buildInitialTopicState({
        learnerId,
        topic,
        level: 'beginner',
        goalWhy: '',
        preferredPace: 'steady',
        learningStyle: 'visual',
      });
    }

    const rawBase = evaluatePracticeSubmission(item, body.submission);
    const userFreeText =
      body.submission.format === 'text'
        ? body.submission.text
        : body.submission.format === 'voice'
          ? body.submission.transcript
          : '';
    const evaluated = await enhanceFreeResponseEvaluation({
      env: c.env ?? {},
      item,
      userAnswer: userFreeText,
      baseEvaluation: rawBase,
      level: topicState.calibratedLevel,
    });

    const masteryMap = await repo.getMasteryMap(learnerId, topic);
    const updatedMastery = recomputeConceptMastery({
      current: masteryMap[node.id],
      node,
      newAttempt: {
        format: item.format,
        score: evaluated.score,
        isCorrect: evaluated.isCorrect,
      },
    });
    masteryMap[node.id] = updatedMastery;
    await repo.saveConceptMastery(learnerId, topic.id, updatedMastery);

    const now = new Date().toISOString();
    const attempt: PracticeAttemptRecord = {
      id: `att-${crypto.randomUUID().slice(0, 10)}`,
      conceptId: node.id,
      itemId: item.id,
      format: item.format,
      isChallenge: item.isChallenge,
      score: evaluated.score,
      isCorrect: evaluated.isCorrect,
      feedbackSummary: evaluated.feedbackHeadline,
      xpEarned: evaluated.xpEarned,
      createdAt: now,
    };
    await repo.savePracticeAttempt(learnerId, topic.id, attempt, body.submission);

    const summary = computeTopicSummary(topic, masteryMap);
    const formatsAcrossTopic = extractFormatsAcrossTopic(masteryMap);
    let questXp = 0;

    const updatedQuests = (
      topicState.dailyQuests.length > 0
        ? topicState.dailyQuests
        : createInitialQuests(topic.title)
    ).map((q) => {
      if (q.id === 'quest-variety') {
        const nextProgress = Math.min(q.target, formatsAcrossTopic.length);
        const justDone = !q.completed && nextProgress >= q.target;
        if (justDone) questXp += q.xpReward;
        return {
          ...q,
          progress: nextProgress,
          completed: q.completed || nextProgress >= q.target,
        };
      }
      if (q.id === 'quest-mastery') {
        const nextProgress = Math.min(q.target, summary.masteredCount);
        const justDone = !q.completed && nextProgress >= q.target;
        if (justDone) questXp += q.xpReward;
        return {
          ...q,
          progress: nextProgress,
          completed: q.completed || nextProgress >= q.target,
        };
      }
      return q;
    });

    topicState = {
      ...topicState,
      dailyQuests: updatedQuests,
      updatedAt: now,
    };
    await repo.saveTopicState(topicState);

    const [learner, allAttempts] = await Promise.all([
      repo.getOrCreateLearner(learnerId),
      repo.listPracticeAttempts(learnerId, topic.id, 50),
    ]);

    const newlyEarnedBadges = evaluateBadges({
      existingBadges: learner.badges,
      totalAttempts: allAttempts.length,
      formatsUsedAcrossTopic: formatsAcrossTopic,
      masteredCount: summary.masteredCount,
      passedChallenge: item.isChallenge && evaluated.isCorrect,
      completedCrossword: item.format === 'crossword' && evaluated.isCorrect,
      nowIso: now,
    });

    const totalXpGain = evaluated.xpEarned + questXp;
    const updatedLearner = await repo.updateLearner({
      ...learner,
      xp: learner.xp + totalXpGain,
      badges: [...learner.badges, ...newlyEarnedBadges],
      lastActiveAt: now,
    });

    const snap = makeSnapshot({
      topicId: topic.id,
      eventLabel: `${item.format.toUpperCase()} check: ${node.title}`,
      topic,
      masteryMap,
    });
    await repo.saveProgressSnapshot(learnerId, snap);

    let recommendedNextAction: PracticeEvaluationResult['recommendedNextAction'] = 'advance';
    if (!evaluated.isCorrect) {
      recommendedNextAction =
        updatedMastery.explorerCoverage < 1 ? 'review_explorer' : 'practice_similar';
    }

    const result: PracticeEvaluationResult = {
      score: evaluated.score,
      isCorrect: evaluated.isCorrect,
      xpEarned: totalXpGain,
      feedbackHeadline: evaluated.feedbackHeadline,
      feedbackDetail: evaluated.feedbackDetail,
      mistakeExplanation: evaluated.mistakeExplanation,
      matchedConcepts: evaluated.matchedConcepts,
      missingConcepts: evaluated.missingConcepts,
      recommendedNextAction,
      recommendedConceptId: evaluated.isCorrect ? summary.recommendedConceptId : node.id,
      updatedMastery,
      updatedLearner,
      newlyEarnedBadges,
      updatedQuests,
    };

    return c.json(result);
  });

  app.get('/api/privacy/export', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    const data = await repo.exportAllLearnerData(learnerId);
    c.header('Content-Disposition', 'attachment; filename="luminagraph-data-export.json"');
    return c.json(data);
  });

  app.delete('/api/privacy/reset', async (c) => {
    const repo = c.get('repo');
    const learnerId = c.get('learnerId');
    await repo.deleteAllLearnerData(learnerId);
    return c.json({ ok: true, deleted: true });
  });

  // Fallback for non-API routes when Workers Static Assets is bound
  app.all('*', async (c) => {
    if (c.env?.ASSETS) {
      return c.env.ASSETS.fetch(c.req.raw);
    }
    return c.text('Not Found', 404);
  });

  return app;
}

const app = createApiApp();

export default {
  fetch: app.fetch,
  async scheduled(
    _controller: ScheduledController,
    env: WorkerEnv,
    ctx: ExecutionContext,
  ): Promise<void> {
    const repo = new D1TutorRepository(env.DB, env.TUTOR_CACHE);
    ctx.waitUntil(repo.runMaintenanceDecayPass());
  },
} satisfies ExportedHandler<WorkerEnv>;
