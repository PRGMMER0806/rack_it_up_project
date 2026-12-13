import type {
  ChatMessage,
  ConceptMasteryState,
  ConversationMode,
  DailyQuest,
  LearnerLevel,
  LearnerPreferences,
  LearnerProfile,
  LearnerTopicState,
  LearningStyle,
  OnboardingSession,
  PracticeEvaluationResult,
  PreferredPace,
  TopicWorkspacePayload,
} from '../../shared/types';
import type { SubmittedPracticePayload } from '../../shared/engine/evaluator';
import type { MasteryTransparencySpec } from '../../shared/engine/mastery';

const LEARNER_STORAGE_KEY = 'luminagraph_learner_id';

export function getOrCreateLearnerId(): string {
  try {
    const existing = window.localStorage.getItem(LEARNER_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated = `lrn-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    window.localStorage.setItem(LEARNER_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'guest-browser-learner';
  }
}

export function resetLocalLearnerId(): string {
  const generated = `lrn-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  try {
    window.localStorage.setItem(LEARNER_STORAGE_KEY, generated);
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
  return generated;
}

export interface TopicListItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  estimatedHours: number;
  conceptCount: number;
  isCustom: boolean;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const learnerId = getOrCreateLearnerId();
  const headers = new Headers(init?.headers);
  headers.set('X-Learner-Id', learnerId);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const resp = await fetch(path, { ...init, headers });
  if (!resp.ok) {
    let msg = `Request failed (${resp.status})`;
    try {
      const errBody = (await resp.json()) as { error?: string };
      if (errBody.error) msg = errBody.error;
    } catch {
      // Keep status message fallback
    }
    throw new ApiError(msg, resp.status);
  }
  return (await resp.json()) as T;
}

export function fetchHealth(): Promise<{
  ok: boolean;
  app: string;
  tutorEngineMode: 'deterministic' | 'gemini' | 'openai';
  masterySpec: MasteryTransparencySpec;
}> {
  return apiFetch('/api/health');
}

export function fetchTopics(): Promise<{
  curated: TopicListItem[];
  custom: TopicListItem[];
}> {
  return apiFetch('/api/topics');
}

export function fetchLearnerBootstrap(): Promise<{
  learner: LearnerProfile;
  latestOnboarding: OnboardingSession | null;
  customTopicsCount: number;
  tutorEngineMode: 'deterministic' | 'gemini' | 'openai';
}> {
  return apiFetch('/api/learner');
}

export function updateLearnerPreferences(
  prefs: Partial<LearnerPreferences> & { displayName?: string },
): Promise<{ learner: LearnerProfile }> {
  return apiFetch('/api/learner/preferences', {
    method: 'PATCH',
    body: JSON.stringify(prefs),
  });
}

export function startOnboarding(
  mode: ConversationMode,
): Promise<{ session: OnboardingSession }> {
  return apiFetch('/api/onboarding/start', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export function sendOnboardingReply(
  sessionId: string,
  payload: {
    content: string;
    mode: ConversationMode;
    overridePace?: PreferredPace;
    overrideStyle?: LearningStyle;
  },
): Promise<{ session: OnboardingSession }> {
  return apiFetch(`/api/onboarding/${encodeURIComponent(sessionId)}/message`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function confirmOnboarding(
  sessionId: string,
  confirmedLevel: LearnerLevel,
): Promise<{ session: OnboardingSession; workspace: TopicWorkspacePayload }> {
  return apiFetch(`/api/onboarding/${encodeURIComponent(sessionId)}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ confirmedLevel }),
  });
}

export function fetchWorkspace(topicId: string): Promise<TopicWorkspacePayload> {
  return apiFetch(`/api/topics/${encodeURIComponent(topicId)}/workspace`);
}

export function navigateConcept(
  topicId: string,
  payload: {
    conceptId: string;
    subtopicId?: string;
    note?: string;
    levelOverride?: LearnerLevel;
  },
): Promise<{ topicState: LearnerTopicState }> {
  return apiFetch(`/api/topics/${encodeURIComponent(topicId)}/navigate`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function completeSubtopic(
  topicId: string,
  conceptId: string,
  subtopicId: string,
): Promise<{
  updatedMastery: ConceptMasteryState;
  learner: LearnerProfile;
  dailyQuests: DailyQuest[];
  xpEarned: number;
}> {
  return apiFetch(`/api/topics/${encodeURIComponent(topicId)}/explorer/complete-subtopic`, {
    method: 'POST',
    body: JSON.stringify({ conceptId, subtopicId }),
  });
}

export function fetchExplorerChat(
  topicId: string,
  conceptId: string,
): Promise<{ messages: ChatMessage[] }> {
  return apiFetch(
    `/api/topics/${encodeURIComponent(topicId)}/explorer/${encodeURIComponent(conceptId)}/chat`,
  );
}

export function askExplorerTutor(
  topicId: string,
  payload: { conceptId: string; question: string; mode: ConversationMode },
): Promise<{ messages: ChatMessage[]; engineUsed: string }> {
  return apiFetch(`/api/topics/${encodeURIComponent(topicId)}/explorer/ask`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function submitPractice(
  topicId: string,
  itemId: string,
  submission: SubmittedPracticePayload,
): Promise<PracticeEvaluationResult> {
  return apiFetch(`/api/topics/${encodeURIComponent(topicId)}/practice/submit`, {
    method: 'POST',
    body: JSON.stringify({ itemId, submission }),
  });
}

export function exportLearnerData(): Promise<Record<string, unknown>> {
  return apiFetch('/api/privacy/export');
}

export async function resetLearnerData(): Promise<void> {
  await apiFetch('/api/privacy/reset', { method: 'DELETE' });
  resetLocalLearnerId();
}
