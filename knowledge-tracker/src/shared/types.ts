export type LearnerLevel = 'beginner' | 'intermediate' | 'advanced';
export type ConversationMode = 'text' | 'voice';
export type PreferredPace = 'gentle' | 'steady' | 'intensive';
export type LearningStyle = 'visual' | 'hands_on' | 'first_principles' | 'analogy';
export type PracticeFormat = 'mcq' | 'text' | 'voice' | 'puzzle' | 'crossword';
export type ConceptStatus =
  | 'unexplored'
  | 'exploring'
  | 'needs_practice'
  | 'developing'
  | 'mastered';
export type ConfidenceTier = 'early' | 'moderate' | 'strong';
export type EdgeRelation = 'requires' | 'enables' | 'related' | 'contrasts_with';

export interface LearnerPreferences {
  voiceReadout: boolean;
  voiceRate: number;
  highContrast: boolean;
  reducedMotion: boolean;
}

export interface BadgeAward {
  id: string;
  title: string;
  description: string;
  earnedAt: string;
  icon: string;
}

export interface LearnerProfile {
  id: string;
  displayName: string;
  activeTopicId: string | null;
  xp: number;
  streakDays: number;
  lastActiveAt: string;
  badges: BadgeAward[];
  preferences: LearnerPreferences;
  createdAt: string;
  updatedAt: string;
}

export type OnboardingStep =
  | 'topic'
  | 'goal'
  | 'background'
  | 'follow_up'
  | 'style_pace'
  | 'confirm_level'
  | 'done';

export interface ChatMessage {
  id: string;
  role: 'tutor' | 'learner';
  content: string;
  mode: ConversationMode;
  timestamp: string;
  quickReplies?: string[];
}

