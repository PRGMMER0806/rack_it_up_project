import { useMemo, useState } from 'react';
import { GitBranch } from 'lucide-react';
import type {
  ConceptMasteryState,
  DailyQuest,
  LearnerProfile,
  LearnerTopicState,
  TopicGraph,
} from '../../shared/types';
import { createInitialConceptMastery } from '../../shared/engine/mastery';
import { navigateConcept } from '../lib/api';

interface ExplorerModeProps {
  topic: TopicGraph;
  topicState: LearnerTopicState;
  masteryByConcept: Record<string, ConceptMasteryState>;
  voiceReadoutEnabled: boolean;
  voiceRate: number;
  onTopicStateUpdated: (next: LearnerTopicState) => void;
  onMasteryUpdated: (
    conceptId: string,
    mastery: ConceptMasteryState,
    learner: LearnerProfile,
    quests: DailyQuest[],
  ) => void;
  onJumpToTesting: (conceptId: string) => void;
}

const NODE_WIDTH = 232;
const NODE_HEIGHT = 96;
const COLUMN_STEP = 304;
const ROW_STEP = 132;

function wrapConceptTitle(title: string, maxCharacters = 25): string[] {
  const words = title.trim().split(/\s+/).flatMap((word) => {
    if (word.length <= maxCharacters) return [word];
    return word.match(new RegExp(`.{1,${maxCharacters}}`, 'g')) ?? [word];
  });
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    if (line && `${line} ${word}`.length > maxCharacters) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length <= 2 ? lines : [lines[0], `${lines.slice(1).join(' ').slice(0, maxCharacters - 1)}…`];
}

