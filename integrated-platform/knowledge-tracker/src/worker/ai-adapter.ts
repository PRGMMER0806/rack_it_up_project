import type {
  KnowledgeNode,
  LearnerLevel,
  LearningStyle,
  PracticeItem,
  TextOrVoicePracticeItem,
} from '../shared/types';
import type { RawEvaluation } from '../shared/engine/evaluator';
import type { WorkerEnv } from './types';

export type ActiveTutorEngine = 'deterministic' | 'gemini' | 'openai';

export function detectActiveTutorEngine(env: Partial<WorkerEnv>): ActiveTutorEngine {
  const mode = (env.TUTOR_PROVIDER ?? 'auto').toLowerCase();
  if (mode === 'deterministic') return 'deterministic';
  if ((mode === 'auto' || mode === 'gemini') && env.GEMINI_API_KEY?.trim()) {
    return 'gemini';
  }
  if ((mode === 'auto' || mode === 'openai') && env.OPENAI_API_KEY?.trim()) {
    return 'openai';
  }
  return 'deterministic';
}

async function callConfiguredLlm(
  env: Partial<WorkerEnv>,
  systemPrompt: string,
  userPrompt: string,
): Promise<string | null> {
  const engine = detectActiveTutorEngine(env);
  if (engine === 'deterministic') return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    if (engine === 'gemini' && env.GEMINI_API_KEY) {
      const model = env.DEFAULT_AI_MODEL || 'gemini-2.5-flash';
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.35, maxOutputTokens: 450 },
          }),
        },
      );
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
    }

    if (engine === 'openai' && env.OPENAI_API_KEY) {
      const model = env.DEFAULT_AI_MODEL?.startsWith('gpt')
        ? env.DEFAULT_AI_MODEL
        : 'gpt-4o-mini';
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          temperature: 0.35,
          max_tokens: 450,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      return data.choices?.[0]?.message?.content?.trim() ?? null;
    }

    return null;
  } catch {
    // Graceful fallback to deterministic pedagogical engine on timeout or outage
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateExplorerTutorReply(params: {
  env: Partial<WorkerEnv>;
  topicTitle: string;
  node: KnowledgeNode;
  level: LearnerLevel;
  style: LearningStyle;
  goalWhy: string;
  question: string;
}): Promise<{ reply: string; engineUsed: ActiveTutorEngine }> {
  const activeEngine = detectActiveTutorEngine(params.env);
  const sub = params.node.subtopics[0];
  const levelContent = sub?.byLevel[params.level];

  if (activeEngine !== 'deterministic') {
    const sys = `You are LuminaGraph, a supportive Socratic personal tutor.
Topic: ${params.topicTitle}. Concept: ${params.node.title} (${params.node.summary}).
Learner level: ${params.level}. Learning style: ${params.style}. Learner goal: ${params.goalWhy || 'general mastery'}.
Keep your answer concise (3-5 sentences), encouraging, tailored to their level/goal, and end with one short check-your-understanding question.`;
    const llmText = await callConfiguredLlm(params.env, sys, params.question);
    if (llmText) {
      return { reply: llmText, engineUsed: activeEngine };
    }
  }

  // Deterministic pedagogical reply grounded in the Knowledge Graph concept
  const qLower = params.question.toLowerCase();
  const goalTail = params.goalWhy
    ? ` Connecting back to your goal ("${params.goalWhy}"), watch how ${params.node.title} shapes real decisions.`
    : '';

  let focusSection = levelContent?.coreIdea ?? params.node.summary;
  if (/(example|code|apply|use|real)/.test(qLower) && levelContent?.handsOnExample) {
    focusSection = `Here is a concrete way to apply **${params.node.title}** at your ${params.level} level: ${levelContent.handsOnExample}`;
  } else if (/(why|analogy|intuit|simple|explain)/.test(qLower) && levelContent?.analogy) {
    focusSection = `${levelContent.analogy} More concretely: ${levelContent.coreIdea}`;
  } else if (/(mistake|pitfall|wrong|trap|avoid)/.test(qLower) && levelContent?.pitfalls.length) {
    focusSection = `Watch out for this common pitfall in **${params.node.title}**: ${levelContent.pitfalls[0]}`;
  } else if (/(visual|diagram|model|picture)/.test(qLower) && levelContent?.visualMentalModel) {
    focusSection = `Mental model for **${params.node.title}**: \`${levelContent.visualMentalModel}\`. ${levelContent.coreIdea}`;
  }

  const checkQ = levelContent?.checkQuestion
    ? ` Quick check: ${levelContent.checkQuestion}`
    : '';

  return {
    reply: `${focusSection}${goalTail}${checkQ}`,
    engineUsed: 'deterministic',
  };
}

export async function enhanceFreeResponseEvaluation(params: {
  env: Partial<WorkerEnv>;
  item: PracticeItem;
  userAnswer: string;
  baseEvaluation: RawEvaluation;
  level: LearnerLevel;
}): Promise<RawEvaluation> {
  if (params.item.format !== 'text' && params.item.format !== 'voice') {
    return params.baseEvaluation;
  }
  const activeEngine = detectActiveTutorEngine(params.env);
  if (activeEngine === 'deterministic') {
    return params.baseEvaluation;
  }

  const freeItem = params.item as TextOrVoicePracticeItem;
  const sys = `You are a concise, non-punitive learning coach evaluating a ${params.level} learner's ${params.item.format} answer.
Prompt: ${freeItem.prompt}
Expected key concepts: ${freeItem.expectedKeyConcepts.join(', ')}
Model reference: ${freeItem.sampleStrongAnswer}
Respond strictly in JSON with keys: {"feedbackHeadline": string, "feedbackDetail": string, "mistakeExplanation": string | null}. Keep total response under 110 words.`;

  const raw = await callConfiguredLlm(params.env, sys, params.userAnswer);
  if (!raw) return params.baseEvaluation;

  try {
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return params.baseEvaluation;
    const parsed = JSON.parse(jsonMatch[0]) as {
      feedbackHeadline?: string;
      feedbackDetail?: string;
      mistakeExplanation?: string | null;
    };
    return {
      ...params.baseEvaluation,
      feedbackHeadline: parsed.feedbackHeadline || params.baseEvaluation.feedbackHeadline,
      feedbackDetail: parsed.feedbackDetail || params.baseEvaluation.feedbackDetail,
      mistakeExplanation:
        parsed.mistakeExplanation !== undefined
          ? parsed.mistakeExplanation
          : params.baseEvaluation.mistakeExplanation,
    };
  } catch {
    return params.baseEvaluation;
  }
}
