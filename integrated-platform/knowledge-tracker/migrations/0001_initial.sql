-- LuminaGraph initial D1 schema
-- Privacy note: Stores pseudonymous learner UUIDs and learning progress only.
-- No raw voice audio is persisted; only user-confirmed transcripts and structured progress.

CREATE TABLE IF NOT EXISTS learners (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Explorer',
  active_topic_id TEXT,
  xp INTEGER NOT NULL DEFAULT 0,
  streak_days INTEGER NOT NULL DEFAULT 1,
  last_active_at TEXT NOT NULL,
  badges_json TEXT NOT NULL DEFAULT '[]',
  preferences_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS onboarding_sessions (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('text', 'voice')),
  status TEXT NOT NULL CHECK (status IN ('in_progress', 'awaiting_level_confirmation', 'completed')),
  current_step TEXT NOT NULL,
  topic_query TEXT,
  resolved_topic_id TEXT,
  goal_why TEXT,
  prior_knowledge TEXT,
  confidence_rating INTEGER,
  preferred_pace TEXT,
  learning_style TEXT,
  estimated_level TEXT,
  confirmed_level TEXT,
  level_reasoning TEXT,
  follow_up_asked INTEGER NOT NULL DEFAULT 0,
  messages_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_onboarding_learner ON onboarding_sessions (learner_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS learner_topic_state (
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  calibrated_level TEXT NOT NULL CHECK (calibrated_level IN ('beginner', 'intermediate', 'advanced')),
  goal_why TEXT,
  preferred_pace TEXT NOT NULL DEFAULT 'steady',
  learning_style TEXT NOT NULL DEFAULT 'visual',
  active_concept_id TEXT,
  active_subtopic_id TEXT,
  navigation_trail_json TEXT NOT NULL DEFAULT '[]',
  concept_bookmarks_json TEXT NOT NULL DEFAULT '{}',
  daily_quests_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (learner_id, topic_id)
);

CREATE TABLE IF NOT EXISTS concept_mastery (
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unexplored', 'exploring', 'needs_practice', 'developing', 'mastered')),
  mastery_estimate REAL NOT NULL DEFAULT 0,
  uncertainty_margin REAL NOT NULL DEFAULT 28,
  confidence_tier TEXT NOT NULL DEFAULT 'early',
  explorer_coverage REAL NOT NULL DEFAULT 0,
  completed_subtopics_json TEXT NOT NULL DEFAULT '[]',
  practice_attempts_count INTEGER NOT NULL DEFAULT 0,
  correct_attempts_count INTEGER NOT NULL DEFAULT 0,
  formats_practiced_json TEXT NOT NULL DEFAULT '[]',
  recent_scores_json TEXT NOT NULL DEFAULT '[]',
  needs_practice_reason TEXT,
  last_practiced_at TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (learner_id, topic_id, concept_id)
);

CREATE INDEX IF NOT EXISTS idx_mastery_learner_topic ON concept_mastery (learner_id, topic_id);

CREATE TABLE IF NOT EXISTS practice_attempts (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('mcq', 'text', 'voice', 'puzzle', 'crossword')),
  is_challenge INTEGER NOT NULL DEFAULT 0,
  submitted_answer_json TEXT NOT NULL,
  score REAL NOT NULL,
  is_correct INTEGER NOT NULL,
  feedback_summary TEXT NOT NULL,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attempts_learner_topic ON practice_attempts (learner_id, topic_id, created_at DESC);

CREATE TABLE IF NOT EXISTS progress_snapshots (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  overall_mastery REAL NOT NULL,
  overall_uncertainty REAL NOT NULL,
  mastered_count INTEGER NOT NULL,
  needs_practice_count INTEGER NOT NULL,
  event_label TEXT NOT NULL,
  concept_breakdown_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_snapshots_learner_topic ON progress_snapshots (learner_id, topic_id, created_at ASC);

CREATE TABLE IF NOT EXISTS custom_topics (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  title TEXT NOT NULL,
  graph_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custom_topics_learner ON custom_topics (learner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS explorer_chats (
  id TEXT PRIMARY KEY,
  learner_id TEXT NOT NULL,
  topic_id TEXT NOT NULL,
  concept_id TEXT NOT NULL,
  messages_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_explorer_chats ON explorer_chats (learner_id, topic_id, concept_id);