export interface OnboardingSession {
  id: string;
  learnerId: string;
  mode: ConversationMode;
  status: 'in_progress' | 'awaiting_level_confirmation' | 'completed';
  currentStep: OnboardingStep;
  topicQuery: string | null;
  resolvedTopicId: string | null;
  goalWhy: string | null;
  priorKnowledge: string | null;
  confidenceRating: number | null;
  preferredPace: PreferredPace | null;
  learningStyle: LearningStyle | null;
  estimatedLevel: LearnerLevel | null;
  confirmedLevel: LearnerLevel | null;
  levelReasoning: string | null;
  followUpAsked: boolean;
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface LevelAdaptiveExplanation {
  summary: string;
  coreIdea: string;
  analogy: string;
  visualMentalModel: string;
  handsOnExample: string;
  firstPrinciplesNote: string;
  pitfalls: string[];
  checkQuestion: string;
}

export interface Subtopic {
  id: string;
  title: string;
  estimatedMinutes: number;
  byLevel: Record<LearnerLevel, LevelAdaptiveExplanation>;
  keyTakeaways: string[];
}

export interface KnowledgeNode {
  id: string;
  title: string;
  cluster: string;
  layer: number; // topological depth for deterministic graph layout (0..N)
  summary: string;
  difficulty: LearnerLevel;
  subtopics: Subtopic[];
  relatedKeywords: string[];
}

export interface KnowledgeEdge {
  id: string;
  from: string;
  to: string;
  relation: EdgeRelation;
  label: string;
}

export interface McqPracticeItem {
  id: string;
  format: 'mcq';
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge: boolean;
  prompt: string;
  options: Array<{
    id: string;
    label: string;
    distractorFeedback: string;
  }>;
  correctOptionId: string;
  explanation: string;
}

export interface TextOrVoicePracticeItem {
  id: string;
  format: 'text' | 'voice';
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge: boolean;
  prompt: string;
  guidance: string;
  expectedKeyConcepts: string[];
  sampleStrongAnswer: string;
  explanation: string;
}

export interface SequencePuzzleItem {
  id: string;
  format: 'puzzle';
  puzzleKind: 'sequence';
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge: boolean;
  title: string;
  prompt: string;
  items: Array<{ id: string; text: string }>; // shuffled or ordered on client
  correctOrder: string[];
  explanation: string;
}

export interface MatchPuzzleItem {
  id: string;
  format: 'puzzle';
  puzzleKind: 'match';
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge: boolean;
  title: string;
  prompt: string;
  pairs: Array<{ id: string; left: string; right: string }>;
  explanation: string;
}

export interface CrosswordEntry {
  id: string;
  number: number;
  direction: 'across' | 'down';
  row: number;
  col: number;
  answer: string; // uppercase A-Z, no spaces
  clue: string;
  conceptId: string;
  explanation: string;
}

export interface CrosswordPracticeItem {
  id: string;
  format: 'crossword';
  conceptId: string;
  difficulty: LearnerLevel;
  isChallenge: boolean;
  title: string;
  prompt: string;
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
  explanation: string;
}

export type PracticeItem =
  | McqPracticeItem
  | TextOrVoicePracticeItem
  | SequencePuzzleItem
  | MatchPuzzleItem
  | CrosswordPracticeItem;

export interface TopicGraph {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  estimatedHours: number;
  isCustom?: boolean;
  nodes: KnowledgeNode[];
  edges: KnowledgeEdge[];
  practiceItems: PracticeItem[];
}

export interface ConceptMasteryState {
  conceptId: string;
  status: ConceptStatus;
  masteryEstimate: number; // 0-100
  uncertaintyMargin: number; // +- margin
  confidenceTier: ConfidenceTier;
  explorerCoverage: number; // 0-1
  completedSubtopics: string[];
  practiceAttemptsCount: number;
  correctAttemptsCount: number;
  formatsPracticed: PracticeFormat[];
  recentScores: number[];
  needsPracticeReason: string | null;
  lastPracticedAt: string | null;
  updatedAt: string;
}

export interface NavigationPlace {
  conceptId: string;
  subtopicId: string | null;
  visitedAt: string;
}

export interface ConceptBookmark {
  subtopicId: string;
  note: string;
  updatedAt: string;
}

export interface DailyQuest {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  completed: boolean;
  xpReward: number;
}

export interface LearnerTopicState {
  learnerId: string;
  topicId: string;
  calibratedLevel: LearnerLevel;
  goalWhy: string;
  preferredPace: PreferredPace;
  learningStyle: LearningStyle;
  activeConceptId: string;
  activeSubtopicId: string;
  navigationTrail: NavigationPlace[];
  conceptBookmarks: Record<string, ConceptBookmark>;
  dailyQuests: DailyQuest[];
  updatedAt: string;
}

export interface PracticeAttemptRecord {
  id: string;
  conceptId: string;
  itemId: string;
  format: PracticeFormat;
  isChallenge: boolean;
  score: number;
  isCorrect: boolean;
  feedbackSummary: string;
  xpEarned: number;
  createdAt: string;
}

export interface ProgressSnapshot {
  id: string;
  topicId: string;
  overallMastery: number;
  overallUncertainty: number;
  masteredCount: number;
  needsPracticeCount: number;
  eventLabel: string;
  conceptBreakdown: Record<string, number>;
  createdAt: string;
}

export interface PracticeEvaluationResult {
  score: number;
  isCorrect: boolean;
  xpEarned: number;
  feedbackHeadline: string;
  feedbackDetail: string;
  mistakeExplanation: string | null;
  matchedConcepts: string[];
  missingConcepts: string[];
  recommendedNextAction: 'advance' | 'practice_similar' | 'review_explorer';
  recommendedConceptId: string;
  updatedMastery: ConceptMasteryState;
  updatedLearner: LearnerProfile;
  newlyEarnedBadges: BadgeAward[];
  updatedQuests: DailyQuest[];
}

export interface TopicWorkspacePayload {
  learner: LearnerProfile;
  topic: TopicGraph;
  topicState: LearnerTopicState;
  masteryByConcept: Record<string, ConceptMasteryState>;
  recentAttempts: PracticeAttemptRecord[];
  snapshots: ProgressSnapshot[];
  recommendedPracticeIds: string[];
  tutorEngineMode: 'deterministic' | 'gemini' | 'openai';
}
