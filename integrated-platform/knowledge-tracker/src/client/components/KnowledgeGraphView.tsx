import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Compass,
  HelpCircle,
  Play,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  ConceptMasteryState,
  ConceptStatus,
  ProgressSnapshot,
  TopicGraph,
} from '../../shared/types';
import {
  computeTopicSummary,
  createInitialConceptMastery,
  MASTERY_TRANSPARENCY_SPEC,
} from '../../shared/engine/mastery';

interface KnowledgeGraphViewProps {
  topic: TopicGraph;
  masteryByConcept: Record<string, ConceptMasteryState>;
  snapshots: ProgressSnapshot[];
  activeConceptId: string;
  onOpenExplorer: (conceptId: string) => void;
  onOpenTesting: (conceptId: string) => void;
}

type StatusFilter = 'all' | ConceptStatus | 'ready_next';

const STATUS_LABEL: Record<ConceptStatus, string> = {
  mastered: 'Mastered',
  developing: 'Developing',
  exploring: 'Exploring',
  needs_practice: 'Needs Practice',
  unexplored: 'Unexplored',
};

const STATUS_COLOR: Record<ConceptStatus, string> = {
  mastered: '#0c7c5d',
  developing: '#2a5cc7',
  exploring: '#7a4fd1',
  needs_practice: '#b54708',
  unexplored: '#5b6375',
};

const STATUS_FILL: Record<ConceptStatus, string> = {
  mastered: '#e5f6f0',
  developing: '#e9f0ff',
  exploring: '#f1ebff',
  needs_practice: '#fff2e2',
  unexplored: '#ffffff',
};

