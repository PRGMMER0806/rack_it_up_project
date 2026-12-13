# ADR-006: Accessible Semantic SVG + DOM Knowledge Graph Renderer

- **Status:** Accepted
- **Date:** `2026-12-12`

## Context

The Knowledge Graph must show relationships (`requires`, `related`), mastery status, confidence uncertainty, and let users navigate directly into concepts—while meeting strict accessibility, keyboard navigation, responsive mobile layout, and high-contrast requirements.

## Decision

Build a custom **layered DAG layout + interactive SVG/DOM hybrid graph** rather than an opaque `<canvas>` or WebGL force-simulation library:
- Nodes are positioned deterministically by prerequisite depth (topological layer) and concept cluster so layouts remain predictable and readable without jitter.
- Every graph node is a focusable interactive element (`tabIndex`, `aria-label` announcing concept title, mastery estimate, confidence level, and prerequisite status, `Enter`/`Space` activation, and keyboard zoom/pan/filter controls).
- Dual visual encoding uses color + stroke style + status badge icon + mastery progress ring so state is readable without relying solely on color.
- Paired with a synchronized collapsible Concept List / Path outline for narrow screens and screen-reader traversal.

## Alternatives Considered

1. **D3 Force-Directed Canvas / Three.js WebGL Graph**
   - *Rejected:* Canvas/WebGL graphs break native keyboard tab order, screen readers, and text sharpness unless wrapped in complex shadow DOM accessibility mirrors.
2. **Heavy Graph Diagramming SDK**
   - *Rejected:* Adds bundle weight and styling lock-in while still needing custom mastery uncertainty rings and place-saving integration.

## Consequences

- **Positive:** Crisp vector rendering at any DPI, zero bundle bloat, native keyboard focus and ARIA semantics, and deterministic layout stability across visits.
- **Negative / Trade-offs:** Very large graphs (50+ nodes) would eventually benefit from cluster collapse or virtualization; current topic graphs (8–10 core concepts + subtopics) fit comfortably with zoom/pan.
