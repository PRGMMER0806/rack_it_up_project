import type { TopicGraph } from '../../types';
import { buildCrosswordPuzzle } from '../crossword-builder';

export const systemDesignTopic: TopicGraph = {
  id: 'distributed-system-design',
  title: 'Distributed System Design',
  subtitle: 'Latency budgets, caching, partitioning, consistency trade-offs, and resilient edge architectures',
  category: 'Architecture & Cloud',
  estimatedHours: 6,
  nodes: [
    {
      id: 'sd-latency-throughput',
      title: 'Latency, Throughput & Tail Latency',
      cluster: 'Foundations & Traffic',
      layer: 0,
      summary: 'Why p99 matters more than averages and how queuing creates exponential slowdowns.',
      difficulty: 'beginner',
      relatedKeywords: ['latency', 'throughput', 'p99', 'tail', 'queue', 'bottleneck'],
      subtopics: [
        {
          id: 'sd-percentiles-queues',
          title: 'Percentiles, Bottlenecks & Little’s Law',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Latency is duration of one request; throughput is requests handled per second.',
            'Average latency hides slow p95/p99 tail experiences that fan-out calls amplify.',
          ],
          byLevel: {
            beginner: {
              summary: 'Why a highway slows to a crawl once traffic crosses 85% capacity.',
              coreIdea:
                'When requests arrive faster than servers finish them, waiting lines build rapidly. Measuring only average wait hides the 1-in-100 customer stuck waiting 10x longer (p99).',
              analogy:
                'Checkout speed when 9 customers take 10 seconds and 1 takes 5 minutes—the average looks okay, yet the queue backs out the door.',
              visualMentalModel: 'Fan-out to 10 services -> Probability at least 1 hits slow p99 ≈ 9.6%!',
              handsOnExample:
                'Track p50, p95, and p99 API response times rather than only mean duration.',
              firstPrinciplesNote:
                'Little’s Law: L = λ × W (in-flight items equal arrival rate times wait duration).',
              pitfalls: ['Planning capacity for average traffic rather than peak bursts and tail queuing.'],
              checkQuestion: 'Why does calling 15 microservices sequentially amplify p99 latency?',
            },
            intermediate: {
              summary: 'Amplified tail latency, connection pooling, and load shedding.',
              coreIdea:
                'In parallel fan-out architectures, total response time equals the *slowest* dependency. Bounded timeouts, hedged requests, and early load shedding protect tail latency.',
              analogy:
                'A group dinner bill waits on the slowest kitchen order unless you set clear prep cutoffs.',
              visualMentalModel: 'Wait = max(T1, T2, ..., Tk)  ->  Cap with timeout + fallback.',
              handsOnExample:
                'Return cached partial results instead of timing out the whole page when a secondary recommendation widget stalls.',
              firstPrinciplesNote:
                'P(all k fast at 99%) = 0.99^k drops rapidly as fan-out k grows.',
              pitfalls: ['Retrying slow dependencies aggressively without timeouts, multiplying load during degradation.'],
              checkQuestion: 'What happens if every client retries immediately when a database hits 95% utilization?',
            },
            advanced: {
              summary: 'Coordinated omission, queuing theory (M/M/1), and adaptive concurrency.',
              coreIdea:
                'Load generators that wait before sending the next request hide queuing under coordinated omission. Adaptive concurrency limits (AIMD / Little’s Law estimators) keep in-flight queue depth near optimal throughput.',
              analogy:
                'Metered freeway on-ramps keep highway speed high instead of letting everyone gridlock inside the tunnel.',
              visualMentalModel: 'Utilization ρ -> Wait scales ~ 1 / (1 - ρ) near saturation.',
              handsOnExample:
                'Benchmark under open-loop arrival rates to expose real tail latency cliffs.',
              firstPrinciplesNote:
                'Queue wait explodes nonlinearly as utilization approaches 1.0.',
              pitfalls: ['Using static timeouts longer than user patience, filling thread/worker queues with doomed requests.'],
              checkQuestion: 'Why do open-loop load tests uncover bugs missed by closed-loop tests?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-caching',
      title: 'Caching Strategies & Invalidation',
      cluster: 'Foundations & Traffic',
      layer: 1,
      summary: 'Edge KV caching, cache-aside patterns, TTL jitter, and preventing stampedes.',
      difficulty: 'beginner',
      relatedKeywords: ['cache', 'kv', 'ttl', 'invalidation', 'stampede', 'cdn', 'stale'],
      subtopics: [
        {
          id: 'sd-cache-patterns',
          title: 'Cache-Aside, Write-Through & Stampede Protection',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Cache-aside checks cache first, populates on miss from DB, and sets a bounded TTL.',
            'Jittered TTLs and request coalescing prevent thousands of misses slamming the origin simultaneously.',
          ],
          byLevel: {
            beginner: {
              summary: 'Keeping popular answers on your desk instead of walking to the archive every time.',
              coreIdea:
                'Reading from Cloudflare KV or edge cache takes single-digit milliseconds instead of querying a distant database repeatedly.',
              analogy:
                'Writing frequently asked Wi-Fi passwords on a sticky note instead of flipping through the manual each guest arrival.',
              visualMentalModel: 'Check Cache -> Hit (fast return) | Miss -> Read DB -> Store with TTL.',
              handsOnExample:
                'Cache read-heavy topic graph JSON in Cloudflare KV with a 1-hour TTL.',
              firstPrinciplesNote:
                'Caching trades bounded staleness for orders-of-magnitude latency and read-load reduction.',
              pitfalls: ['Caching personalized user secrets under shared global cache keys!'],
              checkQuestion: 'Why must cache keys include tenant or user identifiers for private data?',
            },
            intermediate: {
              summary: 'Stale-while-revalidate, cache invalidation, and thundering herds.',
              coreIdea:
                'When a hot key expires at the exact same instant, hundreds of requests miss together (cache stampede). Add TTL jitter, stale-while-revalidate, or single-flight coalescing.',
              analogy:
                'Sending one runner to fetch updated scores while everyone else reads the last chalkboard for 5 extra seconds.',
              visualMentalModel: 'Expired Hot Key -> 1 Background Revalidation (`waitUntil`) + Fast Stale Serve.',
              handsOnExample:
                'Set `Cache-Control: public, max-age=60, stale-while-revalidate=300` on public curriculum endpoints.',
              firstPrinciplesNote:
                'Negative caching also shields databases from repeated queries for nonexistent IDs.',
              pitfalls: ['Deleting caches on write without handling out-of-order concurrent reads repopulating stale rows.'],
              checkQuestion: 'How does `stale-while-revalidate` smooth out cache expiration spikes?',
            },
            advanced: {
              summary: 'Edge KV eventual consistency vs. coherent invalidation.',
              coreIdea:
                'Globally distributed KV stores prioritize read availability and edge proximity, propagating writes eventually (~seconds). Never store authoritative atomic counters or strict read-your-own-writes state in KV.',
              analogy:
                'Noticeboards across global offices update within a minute—great for handbooks, bad for live seat reservations.',
              visualMentalModel: 'KV = Eventually Consistent Read Cache | D1 / Durable Objects = Authoritative State.',
              handsOnExample:
                'Keep learner mastery writes in D1 while caching static/synthesized topic definitions in KV.',
              firstPrinciplesNote:
                'CAP trade-offs dictate matching storage consistency guarantees to mutation invariants.',
              pitfalls: ['Using eventually consistent KV as an atomic distributed lock or balance ledger.'],
              checkQuestion: 'Why shouldn’t Cloudflare KV store authoritative transactional state?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-load-balancing',
      title: 'Load Balancing & Anycast Edge Routing',
      cluster: 'Foundations & Traffic',
      layer: 1,
      summary: 'Distributing traffic across healthy nodes via health checks, consistent hashing, and edge POPs.',
      difficulty: 'intermediate',
      relatedKeywords: ['load balancer', 'health check', 'anycast', 'consistent hashing', 'edge'],
      subtopics: [
        {
          id: 'sd-routing-health',
          title: 'Health Checks, Sticky Sessions & Anycast',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Edge Anycast routes users automatically to the nearest healthy Cloudflare POP.',
            'Stateless Workers scale horizontally without fragile sticky session affinity.',
          ],
          byLevel: {
            beginner: {
              summary: 'Directing incoming learners to the nearest open lane automatically.',
              coreIdea:
                'A load balancer spreads traffic across multiple servers and stops sending requests to any instance failing health checks.',
              analogy: 'A grocery store greeter opening new lanes and guiding shoppers to the shortest moving line.',
              visualMentalModel: 'Users -> Nearest Edge POP -> Stateless Worker Isolate -> Storage.',
              handsOnExample:
                'Expose a lightweight `/api/health` endpoint checking worker readiness and D1 connectivity.',
              firstPrinciplesNote:
                'Stateless compute decouples request routing from per-machine session memory.',
              pitfalls: ['Storing user login state only in server RAM, breaking requests that land on another node.'],
              checkQuestion: 'Why do stateless APIs work best behind edge load balancers?',
            },
            intermediate: {
              summary: 'Consistent hashing and graceful draining.',
              coreIdea:
                'Consistent hashing maps keys onto a ring so adding or removing a cache shard remaps only ~1/N of keys rather than invalidating everything.',
              analogy:
                'Reassigning only a few shelves when adding a new bookcase instead of re-sorting the entire library.',
              visualMentalModel: 'Hash Ring (0..2^32) -> Minimal key movement on node scaling.',
              handsOnExample:
                'Use virtual nodes (vnodes) so small clusters distribute hot keys evenly around the ring.',
              firstPrinciplesNote:
                'Bounded-load consistent hashing avoids hot-spot pileups.',
              pitfalls: ['Health checks that test only "process alive" while downstream DB is unreachable—or deep checks that cascade failures.'],
              checkQuestion: 'What happens to cache hit rates under `hash(key) % N` when `N` changes from 4 to 5?',
            },
            advanced: {
              summary: 'Slow-start warmup, power-of-two choices, and edge locality.',
              coreIdea:
                'Power-of-two-random-choices picks two backends and routes to the less loaded one, eliminating herd behavior with O(1) coordination.',
              analogy: 'Glancing at just two checkout lines and picking the shorter one gives nearly optimal balance.',
              visualMentalModel: 'Sample 2 nodes -> Pick lower active queue -> O(log log N) max load.',
              handsOnExample:
                'Combine Anycast routing for stateless compute with single-writer location awareness for SQLite/D1.',
              firstPrinciplesNote:
                'Computing near the user wins most when round-trips stay local rather than crossing oceans to a distant primary DB.',
              pitfalls: ['Running 10 sequential DB round-trips from a far edge node to one central region database.'],
              checkQuestion: 'Why does moving compute to the edge still suffer if every page load runs 8 sequential trips to a single-region DB?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-sharding',
      title: 'Partitioning & Database Sharding',
      cluster: 'Data & Consistency',
      layer: 2,
      summary: 'Splitting large datasets across partitions without creating hot-spots or painful cross-shard joins.',
      difficulty: 'intermediate',
      relatedKeywords: ['sharding', 'partition', 'shard key', 'hotspot', 'd1', 'tenant'],
      subtopics: [
        {
          id: 'sd-partition-keys',
          title: 'Choosing Shard Keys & Avoiding Hot Partitions',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Good partition keys isolate common queries to a single shard (e.g., `learner_id` or `tenant_id`).',
            'Monotonic timestamps as primary shard keys create severe write hot-spots on the newest shard.',
          ],
          byLevel: {
            beginner: {
              summary: 'Splitting a giant filing room into labeled cabinets so searches stay fast.',
              coreIdea:
                'Once one database holds too much traffic, partitioning splits rows across independent cabinets—such as grouping each learner’s data together.',
              analogy: 'Sorting encyclopedias A–F, G–M, N–Z across three shelves so three librarians can work simultaneously.',
              visualMentalModel: 'Shard by learner_id -> One learner’s queries hit 1 fast DB.',
              handsOnExample:
                'Keep per-learner concept mastery and attempts scoped by `learner_id` so multi-tenant sharding is effortless later.',
              firstPrinciplesNote:
                'Locality along the dominant access path keeps cross-partition coordination near zero.',
              pitfalls: ['Sharding too early before proper indexes and caching are tried on a single database!'],
              checkQuestion: 'Why should you add indexes and read caching before sharding a database?',
            },
            intermediate: {
              summary: 'Hash vs. range partitioning and scatter-gather cost.',
              coreIdea:
                'Range partitioning supports fast ordered scans (`WHERE date BETWEEN ...`) but risks hot writes; hash partitioning spreads writes evenly across nodes.',
              analogy: 'Filing invoices by date puts all today’s clerks in one aisle; hashing by invoice ID spreads clerks evenly.',
              visualMentalModel: 'Range = Good Scans, Hot Tail | Hash = Balanced Writes, Scatter-Gather for global scans.',
              handsOnExample:
                'Give each tenant or classroom workspace its own D1 database when scaling horizontally on Cloudflare.',
              firstPrinciplesNote:
                'Cross-shard joins turn fast local index seeks into network scatter-gather operations.',
              pitfalls: ['Choosing low-cardinality shard keys like `country` where one country holds 80% of users.'],
              checkQuestion: 'What problem occurs when sharding by `created_at` date for a write-heavy log?',
            },
            advanced: {
              summary: 'Database-per-tenant vs. logical sharding and rebalancing.',
              coreIdea:
                'With lightweight SQLite databases like Cloudflare D1 or Durable Object SQLite, per-tenant isolation gives natural sharding, simple backups, and clean GDPR deletion.',
              analogy: 'Giving every resident their own safe-deposit box instead of partitions inside one giant vault.',
              visualMentalModel: 'Global Routing Table -> Tenant D1 / DO SQLite -> Zero noisy-neighbor contention.',
              handsOnExample:
                'Maintain a small directory DB mapping `workspaceId -> shardBinding` when outgrowing one D1 instance.',
              firstPrinciplesNote:
                'Unit-of-isolation sharding minimizes distributed transaction surface area.',
              pitfalls: ['Designing global leaderboard joins across 10,000 tenant shards synchronously.'],
              checkQuestion: 'How does per-tenant SQLite isolation simplify privacy deletion requests?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-replication-consistency',
      title: 'Replication & Consistency Models',
      cluster: 'Data & Consistency',
      layer: 2,
      summary: 'Read replicas, replication lag, and picking strong vs. eventual consistency per feature.',
      difficulty: 'intermediate',
      relatedKeywords: ['replication', 'replica', 'consistency', 'eventual', 'read-your-writes', 'cap'],
      subtopics: [
        {
          id: 'sd-consistency-spectrum',
          title: 'Strong, Read-Your-Writes & Eventual Consistency',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Strong consistency simplifies correctness at the cost of primary coordination latency.',
            'Read-your-own-writes ensures a user immediately sees changes they just submitted.',
          ],
          byLevel: {
            beginner: {
              summary: 'Making sure edits you just saved don’t vanish when you hit refresh.',
              coreIdea:
                'If writes go to a primary database and reads hit a copy (replica) a second behind, refreshing right after saving can show old data unless handled carefully.',
              analogy: 'Editing a shared document and briefly seeing an un-synced mirror copy.',
              visualMentalModel: 'Write -> Primary -> (Lag Δt) -> Read Replica',
              handsOnExample:
                'Return the updated `ConceptMasteryState` directly in the POST response so the UI never waits on a stale read.',
              firstPrinciplesNote:
                'Consistency defines which state guarantees concurrent readers observe after writes.',
              pitfalls: ['Assuming all distributed databases behave like single-machine transactions.'],
              checkQuestion: 'Why does returning updated state from POST mutations improve perceived consistency?',
            },
            intermediate: {
              summary: 'Synchronous vs. asynchronous replication and quorum reads.',
              coreIdea:
                'Synchronous replication waits for followers to confirm durability (higher latency, zero data loss), while async replication stays fast but risks losing recent un-replicated commits on primary failure.',
              analogy: 'Waiting for two notaries to sign before handing over keys vs. mailing copies afterward.',
              visualMentalModel: 'W + R > N quorum guarantees overlap between latest write set and read set.',
              handsOnExample:
                'Use D1 session/bookmark reads for read-your-writes when read replication is enabled.',
              firstPrinciplesNote:
                'PACELC notes that even without partitions, systems trade latency against consistency.',
              pitfalls: ['Reading financial balances or auth permissions from lagged async replicas.'],
              checkQuestion: 'In quorum systems (`W + R > N`), why must read and write sets overlap?',
            },
            advanced: {
              summary: 'Linearizability vs. causal consistency and CRDTs.',
              coreIdea:
                'Linearizability gives a global real-time ordering across operations, whereas causal consistency orders causally linked events while permitting concurrent unrelated divergence.',
              analogy: 'Reply messages always appear after the question they answer, even if two separate threads reorder.',
              visualMentalModel: 'Linearizable (single global order) > Sequential > Causal > Eventual.',
              handsOnExample:
                'Model offline-capable note sync with Lamport/vector clocks or LWW-element-set CRDTs.',
              firstPrinciplesNote:
                'Stronger consistency strictly constrains availability/latency under network delays.',
              pitfalls: ['Using wall-clock `Date.now()` across distributed nodes as an authoritative tie-breaker under clock skew.'],
              checkQuestion: 'Why are physical wall-clock timestamps unsafe for ordering concurrent distributed writes?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-consensus-clocks',
      title: 'Consensus, Leases & Distributed Time',
      cluster: 'Data & Consistency',
      layer: 3,
      summary: 'Why distributed clocks drift and how Raft/Paxos leaders coordinate single sources of truth.',
      difficulty: 'advanced',
      relatedKeywords: ['consensus', 'raft', 'leader', 'split-brain', 'lease', 'clock'],
      subtopics: [
        {
          id: 'sd-leaders-quorums',
          title: 'Leader Election, Split-Brain & Fencing Tokens',
          estimatedMinutes: 10,
          keyTakeaways: [
            'Consensus protocols (Raft) use majority quorums and monotonically increasing term numbers to prevent split-brain.',
            'Storage servers must validate fencing tokens because GC pauses can freeze lock holders.',
          ],
          byLevel: {
            beginner: {
              summary: 'How server clusters agree on one leader when cables glitch.',
              coreIdea:
                'If two halves of a cluster lose touch, voting rules requiring a majority (>50%) ensure at most ONE side can act as leader—never two conflicting leaders at once.',
              analogy: 'Requiring 3 out of 5 board members to pass a rule makes it impossible for two separate groups to pass opposite rules simultaneously.',
              visualMentalModel: '5 Nodes -> Need >= 3 Votes -> At most ONE majority exists.',
              handsOnExample:
                'Prefer odd cluster sizes (3 or 5) over even sizes (2 or 4) for quorum tolerance.',
              firstPrinciplesNote:
                'Any two majority subsets of a set of size N intersect in at least one member.',
              pitfalls: ['Running a 2-node cluster hoping for high availability—neither side has a majority if the link breaks!'],
              checkQuestion: 'Why does a 2-node cluster fail to tolerate a network partition safely?',
            },
            intermediate: {
              summary: 'Leases, lock expiration hazards, and fencing tokens.',
              coreIdea:
                'Suppose Node A holds a 10s lease, pauses for 12s (GC/CPU stall), and resumes writing after Node B acquired the lease. Storage validates monotonic fencing tokens to reject stale Node A writes.',
              analogy: 'A hotel keycard invalidating old room keys the instant the next guest checks in.',
              visualMentalModel: 'Lock Service issues token #34 -> Storage rejects token #33.',
              handsOnExample:
                'Include optimistic version checks (`WHERE version = ?`) on critical DB updates.',
              firstPrinciplesNote:
                'Timeouts alone cannot safely serialize asynchronous distributed processes without monotonic epochs.',
              pitfalls: ['Assuming checking `isLockValid()` before an I/O call guarantees the lock stays valid when the write lands.'],
              checkQuestion: 'How do fencing tokens stop an expired lock holder from corrupting storage?',
            },
            advanced: {
              summary: 'Raft terms, log matching, and single-threaded Durable Objects.',
              coreIdea:
                'Cloudflare Durable Objects sidestep manual Raft plumbing for application developers by guaranteeing single-instance serialized execution per object ID globally.',
              analogy: 'Having one dedicated coordinator room for each active session instead of synchronizing five rooms manually.',
              visualMentalModel: 'ObjectId -> Globally Unique Single-Threaded Actor + Transactional Storage.',
              handsOnExample:
                'Use a Durable Object when a feature needs real-time multiplayer state or strict single-writer serialization.',
              firstPrinciplesNote:
                'Actor-level single-writer isolation turns distributed race conditions into local sequential code.',
              pitfalls: ['Routing ALL global users through a single Durable Object, creating a global throughput bottleneck.'],
              checkQuestion: 'When should you shard across many Durable Objects rather than using one global singleton?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-queues-idempotency',
      title: 'Async Queues, Cron Jobs & Idempotency',
      cluster: 'Reliability at Scale',
      layer: 2,
      summary: 'Decoupling slow background work and surviving duplicate at-least-once deliveries safely.',
      difficulty: 'intermediate',
      relatedKeywords: ['queue', 'cron', 'idempotency', 'retry', 'dlq', 'at-least-once'],
      subtopics: [
        {
          id: 'sd-at-least-once',
          title: 'Background Tasks, Retries & Idempotency Keys',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Queues and Cron triggers decouple slow work from user-facing HTTP latency.',
            'At-least-once delivery means handlers can run twice for the same message—make writes idempotent!',
          ],
          byLevel: {
            beginner: {
              summary: 'Keeping users waiting zero extra seconds while cleanup runs in the background.',
              coreIdea:
                'Fast replies return right away while scheduled jobs (like spaced-repetition decay recalculations) run quietly in the background.',
              analogy: 'Dropping off dry cleaning with a ticket rather than standing beside the machine.',
              visualMentalModel: 'HTTP Request -> Fast Response  |  Cron/Queue -> Background Maintenance',
              handsOnExample:
                'Use Cloudflare Cron Triggers (`0 */6 * * *`) to refresh spaced-repetition decay scores periodically.',
              firstPrinciplesNote:
                'Asynchronous decoupling isolates interactive latency from batch processing duration.',
              pitfalls: ['Running slow batch loops over thousands of users inside a synchronous page-load handler.'],
              checkQuestion: 'Why move spaced-repetition decay calculations to a Cron trigger instead of blocking page load?',
            },
            intermediate: {
              summary: 'Idempotency keys and dead-letter queues (DLQ).',
              coreIdea:
                'Because network acks can fail *after* processing succeeds, queues guarantee at-least-once delivery. Storing an `idempotency_key` with a unique constraint ensures retries never double-credit XP or double-charge.',
              analogy: 'Checking an invoice number before paying so mailing a duplicate bill doesn’t pay twice.',
              visualMentalModel: 'INSERT OR IGNORE / unique key check -> Safe exactly-once effect.',
              handsOnExample:
                'Make `practice_attempts` and Cron decay jobs idempotent across retries using time-window guards.',
              firstPrinciplesNote:
                'Idempotency (`f(f(x)) = f(x)`) turns unreliable at-least-once transport into safe effectively-once state transitions.',
              pitfalls: ['Retrying poisonous malformed messages endlessly without a Dead-Letter Queue cutoff.'],
              checkQuestion: 'Why is "exactly-once processing" achieved via idempotent consumers rather than magic networks?',
            },
            advanced: {
              summary: 'Outbox pattern, backpressure, and Workers Cron vs. Queues.',
              coreIdea:
                'Use Cloudflare Cron Triggers for periodic maintenance on all tiers, and Cloudflare Queues (paid tier) with Dead-Letter Queues + `ctx.waitUntil` when buffering spiky high-volume async jobs.',
              analogy: 'A scheduled night sweep handles routine maintenance; an inbox tray absorbs sudden daytime rush.',
              visualMentalModel: 'D1 Commit + Outbox/Queue -> Consumer (Idempotent) -> DLQ on max retries.',
              handsOnExample:
                'Separate fast user submission writes in D1 from heavy optional AI batch summaries via background tasks.',
              firstPrinciplesNote:
                'Transactional outbox prevents dual-write inconsistency between DB state and queued events.',
              pitfalls: ['Publishing a queue event BEFORE committing the DB row, causing consumers to read missing records.'],
              checkQuestion: 'What race condition happens if you enqueue a job before committing its database transaction?',
            },
          },
        },
      ],
    },
    {
      id: 'sd-observability-resilience',
      title: 'Observability & Circuit Breakers',
      cluster: 'Reliability at Scale',
      layer: 3,
      summary: 'Structured logs, correlation IDs, circuit breakers, and graceful fallback degradation.',
      difficulty: 'advanced',
      relatedKeywords: ['observability', 'logs', 'metrics', 'tracing', 'circuit breaker', 'fallback'],
      subtopics: [
        {
          id: 'sd-graceful-degradation',
          title: 'Structured Telemetry & Circuit Breakers',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Logs record discrete events, metrics aggregate trends, and traces connect steps across boundaries.',
            'Circuit breakers trip open when an external provider fails repeatedly, failing fast to healthy fallbacks.',
          ],
          byLevel: {
            beginner: {
              summary: 'Knowing why something slowed down and switching smoothly to backup mode.',
              coreIdea:
                'When an external AI API goes down or slows down, a circuit breaker stops waiting 30 seconds on every click and immediately switches to the built-in tutor engine.',
              analogy: 'A home circuit breaker tripping to protect wiring—plus a backup battery keeping lights on.',
              visualMentalModel: 'Closed (normal) -> Open (fast fallback) -> Half-Open (probe recovery).',
              handsOnExample:
                'Show a clear non-blocking status badge when switching between live AI and built-in fallback.',
              firstPrinciplesNote:
                'Fail-fast boundaries prevent downstream outages from exhausting upstream capacity.',
              pitfalls: ['Logging sensitive user data, secrets, or tokens inside error messages.'],
              checkQuestion: 'What happens in the Half-Open state of a circuit breaker?',
            },
            intermediate: {
              summary: 'Three pillars of observability + privacy-safe correlation IDs.',
              coreIdea:
                'Attach a random request ID header across Worker handlers so errors trace cleanly without logging PII or secrets.',
              analogy: 'Tracking luggage by barcode number rather than printing the traveler’s home address on every tag.',
              visualMentalModel: 'RequestId -> [Worker Log] -> [D1 Timing] -> [AI Fallback Metric]',
              handsOnExample:
                'Emit structured JSON log lines with `route`, `durationMs`, `status`, and `engineMode`.',
              firstPrinciplesNote:
                'High-cardinality tags belong in traces/structured logs; bounded-cardinality dimensions belong in metrics.',
              pitfalls: ['Creating metric labels per user ID, exploding time-series cardinality.'],
              checkQuestion: 'Why shouldn’t high-cardinality UUIDs be used as metric labels?',
            },
            advanced: {
              summary: 'Error budgets, SLOs, and dependency isolation.',
              coreIdea:
                'Define measurable user-facing SLOs (e.g., 99.5% of practice evaluations complete under 400ms) and isolate non-essential third-party APIs behind strict timeouts and budgets.',
              analogy: 'Separating airplane avionics from cabin entertainment so movie buffering never touches flight control.',
              visualMentalModel: 'Core Learning Loop (D1 + Deterministic) isolated from Optional External LLM.',
              handsOnExample:
                'Verify via tests that external provider timeouts never break core onboarding or quiz grading.',
              firstPrinciplesNote:
                'Reliability of a serial chain is bounded by its weakest mandatory dependency—make optional dependencies non-mandatory.',
              pitfalls: ['Treating 100% uptime as a realistic goal instead of budgeting graceful degradation.'],
              checkQuestion: 'How does making an external AI provider optional increase overall system availability?',
            },
          },
        },
      ],
    },
  ],
  edges: [
    { id: 'e-sd-1', from: 'sd-latency-throughput', to: 'sd-caching', relation: 'enables', label: 'Caching cuts tail latency' },
    { id: 'e-sd-2', from: 'sd-latency-throughput', to: 'sd-load-balancing', relation: 'requires', label: 'Routing keeps queue depths low' },
    { id: 'e-sd-3', from: 'sd-caching', to: 'sd-replication-consistency', relation: 'related', label: 'Caches trade staleness for speed' },
    { id: 'e-sd-4', from: 'sd-load-balancing', to: 'sd-sharding', relation: 'enables', label: 'Routing directs keys to shards' },
    { id: 'e-sd-5', from: 'sd-sharding', to: 'sd-replication-consistency', relation: 'requires', label: 'Shards rely on replicas for durability' },
    { id: 'e-sd-6', from: 'sd-replication-consistency', to: 'sd-consensus-clocks', relation: 'requires', label: 'Strong consistency relies on consensus' },
    { id: 'e-sd-7', from: 'sd-latency-throughput', to: 'sd-queues-idempotency', relation: 'enables', label: 'Async queues absorb traffic bursts' },
    { id: 'e-sd-8', from: 'sd-queues-idempotency', to: 'sd-observability-resilience', relation: 'related', label: 'Retries and breakers protect reliability' },
  ],
  practiceItems: [
    {
      id: 'sd-q-kv-vs-d1',
      format: 'mcq',
      conceptId: 'sd-caching',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'In a Cloudflare architecture, why should authoritative learner mastery updates go to D1 rather than Cloudflare KV alone?',
      options: [
        {
          id: 'a',
          label: 'KV is eventually consistent and lacks relational transactions, whereas D1 gives relational SQL durability',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: 'KV cannot store JSON strings',
          distractorFeedback: 'KV stores JSON strings easily—the key difference is eventual consistency vs. relational SQL consistency.',
        },
        {
          id: 'c',
          label: 'D1 runs inside the user’s browser while KV runs on servers',
          distractorFeedback: 'Both D1 and KV are Cloudflare edge/cloud storage services; D1 provides SQLite transactions.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'Cloudflare KV excels at read-heavy edge caching with eventual consistency, while D1 handles structured relational queries and writes cleanly.',
    },
    {
      id: 'sd-q-sharding',
      format: 'mcq',
      conceptId: 'sd-sharding',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Why does using a monotonically increasing `timestamp` as your database shard key hurt write throughput?',
      options: [
        {
          id: 'a',
          label: 'All new writes cluster onto the single newest time-range shard, creating a hot spot',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: 'Timestamps cannot be indexed in SQLite or Postgres',
          distractorFeedback: 'Timestamps index great locally; the problem is routing ALL current writes to one shard!',
        },
        {
          id: 'c',
          label: 'Hash functions refuse numeric timestamp inputs',
          distractorFeedback: 'Range-partitioned timestamps concentrate writes; hashing would spread them.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'Range sharding by "today" funnels 100% of current traffic onto one node while older shards sit mostly idle.',
    },
    {
      id: 'sd-text-idempotency',
      format: 'text',
      conceptId: 'sd-queues-idempotency',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Explain why message queues typically provide "at-least-once" delivery and how idempotency keys prevent duplicate side effects.',
      guidance:
        'Mention acknowledgment failure after processing and storing/checking a unique request or attempt key.',
      expectedKeyConcepts: ['at-least-once', 'retry', 'duplicate', 'idempotency', 'unique', 'ack'],
      sampleStrongAnswer:
        'If a consumer processes a job and crashes before acknowledging it, the queue retries delivery, causing at-least-once execution. Checking or inserting a unique idempotency key in the database ensures a retried message recognizes the work was already recorded and avoids applying side effects twice.',
      explanation:
        'Idempotent consumers turn unreliable retry semantics into safe state updates.',
    },
    {
      id: 'sd-voice-tail-latency',
      format: 'voice',
      conceptId: 'sd-latency-throughput',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Explain in your own voice why an API with a fast 40ms average latency might still feel sluggish to many users.',
      guidance:
        'Describe tail percentiles (p95/p99) and how fan-out across multiple calls multiplies the chance of hitting a slow response.',
      expectedKeyConcepts: ['average', 'p99', 'tail', 'slow', 'fan-out', 'percentile'],
      sampleStrongAnswer:
        'Averages hide extreme outliers. If 1% of requests take 2 seconds, the average looks fine at 40ms, yet p99 is terrible. Worse, if a single screen calls 10 backend endpoints, the chance of at least one slow p99 hit jumps near 10%.',
      explanation:
        'Tail percentiles reveal real user pain that averages conceal.',
    },
    {
      id: 'sd-puzzle-seq-breaker',
      format: 'puzzle',
      puzzleKind: 'sequence',
      conceptId: 'sd-observability-resilience',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Circuit Breaker State Lifecycle',
      prompt: 'Arrange the progression of a circuit breaker handling an external API outage and recovery.',
      items: [
        { id: 'c1', text: 'Closed: Requests pass normally to external AI API while tracking error rate' },
        { id: 'c2', text: 'Open: Failure threshold trips; traffic fails fast directly to deterministic fallback' },
        { id: 'c3', text: 'Half-Open: Cooldown ends; allow limited probe requests to test recovery' },
        { id: 'c4', text: 'Restored Closed: Probes succeed cleanly; resume full traffic to primary API' },
      ],
      correctOrder: ['c1', 'c2', 'c3', 'c4'],
      explanation:
        'Circuit breakers avoid hammering struggling services while automatically probing recovery.',
    },
    {
      id: 'sd-puzzle-match-cf',
      format: 'puzzle',
      puzzleKind: 'match',
      conceptId: 'sd-caching',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Match the Cloudflare Primitive to Its Role',
      prompt: 'Pair each system responsibility with its best-fit Cloudflare service.',
      pairs: [
        { id: 'cf1', left: 'Workers Static Assets', right: 'Serves compiled React SPA alongside edge API' },
        { id: 'cf2', left: 'Cloudflare D1', right: 'Stores relational mastery, profiles, and practice attempts' },
        { id: 'cf3', left: 'Cloudflare KV', right: 'Caches fast read-heavy synthesized topic definitions' },
        { id: 'cf4', left: 'Cron Triggers', right: 'Runs scheduled spaced-repetition decay recalculations' },
      ],
      explanation:
        'Matching durability, consistency, and latency traits to each Cloudflare primitive yields clean architecture.',
    },
    buildCrosswordPuzzle({
      id: 'sd-crossword-core',
      conceptId: 'sd-replication-consistency',
      difficulty: 'intermediate',
      title: 'Distributed Systems Crossword',
      prompt: 'Connect key reliability, caching, and consistency vocabulary.',
      explanation: 'Clear vocabulary helps reason precisely about distributed trade-offs.',
      words: [
        {
          answer: 'QUORUM',
          clue: 'Majority subset of nodes required to agree safely',
          conceptId: 'sd-consensus-clocks',
          explanation: 'Ensures overlapping read/write sets so split-brain cannot form.',
        },
        {
          answer: 'SHARD',
          clue: 'Horizontal partition holding a slice of dataset rows',
          conceptId: 'sd-sharding',
          explanation: 'Scales writes and storage across independent database instances.',
        },
        {
          answer: 'LATENCY',
          clue: 'Time taken for a single request from start to completion',
          conceptId: 'sd-latency-throughput',
          explanation: 'Tracked via p50, p95, and p99 percentiles.',
        },
        {
          answer: 'JITTER',
          clue: 'Controlled randomness added to retries or cache TTLs',
          conceptId: 'sd-caching',
          explanation: 'Prevents synchronized thundering-herd spikes.',
        },
        {
          answer: 'RAFT',
          clue: 'Understandable leader-based consensus algorithm',
          conceptId: 'sd-consensus-clocks',
          explanation: 'Uses election terms and majority logs to replicate state reliably.',
        },
        {
          answer: 'CACHE',
          clue: 'Fast memory/edge layer storing copies of frequent reads',
          conceptId: 'sd-caching',
          explanation: 'Cuts origin read pressure and response latency.',
        },
      ],
    }),
    {
      id: 'sd-challenge-fencing',
      format: 'text',
      conceptId: 'sd-consensus-clocks',
      difficulty: 'advanced',
      isChallenge: true,
      prompt:
        'Optional Mastery Challenge: Walk through how a long garbage-collection pause can break naive distributed locks, and how fencing tokens solve it.',
      guidance:
        'Explain pause -> lease expiry -> second worker acquires lock -> stale write arrives -> storage checks monotonic token.',
      expectedKeyConcepts: ['pause', 'expire', 'lease', 'token', 'monotonic', 'storage', 'stale'],
      sampleStrongAnswer:
        'Worker 1 acquires a lease, pauses past the lease timeout during GC/network stall, and Worker 2 acquires the next lease. When Worker 1 wakes up believing it still holds the lock, it sends a stale write. Adding a monotonically increasing fencing token on every lock grant lets the storage layer reject writes carrying an older token.',
      explanation:
        'Correctness requires the storage target itself—not just the lock client—to enforce monotonic epochs.',
    },
  ],
};