export function ExplorerMode({ topic, topicState, masteryByConcept, onTopicStateUpdated }: ExplorerModeProps) {
  const [error, setError] = useState<string | null>(null);
  const activeNode =
    topic.nodes.find((node) => node.id === topicState.activeConceptId) ?? topic.nodes[0];

  const { orderedNodes, positions, width, height } = useMemo(() => {
    const ordered = [...topic.nodes].sort(
      (a, b) => a.layer - b.layer || topic.nodes.indexOf(a) - topic.nodes.indexOf(b),
    );
    const layers = [...new Set(ordered.map((node) => node.layer))];
    const maxRows = Math.max(1, ...layers.map((layer) => ordered.filter((node) => node.layer === layer).length));
    const svgHeight = Math.max(430, maxRows * ROW_STEP + 64);
    const coords = new Map<string, { x: number; y: number }>();

    layers.forEach((layer, column) => {
      const nodes = ordered.filter((node) => node.layer === layer);
      const stackHeight = nodes.length * ROW_STEP;
      const top = (svgHeight - stackHeight) / 2 + (ROW_STEP - NODE_HEIGHT) / 2;
      nodes.forEach((node, row) => {
        coords.set(node.id, { x: 42 + column * COLUMN_STEP, y: top + row * ROW_STEP });
      });
    });

    return {
      orderedNodes: ordered,
      positions: coords,
      width: Math.max(760, layers.length * COLUMN_STEP + 35),
      height: svgHeight,
    };
  }, [topic.nodes]);

  async function selectConcept(conceptId: string) {
    setError(null);
    try {
      const bookmark = topicState.conceptBookmarks[conceptId];
      const result = await navigateConcept(topic.id, {
        conceptId,
        subtopicId: bookmark?.subtopicId,
      });
      onTopicStateUpdated(result.topicState);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open this concept.');
    }
  }

  if (!activeNode || topic.nodes.length === 0) {
    return <div className="card"><p>No concepts found in this topic yet.</p></div>;
  }

  return (
    <section className="explorer-overview" aria-labelledby="explorer-heading">
      {error && <div className="banner banner-error" role="alert">{error}</div>}

      <header className="explorer-overview-header">
        <div>
          <p className="eyebrow">SUBJECT KNOWLEDGE GRAPH</p>
          <h2 id="explorer-heading">{topic.title}: directed concept graph</h2>
          <p>Every concept in this subject is shown as a node. Follow the arrows to see how concepts connect.</p>
        </div>
        <div className="explorer-counts" aria-label={`${topic.nodes.length} concepts and ${topic.edges.length} relationships`}>
          <span><strong>{topic.nodes.length}</strong> concepts</span>
          <span><strong>{topic.edges.length}</strong> connections</span>
        </div>
      </header>

      <article className="card explorer-map-card" aria-label="Directed concept graph">
        <div className="explorer-card-heading">
          <div className="explorer-heading-icon"><GitBranch size={18} aria-hidden="true" /></div>
          <div>
            <h3>Concepts and directed relationships</h3>
            <p>Arrows point from each concept toward the concept it relates to. Select a node to open it.</p>
          </div>
        </div>

        <div className="explorer-graph-scroll" role="region" aria-label="Scrollable concept graph" tabIndex={0}>
          <svg
            className="explorer-graph-svg"
            viewBox={`0 0 ${width} ${height}`}
            width={width}
            height={height}
            role="group"
            aria-labelledby="explorer-graph-title explorer-graph-description"
          >
            <title id="explorer-graph-title">{topic.title} concept relationships</title>
            <desc id="explorer-graph-description">
              Directed concept graph for {topic.title} with all {topic.nodes.length} concepts and {topic.edges.length} labeled connections. Tab through nodes to open individual concepts.
            </desc>
            <defs>
              <marker id="explorer-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" className="explorer-edge-arrow" />
              </marker>
            </defs>

            {topic.edges.map((edge) => {
              const from = positions.get(edge.from);
              const to = positions.get(edge.to);
              if (!from || !to) return null;
              const startX = from.x + NODE_WIDTH;
              const startY = from.y + NODE_HEIGHT / 2;
              const endX = to.x;
              const endY = to.y + NODE_HEIGHT / 2;
              const controlX = (startX + endX) / 2;
              const labelX = (startX + endX) / 2;
              const labelY = (startY + endY) / 2 - 8;
              const contrast = edge.relation === 'contrasts_with';
              const relationLabel = contrast
                ? 'contrast'
                : edge.relation === 'requires'
                  ? 'requires'
                  : edge.relation === 'enables'
                    ? 'enables'
                    : 'related';
              return (
                <g key={edge.id} className={contrast ? 'explorer-edge explorer-edge--contrast' : 'explorer-edge'}>
                  <title>{edge.label || relationLabel}</title>
                  <path
                    d={`M ${startX} ${startY} C ${controlX} ${startY}, ${controlX} ${endY}, ${endX - 8} ${endY}`}
                    markerEnd="url(#explorer-arrow)"
                  />
                  <text x={labelX} y={labelY} textAnchor="middle">{relationLabel}</text>
                </g>
              );
            })}

            {orderedNodes.map((node) => {
              const point = positions.get(node.id);
              if (!point) return null;
              const mastery = masteryByConcept[node.id] ?? createInitialConceptMastery(node.id);
              const selected = activeNode.id === node.id;
              const titleLines = wrapConceptTitle(node.title);
              return (
                <g
                  key={node.id}
                  className={`explorer-graph-node${selected ? ' is-active' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${node.title}, ${mastery.status.replace('_', ' ')}, step ${node.layer + 1}`}
                  aria-pressed={selected}
                  onClick={() => void selectConcept(node.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      void selectConcept(node.id);
                    }
                  }}
                >
                  <rect x={point.x} y={point.y} width={NODE_WIDTH} height={NODE_HEIGHT} rx="14" />
                  <text x={point.x + 14} y={point.y + (titleLines.length > 1 ? 28 : 37)} className="explorer-node-title">
                    {titleLines.map((line, index) => (
                      <tspan key={`${node.id}-title-${index}`} x={point.x + 14} dy={index === 0 ? 0 : 17}>{line}</tspan>
                    ))}
                  </text>
                  <text x={point.x + 14} y={point.y + 79} className="explorer-node-meta">
                    {mastery.status.replace('_', ' ')} · {mastery.masteryEstimate}% mastery
                  </text>
                  {selected && <circle cx={point.x + NODE_WIDTH - 15} cy={point.y + 15} r="5" className="explorer-node-dot" />}
                </g>
              );
            })}
          </svg>
        </div>

        <div className="explorer-legend" aria-label="Graph relationship legend">
          <span><i className="explorer-legend-line" /> Directed concept link</span>
          <span><i className="explorer-legend-line explorer-legend-line--contrast" /> Directed contrast link</span>
          <span><i className="explorer-legend-dot" /> Current concept</span>
        </div>
      </article>
    </section>
  );
}
