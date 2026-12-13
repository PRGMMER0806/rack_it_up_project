import { useState } from 'react';
import { Download, ShieldCheck, Trash2, X } from 'lucide-react';
import type { LearnerPreferences, LearnerProfile } from '../../shared/types';
import { exportLearnerData, resetLearnerData, updateLearnerPreferences } from '../lib/api';

interface PrivacyAndSettingsModalProps {
  learner: LearnerProfile;
  tutorEngineMode: 'deterministic' | 'gemini' | 'openai';
  onClose: () => void;
  onLearnerUpdated: (learner: LearnerProfile) => void;
  onAllDataReset: () => void;
}

export function PrivacyAndSettingsModal({
  learner,
  tutorEngineMode,
  onClose,
  onLearnerUpdated,
  onAllDataReset,
}: PrivacyAndSettingsModalProps) {
  const [prefs, setPrefs] = useState<LearnerPreferences>(learner.preferences);
  const [displayName, setDisplayName] = useState(learner.displayName);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSavePrefs() {
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      const res = await updateLearnerPreferences({ ...prefs, displayName });
      onLearnerUpdated(res.learner);
      setStatusMsg('Preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    setError(null);
    try {
      const data = await exportLearnerData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `luminagraph-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setStatusMsg('Downloaded your complete data export.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  }

  async function handleWipeAll() {
    setSaving(true);
    setError(null);
    try {
      await resetLearnerData();
      onAllDataReset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete data.');
      setSaving(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="modal-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={20} color="var(--brand-primary)" aria-hidden="true" />
            <h2 id="privacy-modal-title" style={{ margin: 0, fontSize: '1.22rem' }}>
              Privacy, Accessibility &amp; Tutor Engine
            </h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close settings dialog">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="banner banner-error" role="alert">
            <span>{error}</span>
          </div>
        )}
        {statusMsg && (
          <div className="banner banner-success" role="status">
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="card-muted" style={{ marginBottom: 16 }}>
          <h3 style={{ margin: '0 0 6px', fontSize: '0.98rem' }}>What Is Stored (Privacy Guarantee)</h3>
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.86rem', color: 'var(--ink-secondary)', display: 'grid', gap: 4 }}>
            <li>
              <strong>Pseudonymous ID:</strong> Your browser uses a random local workspace ID (<code>{learner.id}</code>)—no email, password, or third-party ad tracker.
            </li>
            <li>
              <strong>Stored in Cloudflare D1:</strong> Onboarding goals/preferences, concept mastery estimates, written/editable voice transcripts, practice attempts, and progress snapshots.
            </li>
            <li>
              <strong>Never stored:</strong> Raw microphone audio recordings are never uploaded or saved. Browser Web Speech API runs voice capture locally/via your browser engine and only user-reviewed transcripts are saved.
            </li>
            <li>
              <strong>Active Tutor Engine:</strong>{' '}
              {tutorEngineMode === 'deterministic'
                ? 'Built-in Pedagogical Engine (offline-capable, zero external API calls)'
                : `Connected External AI (${tutorEngineMode.toUpperCase()} — prompts sent only when configured)`}
            </li>
          </ul>
        </div>

        <div style={{ display: 'grid', gap: 12, marginBottom: 16 }}>
          <div>
            <label htmlFor="pref-display-name" style={{ display: 'block', fontWeight: 700, fontSize: '0.86rem', marginBottom: 4 }}>
              Learner Display Name
            </label>
            <input
              id="pref-display-name"
              className="input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prefs.voiceReadout}
              onChange={(e) => setPrefs((p) => ({ ...p, voiceReadout: e.target.checked }))}
            />
            <span>Auto-read tutor feedback aloud (Web Speech Synthesis)</span>
          </label>

          <div>
            <label htmlFor="pref-voice-rate" style={{ display: 'block', fontWeight: 700, fontSize: '0.86rem' }}>
              Voice Playback Speed ({prefs.voiceRate.toFixed(1)}x)
            </label>
            <input
              id="pref-voice-rate"
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={prefs.voiceRate}
              onChange={(e) => setPrefs((p) => ({ ...p, voiceRate: Number(e.target.value) }))}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prefs.highContrast}
              onChange={(e) => setPrefs((p) => ({ ...p, highContrast: e.target.checked }))}
            />
            <span>High-contrast accessibility palette</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={prefs.reducedMotion}
              onChange={(e) => setPrefs((p) => ({ ...p, reducedMotion: e.target.checked }))}
            />
            <span>Reduce animations and transitions</span>
          </label>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', borderTop: '1px solid var(--border-subtle)', paddingTop: 14 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={handleSavePrefs} disabled={saving}>
              Save Settings
            </button>
            <button type="button" className="btn" onClick={handleExport}>
              <Download size={15} aria-hidden="true" />
              <span>Export My Data (JSON)</span>
            </button>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              className="btn"
              style={{ color: 'var(--danger)', borderColor: '#f3b5b0' }}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={15} aria-hidden="true" />
              <span>Delete All Data</span>
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--danger)' }}>
                Confirm erase?
              </span>
              <button type="button" className="btn btn-danger btn-sm" onClick={handleWipeAll} disabled={saving}>
                Yes, Erase Everything
              </button>
              <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
