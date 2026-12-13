import type { TopicGraph } from '../types';
import { machineLearningTopic } from './topics/machine-learning';
import { typescriptAsyncTopic } from './topics/typescript-async';
import { systemDesignTopic } from './topics/system-design';
import { personalFinanceTopic } from './topics/personal-finance';
import { synthesizeCustomTopicGraph } from './custom-synthesizer';

export const CURATED_TOPICS: TopicGraph[] = [
  machineLearningTopic,
  typescriptAsyncTopic,
  systemDesignTopic,
  personalFinanceTopic,
];

const CURATED_BY_ID = new Map<string, TopicGraph>(
  CURATED_TOPICS.map((topic) => [topic.id, topic]),
);

const TOPIC_ALIASES: Array<{ keywords: string[]; topicId: string }> = [
  {
    keywords: [
      'machine learning',
      'ml',
      'ai',
      'neural',
      'deep learning',
      'gradient descent',
      'transformer',
      'data science',
    ],
    topicId: 'machine-learning-foundations',
  },
  {
    keywords: [
      'typescript',
      'ts',
      'async',
      'javascript',
      'promise',
      'event loop',
      'concurrency',
      'node',
    ],
    topicId: 'typescript-async-systems',
  },
  {
    keywords: [
      'system design',
      'distributed',
      'architecture',
      'scalability',
      'cloudflare',
      'caching',
      'sharding',
      'backend',
    ],
    topicId: 'distributed-system-design',
  },
  {
    keywords: [
      'finance',
      'investing',
      'money',
      'budget',
      'index fund',
      'compound',
      'retirement',
      'wealth',
    ],
    topicId: 'personal-finance-investing',
  },
];

export function getCuratedTopicById(topicId: string): TopicGraph | null {
  return CURATED_BY_ID.get(topicId) ?? null;
}

export function resolveTopicFromQuery(
  query: string,
  goalWhy?: string | null,
): { topic: TopicGraph; matchedCurated: boolean } {
  const normalized = query.trim().toLowerCase();

  // Direct ID or exact title match
  for (const topic of CURATED_TOPICS) {
    if (topic.id === normalized || topic.title.toLowerCase() === normalized) {
      return { topic, matchedCurated: true };
    }
  }

  // Keyword match against curated catalog
  let bestMatch: { topicId: string; score: number } | null = null;
  for (const entry of TOPIC_ALIASES) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normalized.includes(kw)) {
        score += kw.length;
      }
    }
    if (score > 0 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = { topicId: entry.topicId, score };
    }
  }

  if (bestMatch) {
    const matched = CURATED_BY_ID.get(bestMatch.topicId);
    if (matched) {
      return { topic: matched, matchedCurated: true };
    }
  }

  // Dynamic custom Knowledge Graph synthesis for any arbitrary topic
  return {
    topic: synthesizeCustomTopicGraph(query, goalWhy),
    matchedCurated: false,
  };
}
