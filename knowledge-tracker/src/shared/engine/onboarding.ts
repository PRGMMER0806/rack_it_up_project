import type {
  ChatMessage,
  ConversationMode,
  LearnerLevel,
  LearningStyle,
  OnboardingSession,
  PreferredPace,
} from '../types';
import { CURATED_TOPICS, resolveTopicFromQuery } from '../curriculum';

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

export function createOnboardingSession(
  learnerId: string,
  mode: ConversationMode,
  nowIso = new Date().toISOString(),
): OnboardingSession {
  const topicExamples = CURATED_TOPICS.map((t) => t.title).slice(0, 4);
  const welcomeContent =
    mode === 'voice'
      ? 'Voice tutor ready! Hold or press the microphone button (or type anytime) and tell me: What topic would you like to learn today?'
      : 'Welcome to LuminaGraph! Let’s calibrate your personal knowledge graph in 4 quick questions. First: What topic would you like to learn?';

  return {
    id: makeId('onb'),
    learnerId,
    mode,
    status: 'in_progress',
    currentStep: 'topic',
    topicQuery: null,
    resolvedTopicId: null,
    goalWhy: null,
    priorKnowledge: null,
    confidenceRating: null,
    preferredPace: null,
    learningStyle: null,
    estimatedLevel: null,
    confirmedLevel: null,
    levelReasoning: null,
    followUpAsked: false,
    messages: [
      {
        id: makeId('msg'),
        role: 'tutor',
        content: welcomeContent,
        mode,
        timestamp: nowIso,
        quickReplies: topicExamples,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function parseConfidenceRating(text: string): number | null {
  const match = text.match(/\b([1-5])\b/);
  if (match) return Number(match[1]);
  const lower = text.toLowerCase();
  if (/(brand new|never|zero|scratch|none|no idea|complete beginner)/.test(lower)) return 1;
  if (/(little|basic|dabbled|heard of|starting|beginner)/.test(lower)) return 2;
  if (/(some|familiar|comfortable|built a bit|moderate|intermediate|okay)/.test(lower)) return 3;
  if (/(confident|solid|experienced|pretty good|work with it)/.test(lower)) return 4;
  if (/(expert|advanced|deep|production|teach|years)/.test(lower)) return 5;
  return null;
}

function inferPace(text: string): PreferredPace {
  const lower = text.toLowerCase();
  if (/(gentle|slow|easy|unhurried|bite|light|relaxed)/.test(lower)) return 'gentle';
  if (/(fast|intensive|deep|challenge|accelerated|quick)/.test(lower)) return 'intensive';
  return 'steady';
}

function inferLearningStyle(text: string): LearningStyle {
  const lower = text.toLowerCase();
  if (/(visual|diagram|picture|graph|chart|mental model)/.test(lower)) return 'visual';
  if (/(hand|example|code|project|build|practice|exercise)/.test(lower)) return 'hands_on';
  if (/(theory|first principle|math|why|proof|deep|formal)/.test(lower)) return 'first_principles';
  if (/(story|analogy|metaphor|everyday|intuitive)/.test(lower)) return 'analogy';
  return 'visual';
}

function estimateLevel(params: {
  priorKnowledge: string;
  confidenceRating: number;
  followUpText?: string;
}): { level: LearnerLevel; reasoning: string } {
  const combined = `${params.priorKnowledge} ${params.followUpText ?? ''}`.toLowerCase();
  const conf = params.confidenceRating;

  let score = conf * 2; // 2..10

  if (/(years|production|architect|research|derive|built multiple|expert|advanced)/.test(combined)) {
    score += 3;
  } else if (/(project|worked with|some experience|familiar|intermediate|course)/.test(combined)) {
    score += 1;
  } else if (/(never|new|scratch|beginner|first time|no background)/.test(combined)) {
    score -= 2;
  }

  let level: LearnerLevel = 'beginner';
  if (score >= 9) {
    level = 'advanced';
  } else if (score >= 5) {
    level = 'intermediate';
  }

  const reasoning = `Based on your confidence (${conf}/5) and background ("${params.priorKnowledge.slice(0, 90)}${params.priorKnowledge.length > 90 ? '...' : ''}"), I estimate **${level.toUpperCase()}**. You can accept this or adjust it right below before entering the graph.`;

  return { level, reasoning };
}

function needsFollowUpProbe(priorKnowledge: string, conf: number | null): boolean {
  const words = priorKnowledge.trim().split(/\s+/).length;
  // Ask a brief clarifying question when description is vague or confidence mismatches text
  if (conf === null) return true;
  const lower = priorKnowledge.toLowerCase();
  const mentionsAdvanced = /(years|production|expert|built)/.test(lower);
  const mentionsBeginner = /(never|new|scratch|nothing)/.test(lower);
  if ((mentionsAdvanced && conf <= 2) || (mentionsBeginner && conf >= 4)) return true;
  if (words <= 3 && conf === 3) return true;
  return false;
}

export function advanceOnboardingSession(params: {
  session: OnboardingSession;
  userInput: string;
  mode: ConversationMode;
  overridePace?: PreferredPace;
  overrideStyle?: LearningStyle;
  nowIso?: string;
}): OnboardingSession {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const text = params.userInput.trim();
  const session: OnboardingSession = {
    ...params.session,
    mode: params.mode,
    messages: [
      ...params.session.messages,
      {
        id: makeId('msg'),
        role: 'learner',
        content: text,
        mode: params.mode,
        timestamp: nowIso,
      },
    ],
    updatedAt: nowIso,
  };

  let tutorReply = '';
  let quickReplies: string[] | undefined;

  switch (session.currentStep) {
    case 'topic': {
      const { topic, matchedCurated } = resolveTopicFromQuery(text);
      session.topicQuery = text;
      session.resolvedTopicId = topic.id;
      session.currentStep = 'goal';
      tutorReply = matchedCurated
        ? `Awesome choice — **${topic.title}** has a full interactive graph waiting for you. Why do you want to learn it, and what do you hope to build or do with it?`
        : `Great topic — I’ll synthesize a personalized knowledge graph for **${topic.title}**. Why do you want to learn it, and what do you hope to accomplish with it?`;
      quickReplies = [
        'Build a real-world project',
        'Prepare for interviews or work',
        'Understand the fundamentals deeply',
      ];
      break;
    }

    case 'goal': {
      session.goalWhy = text;
      // Re-resolve custom topic with goal context if custom
      if (session.topicQuery) {
        const { topic } = resolveTopicFromQuery(session.topicQuery, text);
        session.resolvedTopicId = topic.id;
      }
      session.currentStep = 'background';
      tutorReply =
        'Got it — I’ll tailor examples toward that goal. How much do you already know about this topic, and how confident do you feel (1 = brand new, 5 = very confident)?';
      quickReplies = [
        'Brand new (1/5) — starting from scratch',
        'Know the basics (3/5) — want solid structure',
        'Experienced (4/5) — want deeper nuances',
      ];
      break;
    }

    case 'background': {
      session.priorKnowledge = text;
      const conf = parseConfidenceRating(text);
      session.confidenceRating = conf;

      if (!session.followUpAsked && needsFollowUpProbe(text, conf)) {
        session.followUpAsked = true;
        session.currentStep = 'follow_up';
        tutorReply =
          'Quick follow-up so I calibrate accurately: on a 1–5 scale, how comfortable are you applying core terms in practice, and have you built or solved anything with this before?';
        quickReplies = [
          '1/5 — completely new to the ideas',
          '3/5 — followed tutorials or read about it',
          '4/5 — applied it in real tasks, want depth',
        ];
      } else {
        session.confidenceRating = conf ?? 2;
        session.currentStep = 'style_pace';
        tutorReply =
          'Nice. Last calibration question: what pace (Gentle / Steady / Intensive) and learning style (Visual diagrams / Hands-on examples / First-principles theory / Stories & analogies) fit you best?';
        quickReplies = [
          'Steady pace + Visual & hands-on examples',
          'Gentle pace + Everyday analogies',
          'Intensive pace + First-principles theory',
        ];
      }
      break;
    }

    case 'follow_up': {
      const conf = parseConfidenceRating(text) ?? session.confidenceRating ?? 2;
      session.confidenceRating = conf;
      session.priorKnowledge = `${session.priorKnowledge ?? ''} (${text})`.trim();
      session.currentStep = 'style_pace';
      tutorReply =
        'Thanks — that makes your starting point crystal clear! What pace (Gentle / Steady / Intensive) and learning style (Visual / Hands-on / First-principles / Analogies) do you prefer?';
      quickReplies = [
        'Steady pace + Visual & hands-on examples',
        'Gentle pace + Analogies',
        'Intensive pace + First-principles',
      ];
      break;
    }

    case 'style_pace': {
      const pace = params.overridePace ?? inferPace(text);
      const style = params.overrideStyle ?? inferLearningStyle(text);
      session.preferredPace = pace;
      session.learningStyle = style;

      const { level, reasoning } = estimateLevel({
        priorKnowledge: session.priorKnowledge ?? '',
        confidenceRating: session.confidenceRating ?? 2,
      });
      session.estimatedLevel = level;
      session.confirmedLevel = level;
      session.levelReasoning = reasoning;
      session.currentStep = 'confirm_level';
      session.status = 'awaiting_level_confirmation';

      tutorReply = `${reasoning} Confirm below or switch to Beginner, Intermediate, or Advanced to jump straight into your topic!`;
      break;
    }

    case 'confirm_level': {
      const lower = text.toLowerCase();
      if (lower.includes('beginner')) session.confirmedLevel = 'beginner';
      else if (lower.includes('intermediate')) session.confirmedLevel = 'intermediate';
      else if (lower.includes('advanced')) session.confirmedLevel = 'advanced';
      session.status = 'completed';
      session.currentStep = 'done';
      tutorReply = `Locked in at **${(session.confirmedLevel ?? 'beginner').toUpperCase()}** level! Launching your Knowledge Graph now.`;
      break;
    }

    case 'done': {
      tutorReply = 'Your onboarding calibration is complete—ready whenever you enter your topic!';
      break;
    }
  }

  const tutorMessage: ChatMessage = {
    id: makeId('msg'),
    role: 'tutor',
    content: tutorReply,
    mode: params.mode,
    timestamp: nowIso,
    quickReplies,
  };

  session.messages = [...session.messages, tutorMessage];
  return session;
}

export function confirmOnboardingLevel(params: {
  session: OnboardingSession;
  confirmedLevel: LearnerLevel;
  nowIso?: string;
}): OnboardingSession {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const adjusted = params.confirmedLevel !== params.session.estimatedLevel;
  const msg: ChatMessage = {
    id: makeId('msg'),
    role: 'tutor',
    content: adjusted
      ? `Updated your starting calibration to **${params.confirmedLevel.toUpperCase()}** as requested. Taking you straight into your Knowledge Graph!`
      : `Confirmed **${params.confirmedLevel.toUpperCase()}** level. Taking you straight into your Knowledge Graph!`,
    mode: params.session.mode,
    timestamp: nowIso,
  };

  return {
    ...params.session,
    confirmedLevel: params.confirmedLevel,
    status: 'completed',
    currentStep: 'done',
    messages: [...params.session.messages, msg],
    updatedAt: nowIso,
  };
}
