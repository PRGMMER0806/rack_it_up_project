import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Compass,
  FlaskConical,
  Loader2,
  Moon,
  Network,
  PlusCircle,
  Settings2,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  ConceptMasteryState,
  DailyQuest,
  LearnerProfile,
  LearnerTopicState,
  OnboardingSession,
  PracticeEvaluationResult,
  TopicWorkspacePayload,
} from '../shared/types';
import {
  fetchLearnerBootstrap,
  fetchTopics,
  fetchWorkspace,
  navigateConcept,
  updateLearnerPreferences,
  type TopicListItem,
} from './lib/api';
import { OnboardingFlow } from './components/OnboardingFlow';
import { ExplorerMode } from './components/ExplorerMode';
import { TestingMode } from './components/TestingMode';
import { KnowledgeGraphView } from './components/KnowledgeGraphView';
import { PrivacyAndSettingsModal } from './components/PrivacyAndSettingsModal';

type WorkspaceTab = 'explorer' | 'testing' | 'graph';

export function App() {
  const [darkTheme, setDarkTheme] = useState(() => {
    try {
      return window.localStorage.getItem('luminagraph-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [learner, setLearner] = useState<LearnerProfile | null>(null);
  const [latestOnboarding, setLatestOnboarding] = useState<OnboardingSession | null>(null);
  const [curatedTopics, setCuratedTopics] = useState<TopicListItem[]>([]);
  const [customTopics, setCustomTopics] = useState<TopicListItem[]>([]);
  const [tutorEngineMode, setTutorEngineMode] = useState<'deterministic' | 'gemini' | 'openai'>(
    'deterministic',
  );

  const [workspace, setWorkspace] = useState<TopicWorkspacePayload | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('explorer');
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [testingConceptFilter, setTestingConceptFilter] = useState<string | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  const loadBootstrap = useCallback(async () => {
    setBootLoading(true);
    setBootError(null);
    try {
      const [boot, topics] = await Promise.all([fetchLearnerBootstrap(), fetchTopics()]);
      setLearner(boot.learner);
      setLatestOnboarding(boot.latestOnboarding);
      setTutorEngineMode(boot.tutorEngineMode);
      setCuratedTopics(topics.curated);
      setCustomTopics(topics.custom);

      if (boot.learner.activeTopicId) {
        try {
          const ws = await fetchWorkspace(boot.learner.activeTopicId);
          setWorkspace(ws);
          setShowOnboarding(false);
        } catch {
          setShowOnboarding(true);
        }
      } else {
        setShowOnboarding(true);
      }
    } catch (err) {
      setBootError(
        err instanceof Error
          ? err.message
          : 'Unable to reach LuminaGraph API. Ensure the Worker dev server is running.',
      );
    } finally {
      setBootLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // Apply accessibility preferences on document root
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', darkTheme ? 'dark' : 'light');
    if (learner?.preferences.highContrast) {
      root.setAttribute('data-contrast', 'high');
    } else {
      root.removeAttribute('data-contrast');
    }
    if (learner?.preferences.reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }, [darkTheme, learner?.preferences.highContrast, learner?.preferences.reducedMotion]);

  function handleToggleTheme() {
    setDarkTheme((current) => {
      const next = !current;
      try {
        window.localStorage.setItem('luminagraph-theme', next ? 'dark' : 'light');
      } catch {
        // The current tab still switches theme when storage is unavailable.
      }
      return next;
    });
  }

  async function handleEnterTopic(topicId: string) {
    setBootLoading(true);
    setBootError(null);
    try {
      const ws = await fetchWorkspace(topicId);
      setWorkspace(ws);
      setLearner(ws.learner);
      setShowOnboarding(false);
      setActiveTab('explorer');
      const topics = await fetchTopics();
      setCuratedTopics(topics.curated);
      setCustomTopics(topics.custom);
    } catch (err) {
      setBootError(err instanceof Error ? err.message : 'Failed to load topic workspace.');
    } finally {
      setBootLoading(false);
    }
  }

  async function handleEnterFromOnboarding(ws: TopicWorkspacePayload) {
    setWorkspace(ws);
    setLearner(ws.learner);
    setShowOnboarding(false);
    setActiveTab('explorer');
    try {
      const topics = await fetchTopics();
      setCuratedTopics(topics.curated);
      setCustomTopics(topics.custom);
    } catch {
      // Non-blocking refresh
    }
  }

  async function handleToggleVoiceReadout() {
    if (!learner) return;
    const nextVal = !learner.preferences.voiceReadout;
    try {
      const res = await updateLearnerPreferences({ voiceReadout: nextVal });
      setLearner(res.learner);
    } catch {
      // Ignore transient toggle failure
    }
  }

  function handleTopicStateUpdated(nextState: LearnerTopicState) {
    setWorkspace((prev) => (prev ? { ...prev, topicState: nextState } : prev));
  }

  function handleMasteryUpdated(
    conceptId: string,
    mastery: ConceptMasteryState,
    updatedLearner: LearnerProfile,
    quests: DailyQuest[],
  ) {
    setLearner(updatedLearner);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            learner: updatedLearner,
            topicState: { ...prev.topicState, dailyQuests: quests },
            masteryByConcept: { ...prev.masteryByConcept, [conceptId]: mastery },
          }
        : prev,
    );
  }

  function handlePracticeEvaluated(result: PracticeEvaluationResult) {
    setLearner(result.updatedLearner);
    setWorkspace((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        learner: result.updatedLearner,
        topicState: { ...prev.topicState, dailyQuests: result.updatedQuests },
        masteryByConcept: {
          ...prev.masteryByConcept,
          [result.updatedMastery.conceptId]: result.updatedMastery,
        },
      };
    });
    // Refresh snapshots silently so timeline chart reflects new attempt
    if (workspace) {
      fetchWorkspace(workspace.topic.id)
        .then((fresh) => {
          setWorkspace((curr) =>
            curr
              ? {
                  ...curr,
                  snapshots: fresh.snapshots,
                  recentAttempts: fresh.recentAttempts,
                }
              : curr,
          );
        })
        .catch(() => {});
    }
  }

  async function jumpToExplorerConcept(conceptId: string) {
    if (!workspace) return;
    setActiveTab('explorer');
    try {
      const res = await navigateConcept(workspace.topic.id, { conceptId });
      handleTopicStateUpdated(res.topicState);
    } catch {
      // Keep tab switch even if nav note update fails
    }
  }

  function jumpToTestingConcept(conceptId: string) {
    setTestingConceptFilter(conceptId);
    setActiveTab('testing');
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main learning content
      </a>

      <header className="top-header">
        <div className="top-header-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              LG
            </div>
            <div>
              <p className="brand-title">LuminaGraph</p>
              <p className="brand-subtitle">
                AI Personal Tutor &amp; Knowledge Graph ·{' '}
                {tutorEngineMode === 'deterministic'
                  ? 'Built-in Engine'
                  : `${tutorEngineMode.toUpperCase()} AI Connected`}
              </p>
            </div>
          </div>

          <div className="hud-pills">
            <button
              type="button"
              className="btn btn-sm theme-toggle"
              onClick={handleToggleTheme}
              aria-label={`Switch to ${darkTheme ? 'light' : 'dark'} theme`}
              aria-pressed={darkTheme}
              title={`Switch to ${darkTheme ? 'light' : 'dark'} theme`}
            >
              {darkTheme ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
              <span>{darkTheme ? 'Light theme' : 'Dark theme'}</span>
            </button>
            {learner && (
              <>
                <span className="hud-pill hud-pill--xp" title="Knowledge XP (never deducted for mistakes)">
                  <Sparkles size={15} aria-hidden="true" />
                  <span>{learner.xp} XP</span>
                </span>
                <span className="hud-pill" title="Unlocked learning badges">
                  <Award size={15} aria-hidden="true" />
                  <span>{learner.badges.length} Badges</span>
                </span>
              </>
            )}

            {workspace && !showOnboarding && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setLatestOnboarding(null);
                  setShowOnboarding(true);
                }}
              >
                <PlusCircle size={15} aria-hidden="true" />
                <span>New Topic / Onboard</span>
              </button>
            )}

            {workspace && showOnboarding && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setShowOnboarding(false)}
              >
                <Compass size={15} aria-hidden="true" />
                <span>Resume {workspace.topic.title}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowPrivacyModal(true)}
              aria-label="Open privacy and accessibility settings"
            >
              <Settings2 size={15} aria-hidden="true" />
              <span>Privacy &amp; Access</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="main-container">
        {bootLoading && (
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10 }} role="status">
            <Loader2 size={20} aria-hidden="true" />
            <span>Loading your personal Knowledge Graph workspace…</span>
          </div>
        )}

        {!bootLoading && bootError && (
          <div className="banner banner-error" role="alert">
            <div>
              <strong>Connection Issue:</strong> {bootError}
            </div>
            <button type="button" className="btn btn-sm" onClick={() => void loadBootstrap()}>
              Retry
            </button>
          </div>
        )}

        {!bootLoading && !bootError && showOnboarding && learner && (
          <OnboardingFlow
            initialSession={latestOnboarding}
            curatedTopics={curatedTopics}
            customTopics={customTopics}
            voiceReadoutEnabled={learner.preferences.voiceReadout}
            voiceRate={learner.preferences.voiceRate}
            onEnterWorkspace={(ws) => void handleEnterFromOnboarding(ws)}
            onJumpToTopic={(id) => void handleEnterTopic(id)}
            onToggleVoiceReadout={() => void handleToggleVoiceReadout()}
          />
        )}

        {!bootLoading && !bootError && !showOnboarding && workspace && learner && (
          <>
            {/* Topic Workspace Mode Bar */}
            <nav className="workspace-nav" aria-label="Learning modes">
              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <h1 style={{ margin: 0, fontSize: '1.28rem', fontFamily: 'var(--font-display)' }}>
                    {workspace.topic.title}
                  </h1>
                  <span className="status-chip status-developing">
                    Level: {workspace.topicState.calibratedLevel}
                  </span>
                </div>
                <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                  {workspace.topic.subtitle}
                </p>
              </div>

              <div className="tab-group" role="tablist" aria-label="Workspace views">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'explorer'}
                  className="tab-btn"
                  onClick={() => setActiveTab('explorer')}
                >
                  <BookOpen size={17} aria-hidden="true" />
                  <span>Explorer</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'testing'}
                  className="tab-btn"
                  onClick={() => {
                    setTestingConceptFilter(null);
                    setActiveTab('testing');
                  }}
                >
                  <FlaskConical size={17} aria-hidden="true" />
                  <span>Testing &amp; Games</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'graph'}
                  className="tab-btn"
                  onClick={() => setActiveTab('graph')}
                >
                  <Network size={17} aria-hidden="true" />
                  <span>Progress &amp; Graph</span>
                </button>
              </div>
            </nav>

            {activeTab === 'explorer' && (
              <ExplorerMode
                topic={workspace.topic}
                topicState={workspace.topicState}
                masteryByConcept={workspace.masteryByConcept}
                voiceReadoutEnabled={learner.preferences.voiceReadout}
                voiceRate={learner.preferences.voiceRate}
                onTopicStateUpdated={handleTopicStateUpdated}
                onMasteryUpdated={handleMasteryUpdated}
                onJumpToTesting={jumpToTestingConcept}
              />
            )}

            {activeTab === 'testing' && (
              <TestingMode
                topic={workspace.topic}
                calibratedLevel={workspace.topicState.calibratedLevel}
                masteryByConcept={workspace.masteryByConcept}
                dailyQuests={workspace.topicState.dailyQuests}
                recentAttempts={workspace.recentAttempts}
                initialConceptFilter={testingConceptFilter}
                voiceReadoutEnabled={learner.preferences.voiceReadout}
                voiceRate={learner.preferences.voiceRate}
                onPracticeEvaluated={handlePracticeEvaluated}
                onReviewInExplorer={(id) => void jumpToExplorerConcept(id)}
              />
            )}

            {activeTab === 'graph' && (
              <KnowledgeGraphView
                topic={workspace.topic}
                masteryByConcept={workspace.masteryByConcept}
                snapshots={workspace.snapshots}
                activeConceptId={workspace.topicState.activeConceptId}
                onOpenExplorer={(id) => void jumpToExplorerConcept(id)}
                onOpenTesting={jumpToTestingConcept}
              />
            )}
          </>
        )}
      </main>

      {showPrivacyModal && learner && (
        <PrivacyAndSettingsModal
          learner={learner}
          tutorEngineMode={tutorEngineMode}
          onClose={() => setShowPrivacyModal(false)}
          onLearnerUpdated={(updated) => setLearner(updated)}
          onAllDataReset={() => {
            setShowPrivacyModal(false);
            setWorkspace(null);
            setLatestOnboarding(null);
            setShowOnboarding(true);
            void loadBootstrap();
          }}
        />
      )}
    </div>
  );
}
