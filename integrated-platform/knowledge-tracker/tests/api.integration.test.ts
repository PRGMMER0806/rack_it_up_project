import { describe, expect, it } from 'vitest';
import { createApiApp } from '../src/worker/index';
import { MemoryTutorRepository } from '../src/worker/repository';
import type {
  CrosswordPracticeItem,
  MatchPuzzleItem,
  OnboardingSession,
  PracticeEvaluationResult,
  SequencePuzzleItem,
  TopicWorkspacePayload,
} from '../src/shared/types';

function makeHeaders(learnerId = 'test-learner-001') {
  return {
    'X-Learner-Id': learnerId,
    'Content-Type': 'application/json',
  };
}

describe('LuminaGraph end-to-end Worker API', () => {
  it('completes onboarding with level override, Explorer navigation, all 5 Testing formats, and Privacy reset', async () => {
    const repo = new MemoryTutorRepository();
    const app = createApiApp(repo);
    const headers = makeHeaders();

    // 1. Health & topic catalog
    const healthRes = await app.request('/api/health', { headers });
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; tutorEngineMode: string };
    expect(health.ok).toBe(true);
    expect(health.tutorEngineMode).toBe('deterministic');

    // 2. Start Voice onboarding -> transition through topic, goal, background, style_pace
    const startRes = await app.request('/api/onboarding/start', {
      method: 'POST',
      headers,
      body: JSON.stringify({ mode: 'voice' }),
    });
    expect(startRes.status).toBe(201);
    let { session } = (await startRes.json()) as { session: OnboardingSession };
    expect(session.mode).toBe('voice');

    const replies = [
      'Machine Learning',
      'Build an adaptive recommendation engine for my product',
      'I have built some Python scripts (3/5) and understand basic algebra',
      'Steady pace with visual diagrams and hands-on examples',
    ];

    for (const msg of replies) {
      const msgRes = await app.request(`/api/onboarding/${session.id}/message`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content: msg, mode: 'voice' }),
      });
      expect(msgRes.status).toBe(200);
      session = ((await msgRes.json()) as { session: OnboardingSession }).session;
    }

    expect(session.status).toBe('awaiting_level_confirmation');
    expect(session.estimatedLevel).toBeTruthy();

    // User corrects estimate to 'intermediate' and enters Knowledge Graph directly
    const confirmRes = await app.request(`/api/onboarding/${session.id}/confirm`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ confirmedLevel: 'intermediate' }),
    });
    expect(confirmRes.status).toBe(200);
    const { workspace } = (await confirmRes.json()) as { workspace: TopicWorkspacePayload };
    expect(workspace.topic.id).toBe('machine-learning-foundations');
    expect(workspace.topicState.calibratedLevel).toBe('intermediate');

    // 3. Explorer: navigate with bookmark note + complete subtopic + ask tutor
    const firstNode = workspace.topic.nodes[0];
    const secondNode = workspace.topic.nodes[1];

    const navRes = await app.request(`/api/topics/${workspace.topic.id}/navigate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        conceptId: firstNode.id,
        subtopicId: firstNode.subtopics[0].id,
        note: 'Remember to double-check group leakage!',
      }),
    });
    expect(navRes.status).toBe(200);

    // Move to second concept without losing first concept's bookmark
    const nav2Res = await app.request(`/api/topics/${workspace.topic.id}/navigate`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conceptId: secondNode.id }),
    });
    expect(nav2Res.status).toBe(200);
    const nav2Body = (await nav2Res.json()) as { topicState: TopicWorkspacePayload['topicState'] };
    expect(nav2Body.topicState.conceptBookmarks[firstNode.id]?.note).toContain('group leakage');

    const compRes = await app.request(
      `/api/topics/${workspace.topic.id}/explorer/complete-subtopic`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          conceptId: firstNode.id,
          subtopicId: firstNode.subtopics[0].id,
        }),
      },
    );
    expect(compRes.status).toBe(200);

    const askRes = await app.request(`/api/topics/${workspace.topic.id}/explorer/ask`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        conceptId: firstNode.id,
        question: 'Give me an example of leakage',
        mode: 'text',
      }),
    });
    expect(askRes.status).toBe(200);
    const askBody = (await askRes.json()) as { messages: Array<{ role: string; content: string }> };
    expect(askBody.messages.length).toBe(2);

    // 4. Testing: submit all 5 formats (mcq, text, voice, sequence/match puzzle, crossword)
    const mcqItem = workspace.topic.practiceItems.find((i) => i.format === 'mcq')!;
    const textItem = workspace.topic.practiceItems.find((i) => i.format === 'text' && !i.isChallenge)!;
    const voiceItem = workspace.topic.practiceItems.find((i) => i.format === 'voice')!;
    const seqItem = workspace.topic.practiceItems.find(
      (i): i is SequencePuzzleItem => i.format === 'puzzle' && i.puzzleKind === 'sequence',
    )!;
    const matchItem = workspace.topic.practiceItems.find(
      (i): i is MatchPuzzleItem => i.format === 'puzzle' && i.puzzleKind === 'match',
    )!;
    const cwItem = workspace.topic.practiceItems.find(
      (i): i is CrosswordPracticeItem => i.format === 'crossword',
    )!;

    // 4a. Wrong MCQ still gives non-punitive XP and helpful mistake explanation
    const wrongMcqRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: mcqItem.id,
        submission: { format: 'mcq', selectedOptionId: 'b' },
      }),
    });
    expect(wrongMcqRes.status).toBe(200);
    const wrongMcq = (await wrongMcqRes.json()) as PracticeEvaluationResult;
    expect(wrongMcq.isCorrect).toBe(false);
    expect(wrongMcq.xpEarned).toBeGreaterThan(0);
    expect(wrongMcq.mistakeExplanation).toBeTruthy();

    // 4b. Text answer
    const textRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: textItem.id,
        submission: {
          format: 'text',
          text: 'Overfitting occurs when training error is tiny while validation error stays high because the model memorized noise. Add regularization, dropout, or early stopping.',
        },
      }),
    });
    expect(textRes.status).toBe(200);
    expect(((await textRes.json()) as PracticeEvaluationResult).isCorrect).toBe(true);

    // 4c. Voice answer
    const voiceRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: voiceItem.id,
        submission: {
          format: 'voice',
          transcript:
            'Under class imbalance, accuracy hides rare missed fraud cases. Recall tracks caught positives while precision tracks false alarms.',
        },
      }),
    });
    expect(voiceRes.status).toBe(200);
    expect(((await voiceRes.json()) as PracticeEvaluationResult).isCorrect).toBe(true);

    // 4d. Sequence & Match puzzles
    const seqRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: seqItem.id,
        submission: { format: 'puzzle', puzzleKind: 'sequence', orderedIds: seqItem.correctOrder },
      }),
    });
    expect(seqRes.status).toBe(200);
    expect(((await seqRes.json()) as PracticeEvaluationResult).isCorrect).toBe(true);

    const matchPairs: Record<string, string> = {};
    for (const p of matchItem.pairs) matchPairs[p.id] = p.right;
    const matchRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: matchItem.id,
        submission: { format: 'puzzle', puzzleKind: 'match', pairs: matchPairs },
      }),
    });
    expect(matchRes.status).toBe(200);
    expect(((await matchRes.json()) as PracticeEvaluationResult).isCorrect).toBe(true);

    // 4e. Crossword completion unlocks Crossword badge
    const cwAnswers: Record<string, string> = {};
    for (const entry of cwItem.entries) cwAnswers[entry.id] = entry.answer;
    const cwRes = await app.request(`/api/topics/${workspace.topic.id}/practice/submit`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        itemId: cwItem.id,
        submission: { format: 'crossword', entryAnswers: cwAnswers },
      }),
    });
    expect(cwRes.status).toBe(200);
    const cwResult = (await cwRes.json()) as PracticeEvaluationResult;
    expect(cwResult.isCorrect).toBe(true);
    expect(cwResult.newlyEarnedBadges.some((b) => b.id === 'crossword-architect')).toBe(true);

    // 5. Privacy export & complete wipe
    const exportRes = await app.request('/api/privacy/export', { headers });
    expect(exportRes.status).toBe(200);
    const exported = (await exportRes.json()) as { learner?: { xp: number } };
    expect(exported.learner?.xp).toBeGreaterThan(0);

    const resetRes = await app.request('/api/privacy/reset', {
      method: 'DELETE',
      headers,
    });
    expect(resetRes.status).toBe(200);
  });

  it('synthesizes and persists arbitrary custom topics during onboarding', async () => {
    const repo = new MemoryTutorRepository();
    const app = createApiApp(repo);
    const headers = makeHeaders('custom-learner-999');

    const start = await app.request('/api/onboarding/start', {
      method: 'POST',
      headers,
      body: JSON.stringify({ mode: 'text' }),
    });
    let { session } = (await start.json()) as { session: OnboardingSession };

    for (const reply of [
      'Quantum Computing',
      'Understand qubits and quantum gates for a university seminar',
      'New to quantum mechanics (1/5)',
      'Gentle pace with visual mental models',
    ]) {
      const r = await app.request(`/api/onboarding/${session.id}/message`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content: reply, mode: 'text' }),
      });
      session = ((await r.json()) as { session: OnboardingSession }).session;
    }

    const confirm = await app.request(`/api/onboarding/${session.id}/confirm`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ confirmedLevel: 'beginner' }),
    });
    expect(confirm.status).toBe(200);
    const { workspace } = (await confirm.json()) as { workspace: TopicWorkspacePayload };
    expect(workspace.topic.isCustom).toBe(true);
    expect(workspace.topic.title).toBe('Quantum Computing');
    expect(workspace.topic.nodes.length).toBeGreaterThanOrEqual(5);
  });
});
