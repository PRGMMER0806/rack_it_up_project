import type {
  KnowledgeEdge,
  KnowledgeNode,
  PracticeItem,
  TopicGraph,
} from '../types';
import { buildCrosswordPuzzle } from './crossword-builder';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
}

function titleCase(input: string): string {
  return input
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function cleanKeywordWord(word: string): string {
  return word.toUpperCase().replace(/[^A-Z]/g, '');
}

/**
 * Generates a rich 7-concept Knowledge Graph + multi-level Explorer content +
 * 5-format Testing suite (including a validated intersecting Crossword) for any
 * user-entered topic outside the built-in curated catalog.
 */
export function synthesizeCustomTopicGraph(rawTopic: string, goalWhy?: string | null): TopicGraph {
  const cleanTitle = titleCase(rawTopic || 'Applied Problem Solving');
  const slug = slugify(cleanTitle) || 'custom-topic';
  const id = `custom-${slug}`;
  const goalContext = goalWhy?.trim()
    ? `applied toward "${goalWhy.trim()}"`
    : 'for practical, real-world fluency';

  const nodeTemplates: Array<{
    key: string;
    title: string;
    cluster: string;
    layer: number;
    difficulty: 'beginner' | 'intermediate' | 'advanced';
    summary: string;
    keywords: string[];
    beginnerCore: string;
    intermediateCore: string;
    advancedCore: string;
  }> = [
    {
      key: 'mental-model',
      title: `${cleanTitle}: Core Mental Model`,
      cluster: 'Foundations',
      layer: 0,
      difficulty: 'beginner',
      summary: `What ${cleanTitle} is fundamentally trying to solve, its key vocabulary, and how parts fit together.`,
      keywords: ['model', 'terms', 'scope', 'goal'],
      beginnerCore: `Start by framing ${cleanTitle} as a clear input-to-outcome system ${goalContext}, focusing on the 3–4 everyday building blocks before memorizing jargon.`,
      intermediateCore: `Map the primary entities, constraints, and feedback loops in ${cleanTitle} so you can reason cleanly about trade-offs rather than isolated recipes.`,
      advancedCore: `Examine the formal boundaries, invariant assumptions, and failure conditions underlying ${cleanTitle} at scale.`,
    },
    {
      key: 'building-blocks',
      title: `Key Primitives & Mechanics`,
      cluster: 'Foundations',
      layer: 1,
      difficulty: 'beginner',
      summary: `The fundamental units, rules, and transformations inside ${cleanTitle}.`,
      keywords: ['units', 'rules', 'inputs', 'flow'],
      beginnerCore: `Break ${cleanTitle} down into small, observable pieces you can name and test one by one.`,
      intermediateCore: `Understand how individual primitives compose—and which parameter choices change efficiency or accuracy most strongly.`,
      advancedCore: `Analyze edge-case interactions where two seemingly independent primitives conflict or amplify sensitivity.`,
    },
    {
      key: 'patterns-workflow',
      title: `Core Workflows & Patterns`,
      cluster: 'Applied Practice',
      layer: 1,
      difficulty: 'intermediate',
      summary: `Repeatable step-by-step patterns used by practitioners in ${cleanTitle}.`,
      keywords: ['pattern', 'steps', 'cycle', 'craft'],
      beginnerCore: `Follow a dependable 4-step checklist when starting any small ${cleanTitle} task so you never feel stuck on a blank page.`,
      intermediateCore: `Compare two common workflow patterns in ${cleanTitle} and learn how context determines which pattern fits better.`,
      advancedCore: `Adapt standard workflows under tight constraints (time, scale, ambiguity) without compromising core invariants.`,
    },
    {
      key: 'diagnostics-pitfalls',
      title: `Common Mistakes & Debugging`,
      cluster: 'Applied Practice',
      layer: 2,
      difficulty: 'intermediate',
      summary: `Spotting classic misconceptions early and isolating root causes systematically.`,
      keywords: ['debug', 'flaw', 'check', 'audit'],
      beginnerCore: `Most beginner setbacks in ${cleanTitle} come from skipping foundational checks or mixing up two look-alike concepts.`,
      intermediateCore: `Use structured hypothesis testing—change one variable, inspect expected vs. actual results, and isolate the fault.`,
      advancedCore: `Design proactive guardrails and sanity checks that catch silent misconfigurations before they compound.`,
    },
    {
      key: 'tradeoffs-evaluation',
      title: `Evaluation & Trade-Offs`,
      cluster: 'Mastery & Transfer',
      layer: 2,
      difficulty: 'intermediate',
      summary: `Measuring whether a ${cleanTitle} solution is actually working and what each choice costs.`,
      keywords: ['metric', 'cost', 'score', 'balance'],
      beginnerCore: `Learn how to tell a good result from a lucky guess using clear before-and-after benchmarks.`,
      intermediateCore: `Balance competing goals—speed vs. quality, simplicity vs. flexibility—with explicit evaluation criteria.`,
      advancedCore: `Quantify tail risks, diminishing returns, and long-term maintenance costs across competing designs.`,
    },
    {
      key: 'synthesis-project',
      title: `Real-World Synthesis`,
      cluster: 'Mastery & Transfer',
      layer: 3,
      difficulty: 'advanced',
      summary: `Combining multiple concepts from ${cleanTitle} into an end-to-end solution ${goalContext}.`,
      keywords: ['build', 'combine', 'system', 'transfer'],
      beginnerCore: `Connect your first concepts into one small, complete project you can test and explain clearly.`,
      intermediateCore: `Integrate workflow patterns, verification checks, and trade-off reasoning inside a realistic scenario.`,
      advancedCore: `Architect an extensible, resilient solution in ${cleanTitle} and justify every key design boundary clearly.`,
    },
  ];

  const nodes: KnowledgeNode[] = nodeTemplates.map((tpl) => {
    const nodeId = `${id}-${tpl.key}`;
    return {
      id: nodeId,
      title: tpl.title,
      cluster: tpl.cluster,
      layer: tpl.layer,
      summary: tpl.summary,
      difficulty: tpl.difficulty,
      relatedKeywords: tpl.keywords,
      subtopics: [
        {
          id: `${nodeId}-sub-1`,
          title: `Core Perspective: ${tpl.title}`,
          estimatedMinutes: 8,
          keyTakeaways: [
            `Understand ${tpl.title.toLowerCase()} in context (${goalContext}).`,
            `Connect ${tpl.title.toLowerCase()} cleanly to adjacent concepts in ${cleanTitle}.`,
          ],
          byLevel: {
            beginner: {
              summary: `Clear, intuitive entry into ${tpl.title}.`,
              coreIdea: tpl.beginnerCore,
              analogy: `Think of ${tpl.title} like learning a sport’s court lines and basic passes before running complex plays.`,
              visualMentalModel: `Goal -> [${tpl.title}] -> Observable Check -> Next Concept`,
              handsOnExample: `Write down one concrete example from ${cleanTitle} you want to accomplish and trace how ${tpl.title} shows up there.`,
              firstPrinciplesNote: `Mastery begins when you can explain the basic rule in plain language without buzzwords.`,
              pitfalls: [`Trying to skip directly to advanced jargon before grounding ${tpl.title} in one concrete example.`],
              checkQuestion: `In one sentence, what problem does ${tpl.title} solve in ${cleanTitle}?`,
            },
            intermediate: {
              summary: `Operational mechanics and decision criteria for ${tpl.title}.`,
              coreIdea: tpl.intermediateCore,
              analogy: `Like moving from following a recipe blindly to understanding how heat and timing alter texture.`,
              visualMentalModel: `Inputs + Constraints -> [${tpl.title} Trade-Off] -> Measurable Result`,
              handsOnExample: `Take a real scenario ${goalContext} and compare two alternative approaches to ${tpl.title}.`,
              firstPrinciplesNote: `Every practical rule works only within explicit assumptions—name the assumptions.`,
              pitfalls: [`Copying patterns from unrelated contexts without verifying constraints match.`],
              checkQuestion: `Which assumption would break your usual approach to ${tpl.title}?`,
            },
            advanced: {
              summary: `Edge cases, failure boundaries, and synthesis in ${tpl.title}.`,
              coreIdea: tpl.advancedCore,
              analogy: `Stress-testing a bridge under wind and resonance rather than just calm-day load.`,
              visualMentalModel: `Boundary Condition -> Stress Probe -> Invariant Preserved?`,
              handsOnExample: `Design a concise stress test or counter-example exposing where naive ${tpl.title} fails.`,
              firstPrinciplesNote: `Deep expertise reveals *where* tidy abstractions leak under scale or ambiguity.`,
              pitfalls: [`Over-optimizing secondary details while ignoring primary bottlenecks.`],
              checkQuestion: `What failure mode appears first when ${tpl.title} faces extreme conditions?`,
            },
          },
        },
      ],
    };
  });

  const edges: KnowledgeEdge[] = [
    {
      id: `e-${slug}-1`,
      from: `${id}-mental-model`,
      to: `${id}-building-blocks`,
      relation: 'requires',
      label: 'Mental model grounds key primitives',
    },
    {
      id: `e-${slug}-2`,
      from: `${id}-mental-model`,
      to: `${id}-patterns-workflow`,
      relation: 'enables',
      label: 'Shared terms unlock workflows',
    },
    {
      id: `e-${slug}-3`,
      from: `${id}-building-blocks`,
      to: `${id}-diagnostics-pitfalls`,
      relation: 'requires',
      label: 'Understanding mechanics isolates bugs',
    },
    {
      id: `e-${slug}-4`,
      from: `${id}-patterns-workflow`,
      to: `${id}-tradeoffs-evaluation`,
      relation: 'related',
      label: 'Workflows require evaluation criteria',
    },
    {
      id: `e-${slug}-5`,
      from: `${id}-diagnostics-pitfalls`,
      to: `${id}-synthesis-project`,
      relation: 'requires',
      label: 'Debugging readiness unlocks synthesis',
    },
    {
      id: `e-${slug}-6`,
      from: `${id}-tradeoffs-evaluation`,
      to: `${id}-synthesis-project`,
      relation: 'requires',
      label: 'Trade-off clarity shapes full builds',
    },
  ];

  // Extract a valid crossword word from the topic title if possible, blended with universal learning terms
  const topicWords = cleanTitle
    .split(/\s+/)
    .map(cleanKeywordWord)
    .filter((w) => w.length >= 4 && w.length <= 10);
  const customMainWord = topicWords[0] && topicWords[0] !== 'MODEL' ? topicWords[0] : 'SYSTEM';

  const practiceItems: PracticeItem[] = [
    {
      id: `${id}-mcq-1`,
      format: 'mcq',
      conceptId: `${id}-mental-model`,
      difficulty: 'beginner',
      isChallenge: false,
      prompt: `When starting a new topic like ${cleanTitle}, why does building a clear mental model before memorizing isolated facts matter most?`,
      options: [
        {
          id: 'a',
          label: 'It connects individual details to cause-and-effect so you can reconstruct answers and spot mistakes',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: 'It eliminates the need to practice or test your understanding afterward',
          distractorFeedback:
            'Mental models organize knowledge, while active testing still verifies you can apply ideas reliably.',
        },
        {
          id: 'c',
          label: 'It lets you skip foundational primitives completely',
          distractorFeedback:
            'Mental models link foundations together rather than bypassing them.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'Connected mental models turn isolated trivia into transferable problem-solving intuition.',
    },
    {
      id: `${id}-text-1`,
      format: 'text',
      conceptId: `${id}-diagnostics-pitfalls`,
      difficulty: 'intermediate',
      isChallenge: false,
      prompt: `Describe one common beginner trap you expect in ${cleanTitle}, and how you would test whether an answer or build is suffering from it.`,
      guidance:
        'Include an observable symptom, a check or experiment, and what outcome distinguishes root cause.',
      expectedKeyConcepts: ['check', 'test', 'symptom', 'assumption', 'compare', 'isolate'],
      sampleStrongAnswer: `A classic trap in ${cleanTitle} is jumping straight to surface steps without checking underlying assumptions. To test for it, isolate one variable at a time, compare expected behavior against a small baseline check, and verify the boundary conditions.`,
      explanation:
        'Systematic debugging separates guesswork from repeatable improvement.',
    },
    {
      id: `${id}-voice-1`,
      format: 'voice',
      conceptId: `${id}-tradeoffs-evaluation`,
      difficulty: 'intermediate',
      isChallenge: false,
      prompt: `Explain out loud (or edit your transcript) how you will evaluate whether your work in ${cleanTitle} actually achieves your goal (${goalContext}).`,
      guidance:
        'Name a concrete benchmark, quality trade-off, or success signal rather than "it feels right."',
      expectedKeyConcepts: ['goal', 'measure', 'metric', 'trade-off', 'benchmark', 'quality'],
      sampleStrongAnswer: `To verify progress in ${cleanTitle}, I will measure results against a clear baseline metric rather than intuition alone, checking both accuracy/quality and cost or effort trade-offs.`,
      explanation:
        'Clear evaluation criteria turn learning goals into concrete feedback loops.',
    },
    {
      id: `${id}-puzzle-seq`,
      format: 'puzzle',
      puzzleKind: 'sequence',
      conceptId: `${id}-patterns-workflow`,
      difficulty: 'beginner',
      isChallenge: false,
      title: `${cleanTitle} Mastery Loop`,
      prompt: 'Put the active learning & build cycle into its strongest order.',
      items: [
        { id: 's1', text: 'Frame the goal and map core mental-model primitives' },
        { id: 's2', text: 'Work through a concrete example at your calibrated level' },
        { id: 's3', text: 'Test recall across varied formats and inspect mistakes' },
        { id: 's4', text: 'Synthesize concepts into a real project and evaluate trade-offs' },
      ],
      correctOrder: ['s1', 's2', 's3', 's4'],
      explanation: 'Grounding mental models -> concrete mechanics -> multi-format testing -> synthesis builds lasting mastery.',
    },
    buildCrosswordPuzzle({
      id: `${id}-crossword`,
      conceptId: `${id}-building-blocks`,
      difficulty: 'intermediate',
      title: `${cleanTitle} Concept Crossword`,
      prompt: `Solve this intersecting vocabulary puzzle tailored to ${cleanTitle}.`,
      explanation: 'Strong mental models connect foundational terms across clues.',
      words: [
        {
          answer: customMainWord,
          clue: `Core focus word connected to your chosen topic (${cleanTitle})`,
          conceptId: `${id}-mental-model`,
          explanation: 'Anchors your central topic graph.',
        },
        {
          answer: 'MODEL',
          clue: 'Mental representation showing how concepts cause outcomes',
          conceptId: `${id}-mental-model`,
          explanation: 'Guides reasoning across unfamiliar problems.',
        },
        {
          answer: 'METRIC',
          clue: 'Measurable indicator used to evaluate progress or quality',
          conceptId: `${id}-tradeoffs-evaluation`,
          explanation: 'Keeps evaluation grounded in real evidence.',
        },
        {
          answer: 'DEBUG',
          clue: 'Systematic process of isolating why something behaved unexpectedly',
          conceptId: `${id}-diagnostics-pitfalls`,
          explanation: 'Turns errors into actionable diagnostic feedback.',
        },
        {
          answer: 'TRACE',
          clue: 'Follow inputs step by step through a workflow to verify assumptions',
          conceptId: `${id}-patterns-workflow`,
          explanation: 'Exposes hidden edge cases early.',
        },
      ],
    }),
    {
      id: `${id}-challenge-synthesis`,
      format: 'text',
      conceptId: `${id}-synthesis-project`,
      difficulty: 'advanced',
      isChallenge: true,
      prompt: `Optional Mastery Challenge: Design a mini capstone blueprint for ${cleanTitle} ${goalContext}, explaining one major trade-off and one failure guard.`,
      guidance:
        'Tie together primitives, workflow, evaluation metric, and a concrete edge-case safeguard.',
      expectedKeyConcepts: ['trade-off', 'metric', 'failure', 'guard', 'workflow', 'boundary'],
      sampleStrongAnswer: `My capstone combines core primitives into a clean staged workflow, tracks an explicit benchmark metric to verify quality against speed trade-offs, and adds boundary validation guards to catch invalid assumptions early.`,
      explanation:
        'True synthesis integrates design choices, metrics, and failure boundaries together.',
    },
  ];

  return {
    id,
    title: cleanTitle,
    subtitle: `Personalized knowledge graph synthesized ${goalContext}`,
    category: 'Custom Learning Path',
    estimatedHours: 4,
    isCustom: true,
    nodes,
    edges,
    practiceItems,
  };
}
