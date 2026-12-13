import type {
  BadgeAward,
  ChatMessage,
  ConceptBookmark,
  ConceptMasteryState,
  DailyQuest,
  LearnerLevel,
  LearnerPreferences,
  LearnerProfile,
  LearnerTopicState,
  NavigationPlace,
  OnboardingSession,
  PracticeAttemptRecord,
  PracticeFormat,
  ProgressSnapshot,
  TopicGraph,
} from '../shared/types';
import { getCuratedTopicById } from '../shared/curriculum';
import {
  applyRetentionDecay,
  createInitialConceptMastery,
  createInitialQuests,
} from '../shared/engine/mastery';

const DEFAULT_PREFERENCES: LearnerPreferences = {
  voiceReadout: false,
  voiceRate: 1.0,
  highContrast: false,
  reducedMotion: false,
};

export interface TutorRepository {
  getOrCreateLearner(learnerId: string): Promise<LearnerProfile>;
  updateLearner(learner: LearnerProfile): Promise<LearnerProfile>;
  saveOnboardingSession(session: OnboardingSession): Promise<void>;
  getOnboardingSession(learnerId: string, sessionId: string): Promise<OnboardingSession | null>;
  getLatestOnboardingSession(learnerId: string): Promise<OnboardingSession | null>;
  saveCustomTopic(learnerId: string, topic: TopicGraph): Promise<void>;
  getTopicForLearner(learnerId: string, topicId: string): Promise<TopicGraph | null>;
  listCustomTopics(learnerId: string): Promise<TopicGraph[]>;
  getTopicState(learnerId: string, topicId: string): Promise<LearnerTopicState | null>;
  saveTopicState(state: LearnerTopicState): Promise<void>;
  getMasteryMap(learnerId: string, topic: TopicGraph): Promise<Record<string, ConceptMasteryState>>;
  saveConceptMastery(learnerId: string, topicId: string, state: ConceptMasteryState): Promise<void>;
  savePracticeAttempt(
    learnerId: string,
    topicId: string,
    attempt: PracticeAttemptRecord,
    submittedPayload: unknown,
  ): Promise<void>;
  listPracticeAttempts(
    learnerId: string,
    topicId: string,
    limit?: number,
  ): Promise<PracticeAttemptRecord[]>;
  saveProgressSnapshot(learnerId: string, snapshot: ProgressSnapshot): Promise<void>;
  listProgressSnapshots(learnerId: string, topicId: string): Promise<ProgressSnapshot[]>;
  getExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
  ): Promise<ChatMessage[]>;
  saveExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
    messages: ChatMessage[],
  ): Promise<void>;
  runMaintenanceDecayPass(nowMs?: number): Promise<{ scanned: number; updated: number }>;
  exportAllLearnerData(learnerId: string): Promise<Record<string, unknown>>;
  deleteAllLearnerData(learnerId: string): Promise<void>;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class D1TutorRepository implements TutorRepository {
  constructor(
    private readonly db: D1Database,
    private readonly kv?: KVNamespace,
  ) {}

  async getOrCreateLearner(learnerId: string): Promise<LearnerProfile> {
    const existing = await this.db
      .prepare('SELECT * FROM learners WHERE id = ?')
      .bind(learnerId)
      .first<Record<string, unknown>>();

    if (existing) {
      return {
        id: String(existing.id),
        displayName: String(existing.display_name ?? 'Explorer'),
        activeTopicId: existing.active_topic_id ? String(existing.active_topic_id) : null,
        xp: Number(existing.xp ?? 0),
        streakDays: Number(existing.streak_days ?? 1),
        lastActiveAt: String(existing.last_active_at),
        badges: safeJsonParse<BadgeAward[]>(String(existing.badges_json ?? '[]'), []),
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...safeJsonParse<Partial<LearnerPreferences>>(String(existing.preferences_json ?? '{}'), {}),
        },
        createdAt: String(existing.created_at),
        updatedAt: String(existing.updated_at),
      };
    }

    const now = new Date().toISOString();
    const learner: LearnerProfile = {
      id: learnerId,
      displayName: 'Explorer',
      activeTopicId: null,
      xp: 0,
      streakDays: 1,
      lastActiveAt: now,
      badges: [],
      preferences: DEFAULT_PREFERENCES,
      createdAt: now,
      updatedAt: now,
    };

    await this.db
      .prepare(
        `INSERT INTO learners (id, display_name, active_topic_id, xp, streak_days, last_active_at, badges_json, preferences_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        learner.id,
        learner.displayName,
        learner.activeTopicId,
        learner.xp,
        learner.streakDays,
        learner.lastActiveAt,
        JSON.stringify(learner.badges),
        JSON.stringify(learner.preferences),
        learner.createdAt,
        learner.updatedAt,
      )
      .run();

    return learner;
  }

  async updateLearner(learner: LearnerProfile): Promise<LearnerProfile> {
    const updated = { ...learner, updatedAt: new Date().toISOString() };
    await this.db
      .prepare(
        `UPDATE learners
         SET display_name = ?, active_topic_id = ?, xp = ?, streak_days = ?, last_active_at = ?,
             badges_json = ?, preferences_json = ?, updated_at = ?
         WHERE id = ?`,
      )
      .bind(
        updated.displayName,
        updated.activeTopicId,
        updated.xp,
        updated.streakDays,
        updated.lastActiveAt,
        JSON.stringify(updated.badges),
        JSON.stringify(updated.preferences),
        updated.updatedAt,
        updated.id,
      )
      .run();
    return updated;
  }

  async saveOnboardingSession(session: OnboardingSession): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO onboarding_sessions (
          id, learner_id, mode, status, current_step, topic_query, resolved_topic_id,
          goal_why, prior_knowledge, confidence_rating, preferred_pace, learning_style,
          estimated_level, confirmed_level, level_reasoning, follow_up_asked, messages_json,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          mode = excluded.mode,
          status = excluded.status,
          current_step = excluded.current_step,
          topic_query = excluded.topic_query,
          resolved_topic_id = excluded.resolved_topic_id,
          goal_why = excluded.goal_why,
          prior_knowledge = excluded.prior_knowledge,
          confidence_rating = excluded.confidence_rating,
          preferred_pace = excluded.preferred_pace,
          learning_style = excluded.learning_style,
          estimated_level = excluded.estimated_level,
          confirmed_level = excluded.confirmed_level,
          level_reasoning = excluded.level_reasoning,
          follow_up_asked = excluded.follow_up_asked,
          messages_json = excluded.messages_json,
          updated_at = excluded.updated_at`,
      )
      .bind(
        session.id,
        session.learnerId,
        session.mode,
        session.status,
        session.currentStep,
        session.topicQuery,
        session.resolvedTopicId,
        session.goalWhy,
        session.priorKnowledge,
        session.confidenceRating,
        session.preferredPace,
        session.learningStyle,
        session.estimatedLevel,
        session.confirmedLevel,
        session.levelReasoning,
        session.followUpAsked ? 1 : 0,
        JSON.stringify(session.messages),
        session.createdAt,
        session.updatedAt,
      )
      .run();
  }

  private mapOnboardingRow(row: Record<string, unknown>): OnboardingSession {
    return {
      id: String(row.id),
      learnerId: String(row.learner_id),
      mode: row.mode as OnboardingSession['mode'],
      status: row.status as OnboardingSession['status'],
      currentStep: row.current_step as OnboardingSession['currentStep'],
      topicQuery: row.topic_query ? String(row.topic_query) : null,
      resolvedTopicId: row.resolved_topic_id ? String(row.resolved_topic_id) : null,
      goalWhy: row.goal_why ? String(row.goal_why) : null,
      priorKnowledge: row.prior_knowledge ? String(row.prior_knowledge) : null,
      confidenceRating:
        row.confidence_rating !== null && row.confidence_rating !== undefined
          ? Number(row.confidence_rating)
          : null,
      preferredPace: row.preferred_pace
        ? (String(row.preferred_pace) as OnboardingSession['preferredPace'])
        : null,
      learningStyle: row.learning_style
        ? (String(row.learning_style) as OnboardingSession['learningStyle'])
        : null,
      estimatedLevel: row.estimated_level
        ? (String(row.estimated_level) as LearnerLevel)
        : null,
      confirmedLevel: row.confirmed_level
        ? (String(row.confirmed_level) as LearnerLevel)
        : null,
      levelReasoning: row.level_reasoning ? String(row.level_reasoning) : null,
      followUpAsked: Number(row.follow_up_asked ?? 0) === 1,
      messages: safeJsonParse<ChatMessage[]>(String(row.messages_json ?? '[]'), []),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async getOnboardingSession(
    learnerId: string,
    sessionId: string,
  ): Promise<OnboardingSession | null> {
    const row = await this.db
      .prepare('SELECT * FROM onboarding_sessions WHERE id = ? AND learner_id = ?')
      .bind(sessionId, learnerId)
      .first<Record<string, unknown>>();
    return row ? this.mapOnboardingRow(row) : null;
  }

  async getLatestOnboardingSession(learnerId: string): Promise<OnboardingSession | null> {
    const row = await this.db
      .prepare(
        'SELECT * FROM onboarding_sessions WHERE learner_id = ? ORDER BY updated_at DESC LIMIT 1',
      )
      .bind(learnerId)
      .first<Record<string, unknown>>();
    return row ? this.mapOnboardingRow(row) : null;
  }

  async saveCustomTopic(learnerId: string, topic: TopicGraph): Promise<void> {
    const serialized = JSON.stringify(topic);
    await this.db
      .prepare(
        `INSERT INTO custom_topics (id, learner_id, title, graph_json, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET title = excluded.title, graph_json = excluded.graph_json`,
      )
      .bind(topic.id, learnerId, topic.title, serialized, new Date().toISOString())
      .run();

    if (this.kv) {
      await this.kv.put(`custom-topic:${learnerId}:${topic.id}`, serialized, {
        expirationTtl: 60 * 60 * 24,
      });
    }
  }

  async getTopicForLearner(learnerId: string, topicId: string): Promise<TopicGraph | null> {
    const curated = getCuratedTopicById(topicId);
    if (curated) return curated;

    if (this.kv) {
      const cached = await this.kv.get(`custom-topic:${learnerId}:${topicId}`);
      if (cached) {
        const parsed = safeJsonParse<TopicGraph | null>(cached, null);
        if (parsed) return parsed;
      }
    }

    const row = await this.db
      .prepare('SELECT graph_json FROM custom_topics WHERE id = ? AND learner_id = ?')
      .bind(topicId, learnerId)
      .first<{ graph_json: string }>();

    if (!row) return null;
    const topic = safeJsonParse<TopicGraph | null>(row.graph_json, null);
    if (topic && this.kv) {
      await this.kv.put(`custom-topic:${learnerId}:${topicId}`, row.graph_json, {
        expirationTtl: 60 * 60 * 24,
      });
    }
    return topic;
  }

  async listCustomTopics(learnerId: string): Promise<TopicGraph[]> {
    const { results } = await this.db
      .prepare('SELECT graph_json FROM custom_topics WHERE learner_id = ? ORDER BY created_at DESC')
      .bind(learnerId)
      .all<{ graph_json: string }>();
    return (results ?? [])
      .map((r) => safeJsonParse<TopicGraph | null>(r.graph_json, null))
      .filter((t): t is TopicGraph => Boolean(t));
  }

  async getTopicState(learnerId: string, topicId: string): Promise<LearnerTopicState | null> {
    const row = await this.db
      .prepare('SELECT * FROM learner_topic_state WHERE learner_id = ? AND topic_id = ?')
      .bind(learnerId, topicId)
      .first<Record<string, unknown>>();
    if (!row) return null;

    return {
      learnerId: String(row.learner_id),
      topicId: String(row.topic_id),
      calibratedLevel: String(row.calibrated_level) as LearnerLevel,
      goalWhy: String(row.goal_why ?? ''),
      preferredPace: String(row.preferred_pace) as LearnerTopicState['preferredPace'],
      learningStyle: String(row.learning_style) as LearnerTopicState['learningStyle'],
      activeConceptId: String(row.active_concept_id ?? ''),
      activeSubtopicId: String(row.active_subtopic_id ?? ''),
      navigationTrail: safeJsonParse<NavigationPlace[]>(String(row.navigation_trail_json ?? '[]'), []),
      conceptBookmarks: safeJsonParse<Record<string, ConceptBookmark>>(
        String(row.concept_bookmarks_json ?? '{}'),
        {},
      ),
      dailyQuests: safeJsonParse<DailyQuest[]>(String(row.daily_quests_json ?? '[]'), []),
      updatedAt: String(row.updated_at),
    };
  }

  async saveTopicState(state: LearnerTopicState): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO learner_topic_state (
          learner_id, topic_id, calibrated_level, goal_why, preferred_pace, learning_style,
          active_concept_id, active_subtopic_id, navigation_trail_json, concept_bookmarks_json,
          daily_quests_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(learner_id, topic_id) DO UPDATE SET
          calibrated_level = excluded.calibrated_level,
          goal_why = excluded.goal_why,
          preferred_pace = excluded.preferred_pace,
          learning_style = excluded.learning_style,
          active_concept_id = excluded.active_concept_id,
          active_subtopic_id = excluded.active_subtopic_id,
          navigation_trail_json = excluded.navigation_trail_json,
          concept_bookmarks_json = excluded.concept_bookmarks_json,
          daily_quests_json = excluded.daily_quests_json,
          updated_at = excluded.updated_at`,
      )
      .bind(
        state.learnerId,
        state.topicId,
        state.calibratedLevel,
        state.goalWhy,
        state.preferredPace,
        state.learningStyle,
        state.activeConceptId,
        state.activeSubtopicId,
        JSON.stringify(state.navigationTrail),
        JSON.stringify(state.conceptBookmarks),
        JSON.stringify(state.dailyQuests),
        state.updatedAt,
      )
      .run();
  }

  async getMasteryMap(
    learnerId: string,
    topic: TopicGraph,
  ): Promise<Record<string, ConceptMasteryState>> {
    const { results } = await this.db
      .prepare('SELECT * FROM concept_mastery WHERE learner_id = ? AND topic_id = ?')
      .bind(learnerId, topic.id)
      .all<Record<string, unknown>>();

    const map: Record<string, ConceptMasteryState> = {};
    for (const node of topic.nodes) {
      map[node.id] = createInitialConceptMastery(node.id);
    }

    for (const row of results ?? []) {
      const conceptId = String(row.concept_id);
      map[conceptId] = {
        conceptId,
        status: String(row.status) as ConceptMasteryState['status'],
        masteryEstimate: Number(row.mastery_estimate ?? 0),
        uncertaintyMargin: Number(row.uncertainty_margin ?? 28),
        confidenceTier: String(row.confidence_tier ?? 'early') as ConceptMasteryState['confidenceTier'],
        explorerCoverage: Number(row.explorer_coverage ?? 0),
        completedSubtopics: safeJsonParse<string[]>(String(row.completed_subtopics_json ?? '[]'), []),
        practiceAttemptsCount: Number(row.practice_attempts_count ?? 0),
        correctAttemptsCount: Number(row.correct_attempts_count ?? 0),
        formatsPracticed: safeJsonParse<PracticeFormat[]>(
          String(row.formats_practiced_json ?? '[]'),
          [],
        ),
        recentScores: safeJsonParse<number[]>(String(row.recent_scores_json ?? '[]'), []),
        needsPracticeReason: row.needs_practice_reason ? String(row.needs_practice_reason) : null,
        lastPracticedAt: row.last_practiced_at ? String(row.last_practiced_at) : null,
        updatedAt: String(row.updated_at),
      };
    }

    return map;
  }

  async saveConceptMastery(
    learnerId: string,
    topicId: string,
    state: ConceptMasteryState,
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO concept_mastery (
          learner_id, topic_id, concept_id, status, mastery_estimate, uncertainty_margin,
          confidence_tier, explorer_coverage, completed_subtopics_json, practice_attempts_count,
          correct_attempts_count, formats_practiced_json, recent_scores_json, needs_practice_reason,
          last_practiced_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(learner_id, topic_id, concept_id) DO UPDATE SET
          status = excluded.status,
          mastery_estimate = excluded.mastery_estimate,
          uncertainty_margin = excluded.uncertainty_margin,
          confidence_tier = excluded.confidence_tier,
          explorer_coverage = excluded.explorer_coverage,
          completed_subtopics_json = excluded.completed_subtopics_json,
          practice_attempts_count = excluded.practice_attempts_count,
          correct_attempts_count = excluded.correct_attempts_count,
          formats_practiced_json = excluded.formats_practiced_json,
          recent_scores_json = excluded.recent_scores_json,
          needs_practice_reason = excluded.needs_practice_reason,
          last_practiced_at = excluded.last_practiced_at,
          updated_at = excluded.updated_at`,
      )
      .bind(
        learnerId,
        topicId,
        state.conceptId,
        state.status,
        state.masteryEstimate,
        state.uncertaintyMargin,
        state.confidenceTier,
        state.explorerCoverage,
        JSON.stringify(state.completedSubtopics),
        state.practiceAttemptsCount,
        state.correctAttemptsCount,
        JSON.stringify(state.formatsPracticed),
        JSON.stringify(state.recentScores),
        state.needsPracticeReason,
        state.lastPracticedAt,
        state.updatedAt,
      )
      .run();
  }

  async savePracticeAttempt(
    learnerId: string,
    topicId: string,
    attempt: PracticeAttemptRecord,
    submittedPayload: unknown,
  ): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO practice_attempts (
          id, learner_id, topic_id, concept_id, item_id, format, is_challenge,
          submitted_answer_json, score, is_correct, feedback_summary, xp_earned, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        attempt.id,
        learnerId,
        topicId,
        attempt.conceptId,
        attempt.itemId,
        attempt.format,
        attempt.isChallenge ? 1 : 0,
        JSON.stringify(submittedPayload),
        attempt.score,
        attempt.isCorrect ? 1 : 0,
        attempt.feedbackSummary,
        attempt.xpEarned,
        attempt.createdAt,
      )
      .run();
  }

  async listPracticeAttempts(
    learnerId: string,
    topicId: string,
    limit = 25,
  ): Promise<PracticeAttemptRecord[]> {
    const { results } = await this.db
      .prepare(
        'SELECT * FROM practice_attempts WHERE learner_id = ? AND topic_id = ? ORDER BY created_at DESC LIMIT ?',
      )
      .bind(learnerId, topicId, limit)
      .all<Record<string, unknown>>();

    return (results ?? []).map((r) => ({
      id: String(r.id),
      conceptId: String(r.concept_id),
      itemId: String(r.item_id),
      format: String(r.format) as PracticeFormat,
      isChallenge: Number(r.is_challenge ?? 0) === 1,
      score: Number(r.score ?? 0),
      isCorrect: Number(r.is_correct ?? 0) === 1,
      feedbackSummary: String(r.feedback_summary ?? ''),
      xpEarned: Number(r.xp_earned ?? 0),
      createdAt: String(r.created_at),
    }));
  }

  async saveProgressSnapshot(learnerId: string, snapshot: ProgressSnapshot): Promise<void> {
    await this.db
      .prepare(
        `INSERT INTO progress_snapshots (
          id, learner_id, topic_id, overall_mastery, overall_uncertainty,
          mastered_count, needs_practice_count, event_label, concept_breakdown_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        snapshot.id,
        learnerId,
        snapshot.topicId,
        snapshot.overallMastery,
        snapshot.overallUncertainty,
        snapshot.masteredCount,
        snapshot.needsPracticeCount,
        snapshot.eventLabel,
        JSON.stringify(snapshot.conceptBreakdown),
        snapshot.createdAt,
      )
      .run();
  }

  async listProgressSnapshots(learnerId: string, topicId: string): Promise<ProgressSnapshot[]> {
    const { results } = await this.db
      .prepare(
        'SELECT * FROM progress_snapshots WHERE learner_id = ? AND topic_id = ? ORDER BY created_at ASC LIMIT 80',
      )
      .bind(learnerId, topicId)
      .all<Record<string, unknown>>();

    return (results ?? []).map((r) => ({
      id: String(r.id),
      topicId: String(r.topic_id),
      overallMastery: Number(r.overall_mastery ?? 0),
      overallUncertainty: Number(r.overall_uncertainty ?? 28),
      masteredCount: Number(r.mastered_count ?? 0),
      needsPracticeCount: Number(r.needs_practice_count ?? 0),
      eventLabel: String(r.event_label ?? ''),
      conceptBreakdown: safeJsonParse<Record<string, number>>(
        String(r.concept_breakdown_json ?? '{}'),
        {},
      ),
      createdAt: String(r.created_at),
    }));
  }

  async getExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
  ): Promise<ChatMessage[]> {
    const row = await this.db
      .prepare(
        'SELECT messages_json FROM explorer_chats WHERE learner_id = ? AND topic_id = ? AND concept_id = ?',
      )
      .bind(learnerId, topicId, conceptId)
      .first<{ messages_json: string }>();
    return row ? safeJsonParse<ChatMessage[]>(row.messages_json, []) : [];
  }

  async saveExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
    messages: ChatMessage[],
  ): Promise<void> {
    const id = `${learnerId}:${topicId}:${conceptId}`;
    await this.db
      .prepare(
        `INSERT INTO explorer_chats (id, learner_id, topic_id, concept_id, messages_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET messages_json = excluded.messages_json, updated_at = excluded.updated_at`,
      )
      .bind(id, learnerId, topicId, conceptId, JSON.stringify(messages), new Date().toISOString())
      .run();
  }

  async runMaintenanceDecayPass(nowMs = Date.now()): Promise<{ scanned: number; updated: number }> {
    const { results } = await this.db
      .prepare('SELECT * FROM concept_mastery WHERE practice_attempts_count > 0 LIMIT 250')
      .all<Record<string, unknown>>();

    let scanned = 0;
    let updated = 0;

    for (const row of results ?? []) {
      scanned += 1;
      const current: ConceptMasteryState = {
        conceptId: String(row.concept_id),
        status: String(row.status) as ConceptMasteryState['status'],
        masteryEstimate: Number(row.mastery_estimate ?? 0),
        uncertaintyMargin: Number(row.uncertainty_margin ?? 28),
        confidenceTier: String(row.confidence_tier ?? 'early') as ConceptMasteryState['confidenceTier'],
        explorerCoverage: Number(row.explorer_coverage ?? 0),
        completedSubtopics: safeJsonParse<string[]>(String(row.completed_subtopics_json ?? '[]'), []),
        practiceAttemptsCount: Number(row.practice_attempts_count ?? 0),
        correctAttemptsCount: Number(row.correct_attempts_count ?? 0),
        formatsPracticed: safeJsonParse<PracticeFormat[]>(
          String(row.formats_practiced_json ?? '[]'),
          [],
        ),
        recentScores: safeJsonParse<number[]>(String(row.recent_scores_json ?? '[]'), []),
        needsPracticeReason: row.needs_practice_reason ? String(row.needs_practice_reason) : null,
        lastPracticedAt: row.last_practiced_at ? String(row.last_practiced_at) : null,
        updatedAt: String(row.updated_at),
      };

      const res = applyRetentionDecay(current, nowMs);
      if (res.changed) {
        updated += 1;
        await this.saveConceptMastery(String(row.learner_id), String(row.topic_id), res.updated);
      }
    }

    if (this.kv) {
      await this.kv.put(
        'maintenance:last-cron',
        JSON.stringify({ ranAt: new Date(nowMs).toISOString(), scanned, updated }),
      );
    }

    return { scanned, updated };
  }

  async exportAllLearnerData(learnerId: string): Promise<Record<string, unknown>> {
    const [learner, onboarding, topicStates, masteries, attempts, snapshots, customTopics, chats] =
      await Promise.all([
        this.db.prepare('SELECT * FROM learners WHERE id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM onboarding_sessions WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM learner_topic_state WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM concept_mastery WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM practice_attempts WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM progress_snapshots WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM custom_topics WHERE learner_id = ?').bind(learnerId).all(),
        this.db.prepare('SELECT * FROM explorer_chats WHERE learner_id = ?').bind(learnerId).all(),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      privacyNotice:
        'Contains pseudonymous learning progress only. No raw microphone audio is stored.',
      learner: learner.results ?? [],
      onboardingSessions: onboarding.results ?? [],
      topicStates: topicStates.results ?? [],
      conceptMastery: masteries.results ?? [],
      practiceAttempts: attempts.results ?? [],
      progressSnapshots: snapshots.results ?? [],
      customTopics: customTopics.results ?? [],
      explorerChats: chats.results ?? [],
    };
  }

  async deleteAllLearnerData(learnerId: string): Promise<void> {
    const tables = [
      'explorer_chats',
      'custom_topics',
      'progress_snapshots',
      'practice_attempts',
      'concept_mastery',
      'learner_topic_state',
      'onboarding_sessions',
    ];
    for (const table of tables) {
      await this.db.prepare(`DELETE FROM ${table} WHERE learner_id = ?`).bind(learnerId).run();
    }
    await this.db.prepare('DELETE FROM learners WHERE id = ?').bind(learnerId).run();
  }
}

/**
 * In-memory TutorRepository used for fast isolated Vitest integration suites.
 */
export class MemoryTutorRepository implements TutorRepository {
  private learners = new Map<string, LearnerProfile>();
  private onboarding = new Map<string, OnboardingSession>();
  private customTopics = new Map<string, Map<string, TopicGraph>>();
  private topicStates = new Map<string, LearnerTopicState>();
  private mastery = new Map<string, ConceptMasteryState>();
  private attempts = new Map<string, PracticeAttemptRecord[]>();
  private snapshots = new Map<string, ProgressSnapshot[]>();
  private chats = new Map<string, ChatMessage[]>();

  async getOrCreateLearner(learnerId: string): Promise<LearnerProfile> {
    const existing = this.learners.get(learnerId);
    if (existing) return existing;
    const now = new Date().toISOString();
    const created: LearnerProfile = {
      id: learnerId,
      displayName: 'Explorer',
      activeTopicId: null,
      xp: 0,
      streakDays: 1,
      lastActiveAt: now,
      badges: [],
      preferences: DEFAULT_PREFERENCES,
      createdAt: now,
      updatedAt: now,
    };
    this.learners.set(learnerId, created);
    return created;
  }

  async updateLearner(learner: LearnerProfile): Promise<LearnerProfile> {
    const updated = { ...learner, updatedAt: new Date().toISOString() };
    this.learners.set(learner.id, updated);
    return updated;
  }

  async saveOnboardingSession(session: OnboardingSession): Promise<void> {
    this.onboarding.set(session.id, session);
  }

  async getOnboardingSession(learnerId: string, sessionId: string): Promise<OnboardingSession | null> {
    const s = this.onboarding.get(sessionId);
    return s && s.learnerId === learnerId ? s : null;
  }

  async getLatestOnboardingSession(learnerId: string): Promise<OnboardingSession | null> {
    const all = Array.from(this.onboarding.values())
      .filter((s) => s.learnerId === learnerId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return all[0] ?? null;
  }

  async saveCustomTopic(learnerId: string, topic: TopicGraph): Promise<void> {
    const bucket = this.customTopics.get(learnerId) ?? new Map<string, TopicGraph>();
    bucket.set(topic.id, topic);
    this.customTopics.set(learnerId, bucket);
  }

  async getTopicForLearner(learnerId: string, topicId: string): Promise<TopicGraph | null> {
    return getCuratedTopicById(topicId) ?? this.customTopics.get(learnerId)?.get(topicId) ?? null;
  }

  async listCustomTopics(learnerId: string): Promise<TopicGraph[]> {
    return Array.from(this.customTopics.get(learnerId)?.values() ?? []);
  }

  async getTopicState(learnerId: string, topicId: string): Promise<LearnerTopicState | null> {
    return this.topicStates.get(`${learnerId}:${topicId}`) ?? null;
  }

  async saveTopicState(state: LearnerTopicState): Promise<void> {
    this.topicStates.set(`${state.learnerId}:${state.topicId}`, state);
  }

  async getMasteryMap(
    learnerId: string,
    topic: TopicGraph,
  ): Promise<Record<string, ConceptMasteryState>> {
    const map: Record<string, ConceptMasteryState> = {};
    for (const node of topic.nodes) {
      const key = `${learnerId}:${topic.id}:${node.id}`;
      map[node.id] = this.mastery.get(key) ?? createInitialConceptMastery(node.id);
    }
    return map;
  }

  async saveConceptMastery(
    learnerId: string,
    topicId: string,
    state: ConceptMasteryState,
  ): Promise<void> {
    this.mastery.set(`${learnerId}:${topicId}:${state.conceptId}`, state);
  }

  async savePracticeAttempt(
    learnerId: string,
    topicId: string,
    attempt: PracticeAttemptRecord,
  ): Promise<void> {
    const key = `${learnerId}:${topicId}`;
    const list = this.attempts.get(key) ?? [];
    this.attempts.set(key, [attempt, ...list]);
  }

  async listPracticeAttempts(
    learnerId: string,
    topicId: string,
    limit = 25,
  ): Promise<PracticeAttemptRecord[]> {
    return (this.attempts.get(`${learnerId}:${topicId}`) ?? []).slice(0, limit);
  }

  async saveProgressSnapshot(learnerId: string, snapshot: ProgressSnapshot): Promise<void> {
    const key = `${learnerId}:${snapshot.topicId}`;
    const list = this.snapshots.get(key) ?? [];
    this.snapshots.set(key, [...list, snapshot]);
  }

  async listProgressSnapshots(learnerId: string, topicId: string): Promise<ProgressSnapshot[]> {
    return this.snapshots.get(`${learnerId}:${topicId}`) ?? [];
  }

  async getExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
  ): Promise<ChatMessage[]> {
    return this.chats.get(`${learnerId}:${topicId}:${conceptId}`) ?? [];
  }

  async saveExplorerChat(
    learnerId: string,
    topicId: string,
    conceptId: string,
    messages: ChatMessage[],
  ): Promise<void> {
    this.chats.set(`${learnerId}:${topicId}:${conceptId}`, messages);
  }

  async runMaintenanceDecayPass(nowMs = Date.now()): Promise<{ scanned: number; updated: number }> {
    let scanned = 0;
    let updated = 0;
    for (const [key, state] of this.mastery.entries()) {
      scanned += 1;
      const res = applyRetentionDecay(state, nowMs);
      if (res.changed) {
        updated += 1;
        this.mastery.set(key, res.updated);
      }
    }
    return { scanned, updated };
  }

  async exportAllLearnerData(learnerId: string): Promise<Record<string, unknown>> {
    return {
      exportedAt: new Date().toISOString(),
      learner: this.learners.get(learnerId) ?? null,
      onboardingSessions: Array.from(this.onboarding.values()).filter(
        (s) => s.learnerId === learnerId,
      ),
    };
  }

  async deleteAllLearnerData(learnerId: string): Promise<void> {
    this.learners.delete(learnerId);
    for (const [k, s] of this.onboarding.entries()) {
      if (s.learnerId === learnerId) this.onboarding.delete(k);
    }
    this.customTopics.delete(learnerId);
    for (const k of this.topicStates.keys()) {
      if (k.startsWith(`${learnerId}:`)) this.topicStates.delete(k);
    }
    for (const k of this.mastery.keys()) {
      if (k.startsWith(`${learnerId}:`)) this.mastery.delete(k);
    }
    for (const k of this.attempts.keys()) {
      if (k.startsWith(`${learnerId}:`)) this.attempts.delete(k);
    }
    for (const k of this.snapshots.keys()) {
      if (k.startsWith(`${learnerId}:`)) this.snapshots.delete(k);
    }
    for (const k of this.chats.keys()) {
      if (k.startsWith(`${learnerId}:`)) this.chats.delete(k);
    }
  }
}

export function buildInitialTopicState(params: {
  learnerId: string;
  topic: TopicGraph;
  level: LearnerLevel;
  goalWhy: string;
  preferredPace: LearnerTopicState['preferredPace'];
  learningStyle: LearnerTopicState['learningStyle'];
}): LearnerTopicState {
  const firstNode = params.topic.nodes[0];
  const firstSub = firstNode?.subtopics[0];
  const now = new Date().toISOString();
  return {
    learnerId: params.learnerId,
    topicId: params.topic.id,
    calibratedLevel: params.level,
    goalWhy: params.goalWhy,
    preferredPace: params.preferredPace,
    learningStyle: params.learningStyle,
    activeConceptId: firstNode?.id ?? '',
    activeSubtopicId: firstSub?.id ?? '',
    navigationTrail: firstNode
      ? [{ conceptId: firstNode.id, subtopicId: firstSub?.id ?? null, visitedAt: now }]
      : [],
    conceptBookmarks: {},
    dailyQuests: createInitialQuests(params.topic.title),
    updatedAt: now,
  };
}

export function extractFormatsAcrossTopic(
  masteryMap: Record<string, ConceptMasteryState>,
): PracticeFormat[] {
  const set = new Set<PracticeFormat>();
  for (const m of Object.values(masteryMap)) {
    for (const f of m.formatsPracticed) set.add(f);
  }
  return Array.from(set);
}