export function KnowledgeGraphView({
  topic,
  masteryByConcept,
  snapshots,
  activeConceptId,
  onOpenExplorer,
  onOpenTesting,
}: KnowledgeGraphViewProps) {
  const [selectedId, setSelectedId] = useState<string>(
    activeConceptId || topic.nodes[0]?.id || '',
  );
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [zoom, setZoom] = useState<number>(1);
  const [showFormula, setShowFormula] = useState<boolean>(true);

  const summary = useMemo(
    () => computeTopicSummary(topic, masteryByConcept),
    [topic, masteryByConcept],
  );

  // Compute deterministic layered DAG coordinates
  const layout = useMemo(() => {
    const layers = new Map<number, typeof topic.nodes>();
    for (const node of topic.nodes) {
      const arr = layers.get(node.layer) ?? [];
      arr.push(node);
      layers.set(node.layer, arr);
    }

    const sortedLayerKeys = Array.from(layers.keys()).sort((a, b) => a - b);
    const maxPerLayer = Math.max(
      1,
      ...sortedLayerKeys.map((k) => layers.get(k)?.length ?? 1),
    );
    const nodeW = 210;
    const nodeH = 88;
    const colGap = 48;
    const rowGap = 64;
    const padX = 32;
    const padY = 28;
    const canvasWidth = Math.max(760, maxPerLayer * (nodeW + colGap) + padX * 2);
    const canvasHeight = Math.max(420, sortedLayerKeys.length * (nodeH + rowGap) + padY * 2);

    const positions = new Map<string, { x: number; y: number; cx: number; cy: number }>();

    sortedLayerKeys.forEach((layerKey, layerIdx) => {
      const rowNodes = layers.get(layerKey) ?? [];
      const rowWidth = rowNodes.length * nodeW + Math.max(0, rowNodes.length - 1) * colGap;
      const startX = (canvasWidth - rowWidth) / 2;
      const y = padY + layerIdx * (nodeH + rowGap);
      rowNodes.forEach((n, idx) => {
        const x = startX + idx * (nodeW + colGap);
        positions.set(n.id, {
          x,
          y,
          cx: x + nodeW / 2,
          cy: y + nodeH / 2,
        });
      });
    });

    return { positions, nodeW, nodeH, canvasWidth, canvasHeight };
  }, [topic]);

  const selectedNode =
    topic.nodes.find((n) => n.id === selectedId) ?? topic.nodes[0];
  const selectedMastery =
    (selectedNode && masteryByConcept[selectedNode.id]) ||
    createInitialConceptMastery(selectedNode?.id ?? '');

  const visibleNodeIds = useMemo(() => {
    return new Set(
      topic.nodes
        .filter((node) => {
          const m = masteryByConcept[node.id] ?? createInitialConceptMastery(node.id);
          if (filter === 'all') return true;
          if (filter === 'ready_next') return summary.readyNextConceptIds.includes(node.id);
          return m.status === filter;
        })
        .map((n) => n.id),
    );
  }, [topic.nodes, masteryByConcept, filter, summary.readyNextConceptIds]);

  const incomingEdges = topic.edges.filter((e) => e.to === selectedNode?.id);
  const outgoingEdges = topic.edges.filter((e) => e.from === selectedNode?.id);

  // Timeline SVG geometry
  const timelineWidth = 540;
  const timelineHeight = 140;
  const timelinePoints = useMemo(() => {
    const pts = snapshots.length > 0 ? snapshots : [];
    if (pts.length === 0) return { line: '', area: '', items: [] as Array<{ x: number; y: number; snap: ProgressSnapshot }> };
    const pad = 20;
    const usableW = timelineWidth - pad * 2;
    const usableH = timelineHeight - pad * 2;
    const mapped = pts.map((snap, idx) => {
      const x = pts.length === 1 ? pad + usableW / 2 : pad + (idx / (pts.length - 1)) * usableW;
      const y = pad + usableH - (snap.overallMastery / 100) * usableH;
      return { x, y, snap };
    });
    const line = mapped.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
    const area =
      mapped.length > 1
        ? `${line} L ${mapped[mapped.length - 1].x.toFixed(1)} ${timelineHeight - pad} L ${mapped[0].x.toFixed(1)} ${timelineHeight - pad} Z`
        : '';
    return { line, area, items: mapped };
  }, [snapshots]);

  return (
    <section aria-labelledby="progress-graph-heading">
      {/* Top Progress Overview Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 12,
          marginBottom: 16,
        }}
      >
        <div className="card">
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            ESTIMATED TOPIC MASTERY
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--brand-primary)', marginTop: 4 }}>
            ~{summary.overallMastery}%{' '}
            <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--ink-muted)' }}>
              (±{summary.overallUncertainty}%)
            </span>
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            Evidence-weighted estimate, not certainty
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            CONCEPTS MASTERED
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--mastered)', marginTop: 4 }}>
            {summary.masteredCount} / {topic.nodes.length}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            Requires ≥80% &amp; ≥2 testing formats
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            NEEDS PRACTICE
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--needs-practice)', marginTop: 4 }}>
            {summary.needsPracticeCount}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            Prioritized in your Testing queue
          </div>
        </div>

        <div className="card">
          <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
            READY TO EXPLORE NEXT
          </div>
          <div style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--developing)', marginTop: 4 }}>
            {summary.readyNextConceptIds.length}
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
            Prerequisites satisfied
          </div>
        </div>
      </div>

      <div className="graph-layout">
        {/* Interactive Knowledge Graph */}
        <div className="card">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 }}>
            <div>
              <h2 id="progress-graph-heading" style={{ margin: 0, fontSize: '1.2rem', fontFamily: 'var(--font-display)' }}>
                Interactive Knowledge Graph
              </h2>
              <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
                Arrows show prerequisite &amp; conceptual links. Tab or click any concept to inspect mastery and jump right in.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out graph"
              >
                <ZoomOut size={15} />
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoom(1)}
                aria-label="Reset zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in graph"
              >
                <ZoomIn size={15} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }} role="group" aria-label="Filter concepts by status">
            {(
              [
                ['all', 'All Concepts'],
                ['mastered', 'Mastered'],
                ['needs_practice', 'Needs Practice'],
                ['developing', 'Developing'],
                ['ready_next', 'Ready Next'],
                ['unexplored', 'Unexplored'],
              ] as Array<[StatusFilter, string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`btn btn-sm btn-pill ${filter === val ? 'btn-primary' : ''}`}
                onClick={() => setFilter(val)}
                aria-pressed={filter === val}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="graph-stage">
            <svg
              width={layout.canvasWidth * zoom}
              height={layout.canvasHeight * zoom}
              viewBox={`0 0 ${layout.canvasWidth} ${layout.canvasHeight}`}
              role="img"
              aria-label={`${topic.title} Knowledge Graph showing ${topic.nodes.length} concepts and ${topic.edges.length} relationships`}
            >
              <defs>
                <marker
                  id="arrow-requires"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#434a5e" />
                </marker>
                <marker
                  id="arrow-highlight"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#3640d6" />
                </marker>
              </defs>

              {/* Edges */}
              {topic.edges.map((edge) => {
                const fromPos = layout.positions.get(edge.from);
                const toPos = layout.positions.get(edge.to);
                if (!fromPos || !toPos) return null;
                const highlighted =
                  edge.from === selectedNode?.id || edge.to === selectedNode?.id;
                const dimmed =
                  !visibleNodeIds.has(edge.from) && !visibleNodeIds.has(edge.to);

                const x1 = fromPos.cx;
                const y1 = fromPos.y + layout.nodeH;
                const x2 = toPos.cx;
                const y2 = toPos.y;
                const midY = (y1 + y2) / 2;

                return (
                  <g key={edge.id} opacity={dimmed ? 0.2 : highlighted ? 1 : 0.65}>
                    <path
                      d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                      fill="none"
                      stroke={highlighted ? '#3640d6' : '#7a8299'}
                      strokeWidth={highlighted ? 2.6 : 1.7}
                      strokeDasharray={edge.relation === 'contrasts_with' ? '5 4' : undefined}
                      markerEnd={highlighted ? 'url(#arrow-highlight)' : 'url(#arrow-requires)'}
                    />
                  </g>
                );
              })}

              {/* Nodes */}
              {topic.nodes.map((node) => {
                const pos = layout.positions.get(node.id);
                if (!pos) return null;
                const m = masteryByConcept[node.id] ?? createInitialConceptMastery(node.id);
                const isSelected = node.id === selectedNode?.id;
                const isVisible = visibleNodeIds.has(node.id);
                const accent = STATUS_COLOR[m.status];
                const fill = STATUS_FILL[m.status];

                return (
                  <g
                    key={node.id}
                    className="graph-node-btn"
                    role="button"
                    tabIndex={0}
                    opacity={isVisible ? 1 : 0.28}
                    aria-label={`${node.title}. Status: ${STATUS_LABEL[m.status]}. Estimated mastery ${m.masteryEstimate} percent plus or minus ${m.uncertaintyMargin} percent (${m.confidenceTier} evidence).`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedId(node.id);
                      }
                    }}
                  >
                    <rect
                      x={pos.x}
                      y={pos.y}
                      width={layout.nodeW}
                      height={layout.nodeH}
                      rx={12}
                      fill={fill}
                      stroke={isSelected ? '#3640d6' : accent}
                      strokeWidth={isSelected ? 3.2 : 1.8}
                    />
                    <text
                      x={pos.x + 12}
                      y={pos.y + 22}
                      fontSize="11"
                      fontWeight="700"
                      fill={accent}
                    >
                      {STATUS_LABEL[m.status].toUpperCase()} · ~{m.masteryEstimate}% ±{m.uncertaintyMargin}%
                    </text>
                    <text
                      x={pos.x + 12}
                      y={pos.y + 44}
                      fontSize="13.5"
                      fontWeight="700"
                      fill="#171b26"
                    >
                      {node.title.length > 26 ? `${node.title.slice(0, 25)}…` : node.title}
                    </text>
                    <text
                      x={pos.x + 12}
                      y={pos.y + 62}
                      fontSize="11.5"
                      fill="#5c647a"
                    >
                      {node.cluster} · {m.confidenceTier} evidence
                    </text>
                    {/* Mastery Progress Bar */}
                    <rect
                      x={pos.x + 12}
                      y={pos.y + 72}
                      width={layout.nodeW - 24}
                      height={6}
                      rx={3}
                      fill="#dcd6c8"
                    />
                    <rect
                      x={pos.x + 12}
                      y={pos.y + 72}
                      width={Math.max(4, ((layout.nodeW - 24) * m.masteryEstimate) / 100)}
                      height={6}
                      rx={3}
                      fill={accent}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right Column: Selected Concept Inspector & Knowledge Over Time */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {selectedNode && (
            <div className="card" aria-live="polite">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span className={`status-chip status-${selectedMastery.status}`}>
                  {STATUS_LABEL[selectedMastery.status]}
                </span>
                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--ink-muted)' }}>
                  Confidence: {selectedMastery.confidenceTier.toUpperCase()}
                </span>
              </div>

              <h3 style={{ margin: '10px 0 6px', fontSize: '1.18rem', fontFamily: 'var(--font-display)' }}>
                {selectedNode.title}
              </h3>
              <p style={{ margin: '0 0 12px', fontSize: '0.92rem', color: 'var(--ink-secondary)' }}>
                {selectedNode.summary}
              </p>

              <div className="card-muted" style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', fontWeight: 700 }}>
                  <span>Estimated Mastery</span>
                  <span>
                    ~{selectedMastery.masteryEstimate}% (±{selectedMastery.uncertaintyMargin}%)
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 6 }}>
                  Explorer coverage: {Math.round(selectedMastery.explorerCoverage * 100)}% · Testing checks:{' '}
                  {selectedMastery.practiceAttemptsCount} · Formats:{' '}
                  {selectedMastery.formatsPracticed.length > 0
                    ? selectedMastery.formatsPracticed.join(', ')
                    : 'none yet'}
                </div>
                {selectedMastery.needsPracticeReason && (
                  <div className="banner banner-warning" style={{ marginTop: 10, marginBottom: 0 }}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <span style={{ fontSize: '0.84rem' }}>{selectedMastery.needsPracticeReason}</span>
                  </div>
                )}
              </div>

              {(incomingEdges.length > 0 || outgoingEdges.length > 0) && (
                <div style={{ fontSize: '0.84rem', marginBottom: 14 }}>
                  {incomingEdges.length > 0 && (
                    <div style={{ marginBottom: 6 }}>
                      <strong>Builds from:</strong>{' '}
                      {incomingEdges.map((e) => {
                        const n = topic.nodes.find((node) => node.id === e.from);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            className="btn btn-sm btn-pill"
                            style={{ marginRight: 6, marginTop: 4 }}
                            onClick={() => setSelectedId(e.from)}
                          >
                            {n?.title ?? e.from}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {outgoingEdges.length > 0 && (
                    <div>
                      <strong>Connects to:</strong>{' '}
                      {outgoingEdges.map((e) => {
                        const n = topic.nodes.find((node) => node.id === e.to);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            className="btn btn-sm btn-pill"
                            style={{ marginRight: 6, marginTop: 4 }}
                            onClick={() => setSelectedId(e.to)}
                          >
                            {n?.title ?? e.to}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onOpenExplorer(selectedNode.id)}
                >
                  <BookOpen size={16} aria-hidden="true" />
                  <span>Open in Explorer</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => onOpenTesting(selectedNode.id)}
                >
                  <Play size={16} aria-hidden="true" />
                  <span>Practice Concept</span>
                </button>
              </div>
            </div>
          )}

          {/* Knowledge Development Over Time */}
          <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <Compass size={18} color="var(--brand-primary)" aria-hidden="true" />
              <h3 style={{ margin: 0, fontSize: '1.04rem' }}>Knowledge Development Over Time</h3>
            </div>
            {snapshots.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Complete an Explorer subtopic or Testing check to chart your learning trajectory.
              </p>
            ) : (
              <>
                <svg
                  viewBox={`0 0 ${timelineWidth} ${timelineHeight}`}
                  style={{ width: '100%', height: 'auto', display: 'block', background: 'var(--bg-subtle)', borderRadius: 10 }}
                  role="img"
                  aria-label="Chart of overall estimated mastery over recent learning milestones"
                >
                  <line x1="20" y1="20" x2="20" y2="120" stroke="#b9b19e" strokeWidth="1" />
                  <line x1="20" y1="120" x2="520" y2="120" stroke="#b9b19e" strokeWidth="1" />
                  <text x="26" y="28" fontSize="10" fill="#5c647a">100%</text>
                  <text x="26" y="116" fontSize="10" fill="#5c647a">0%</text>
                  {timelinePoints.area && (
                    <path d={timelinePoints.area} fill="rgba(54, 64, 214, 0.14)" />
                  )}
                  {timelinePoints.line && (
                    <path
                      d={timelinePoints.line}
                      fill="none"
                      stroke="#3640d6"
                      strokeWidth="2.8"
                    />
                  )}
                  {timelinePoints.items.map((pt, idx) => (
                    <circle
                      key={pt.snap.id + idx}
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="#ffffff"
                      stroke="#3640d6"
                      strokeWidth="2.4"
                    >
                      <title>{`${pt.snap.eventLabel}: ~${pt.snap.overallMastery}% (±${pt.snap.overallUncertainty}%)`}</title>
                    </circle>
                  ))}
                </svg>
                <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                  {snapshots.slice(-4).reverse().map((s) => (
                    <li key={s.id}>
                      <strong>~{s.overallMastery}% (±{s.overallUncertainty}%)</strong> — {s.eventLabel}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mastery Calculation Transparency Card */}
      <div className="card" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HelpCircle size={18} color="var(--brand-primary)" aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
              How Progress, Mastery &amp; Uncertainty Are Calculated
            </h3>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowFormula((s) => !s)}
            aria-expanded={showFormula}
          >
            {showFormula ? 'Hide Details' : 'Show Formula'}
          </button>
        </div>

        {showFormula && (
          <div style={{ marginTop: 10 }}>
            <p style={{ margin: '0 0 8px', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              {MASTERY_TRANSPARENCY_SPEC.summary}
            </p>
            <ul style={{ margin: 0, paddingLeft: 20, fontSize: '0.88rem', color: 'var(--ink-secondary)', display: 'grid', gap: 5 }}>
              {MASTERY_TRANSPARENCY_SPEC.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
            <div style={{ marginTop: 10, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.83rem', fontWeight: 700, color: 'var(--mastered)' }}>
              <Award size={15} aria-hidden="true" />
              <span>Formula weights: {MASTERY_TRANSPARENCY_SPEC.explorerWeightPercent}% Explorer + {MASTERY_TRANSPARENCY_SPEC.practiceWeightPercent}% Multi-Format Practice</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
