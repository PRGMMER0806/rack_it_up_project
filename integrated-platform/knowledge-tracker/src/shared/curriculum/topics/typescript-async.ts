import type { TopicGraph } from '../../types';
import { buildCrosswordPuzzle } from '../crossword-builder';

export const typescriptAsyncTopic: TopicGraph = {
  id: 'typescript-async-systems',
  title: 'TypeScript & Async Systems',
  subtitle: 'Modeling safe states at compile time and orchestrating resilient concurrency at runtime',
  category: 'Software Engineering',
  estimatedHours: 5,
  nodes: [
    {
      id: 'ts-narrowing',
      title: 'Type Narrowing & Exhaustiveness',
      cluster: 'Type Safety',
      layer: 0,
      summary: 'Refining union types via runtime checks and catching unhandled branches at compile time.',
      difficulty: 'beginner',
      relatedKeywords: ['narrowing', 'typeof', 'unknown', 'never', 'type guard', 'strict'],
      subtopics: [
        {
          id: 'ts-narrowing-guards',
          title: 'Control-Flow Narrowing & Type Guards',
          estimatedMinutes: 8,
          keyTakeaways: [
            'TypeScript narrows `unknown` or union types whenever runtime checks prove what shape remains.',
            'Prefer `unknown` over `any` at API boundaries so consumers must validate before use.',
          ],
          byLevel: {
            beginner: {
              summary: 'Teaching TypeScript to follow your `if` checks automatically.',
              coreIdea:
                'When a variable could be a string OR a number (`string | number`), checking `typeof x === "string"` proves inside that `if` block that string methods are completely safe.',
              analogy:
                'Sorting mail into "package" vs "letter" bins before opening so you don’t try to fold a cardboard box.',
              visualMentalModel: 'string | number  --(if typeof === "string")-->  string',
              handsOnExample:
                'Write `function formatId(id: string | number)` and narrow with `typeof id === "number"`.',
              firstPrinciplesNote:
                'Control-flow analysis tracks type predicates along every reachable branch.',
              pitfalls: ['Using `any` instead of `unknown`, disabling type checks everywhere downstream.'],
              checkQuestion: 'Why is `unknown` safer than `any` for JSON.parse results?',
            },
            intermediate: {
              summary: 'User-defined type predicates and `asserts` functions.',
              coreIdea:
                'Custom guards (`val is User`) and assertion helpers encapsulate runtime validation so boundary parsing produces statically guaranteed domain objects.',
              analogy:
                'A bouncer checking ID at the door so everyone inside the room already has verified clearance.',
              visualMentalModel: 'input: unknown -> isLearner(input) -> LearnerProfile',
              handsOnExample:
                'Implement `function isApiError(x: unknown): x is { message: string }` checking `typeof x === "object" && x !== null`.',
              firstPrinciplesNote:
                'Type predicates bridge runtime structural checks with compile-time flow graphs.',
              pitfalls: ['Writing a dishonest `x is T` predicate that returns true without checking required fields.'],
              checkQuestion: 'What risk comes with a poorly written custom type predicate?',
            },
            advanced: {
              summary: 'Exhaustive `never` checks and unsoundness edges.',
              coreIdea:
                'Assigning the fallthrough branch to `never` guarantees compile-time failures whenever a union grows. Watch array indexing (`noUncheckedIndexedAccess`) and covariant mutable arrays.',
              analogy:
                'A compiler tripwire that rings the instant someone adds a 4th enum case without updating every switch.',
              visualMentalModel: 'default: { const _exhaustive: never = state; return _exhaustive; }',
              handsOnExample:
                'Enable `noUncheckedIndexedAccess` to treat `arr[0]` honestly as `T | undefined`.',
              firstPrinciplesNote:
                'Bottom type `never` is uninhabited, turning missing case branches into type errors.',
              pitfalls: ['Forgetting that `Object.keys(obj)` returns `string[]`, not `(keyof T)[]`, due to structural subtyping.'],
              checkQuestion: 'Why does `Object.keys` intentionally return `string[]` in TypeScript?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-generics',
      title: 'Generics & Type Constraints',
      cluster: 'Type Safety',
      layer: 1,
      summary: 'Writing reusable data pipelines that preserve exact caller types without casting.',
      difficulty: 'intermediate',
      relatedKeywords: ['generic', 'extends', 'keyof', 'infer', 'constraint'],
      subtopics: [
        {
          id: 'ts-generic-constraints',
          title: 'Parametric Reuse with `extends` & `keyof`',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Generics capture relationships between inputs and outputs (`<T>(x: T) => T`).',
            '`extends` constrains what shapes a generic accepts while keeping concrete subtype precision.',
          ],
          byLevel: {
            beginner: {
              summary: 'Placeholders for types that preserve what you put in.',
              coreIdea:
                'Think of `<T>` as a fill-in-the-blank box: pass a `User`, get a `User` back; pass a `Lesson`, get a `Lesson` back—without rewriting the helper twice.',
              analogy:
                'A shipping container labeled "Whatever is inside stays that exact item on arrival."',
              visualMentalModel: 'identity<T>(value: T): T  ==>  identity("hi") infers "hi"',
              handsOnExample:
                'Type `function firstOrNull<T>(items: T[]): T | null`.',
              firstPrinciplesNote:
                'Parametric polymorphism preserves type identity across operations.',
              pitfalls: ['Adding unnecessary `<T>` parameters that appear only once and could just be `unknown`.'],
              checkQuestion: 'When is a generic type parameter `<T>` actually pointless?',
            },
            intermediate: {
              summary: 'Keyed property lookup with `<T, K extends keyof T>`.',
              coreIdea:
                'Combining `extends` and `keyof` lets `pick(obj, keys)` verify property names at compile time and return exact indexed property types `T[K]`.',
              analogy:
                'Only allowing drawer labels that actually exist on the cabinet.',
              visualMentalModel: 'function getProp<T, K extends keyof T>(obj: T, key: K): T[K]',
              handsOnExample:
                'Create a typed cache wrapper `MapCache<K extends string, V>` preserving value shapes.',
              firstPrinciplesNote:
                'Indexed access types `T[K]` compute output types directly from input key literals.',
              pitfalls: ['Widening string keys accidentally into `string` instead of keeping literal keys via `as const` or `const T`.'],
              checkQuestion: 'What does `T[K]` evaluate to when `K extends keyof T`?',
            },
            advanced: {
              summary: 'Conditional types, variance, and `infer` extraction.',
              coreIdea:
                'Distributive conditional types (`T extends Promise<infer U> ? U : T`) unwrap nested structures automatically across unions.',
              analogy:
                'Pattern-matching on types at compile time just like destructuring objects at runtime.',
              visualMentalModel: 'type Unwrap<T> = T extends Promise<infer U> ? Unwrap<U> : T',
              handsOnExample:
                'Model strongly-typed Hono/API route responses inferred directly from handler return values.',
              firstPrinciplesNote:
                'Type-level computation operates over algebraic structures at compile time with zero runtime cost.',
              pitfalls: ['Unintended union distribution when conditional checks aren’t wrapped in tuples `[T] extends [U]`.'],
              checkQuestion: 'How do you prevent a conditional type from distributing over a union?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-discriminated-unions',
      title: 'Discriminated Unions & State Machines',
      cluster: 'Type Safety',
      layer: 1,
      summary: 'Making illegal UI and async states unrepresentable by pairing tag literals with payloads.',
      difficulty: 'beginner',
      relatedKeywords: ['union', 'discriminant', 'state', 'loading', 'error', 'success'],
      subtopics: [
        {
          id: 'ts-impossible-states',
          title: 'Making Impossible States Unrepresentable',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Boolean soup (`isLoading && error && data`) allows contradictory states.',
            'A tagged union `{ status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: T }` forbids contradictions.',
          ],
          byLevel: {
            beginner: {
              summary: 'Replacing messy boolean flags with clear named modes.',
              coreIdea:
                'Instead of separate `loading`, `error`, and `data` flags that can disagree, pack one `status` tag per mode so error messages only exist when `status === "error"`.',
              analogy:
                'A traffic light has Red OR Yellow OR Green—never three separate switches that could all turn on at once.',
              visualMentalModel: 'status: "idle" | "loading" | "error" | "ready"',
              handsOnExample:
                'Refactor `{ loading: boolean; error?: string; user?: User }` into a clean 3-branch union.',
              firstPrinciplesNote:
                'Sum types express exact disjoint alternatives rather than oversized Cartesian products.',
              pitfalls: ['Leaving optional fields (`data?: T`) everywhere after adding a status tag.'],
              checkQuestion: 'Why is three booleans (`isIdle, isLoading, isError`) bug-prone?',
            },
            intermediate: {
              summary: 'Modeling reducer transitions and API payloads.',
              coreIdea:
                'Pairing discriminated state unions with discriminated action unions creates rock-solid reducers where TypeScript checks every transition.',
              analogy:
                'Chess moves validated by piece kind + board state before touching the board.',
              visualMentalModel: 'switch (state.status) { case "ready": state.data ... }',
              handsOnExample:
                'Model onboarding steps (`topic | goal | background | confirm_level | done`) with exact per-step fields.',
              firstPrinciplesNote:
                'Algebraic sum types reduce invariant testing surface dramatically.',
              pitfalls: ['Allowing transitions from `done` back to stale partial states unintentionally.'],
              checkQuestion: 'How does TypeScript narrow payload properties inside `switch (event.type)`?',
            },
            advanced: {
              summary: 'Branded types and phantom state transitions.',
              coreIdea:
                'Combining discriminated unions with opaque branded primitives (`ValidatedEmail`, `LearnerId`) enforces workflow invariants across module boundaries.',
              analogy:
                'Sealed customs stamps that cannot be forged by plain strings.',
              visualMentalModel: 'type Branded<T, Tag> = T & { readonly __brand: Tag }',
              handsOnExample:
                'Prevent swapping `topicId` and `conceptId` parameters by branding each string type.',
              firstPrinciplesNote:
                'Nominal tags layered onto structural types prevent cross-domain mixups at zero runtime weight.',
              pitfalls: ['Over-branding internal helpers where simple clear parameter objects suffice.'],
              checkQuestion: 'When is a branded string type worth the extra ergonomics?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-event-loop',
      title: 'Event Loop & Microtask Queue',
      cluster: 'Runtime & Concurrency',
      layer: 1,
      summary: 'How single-threaded JS/Workers schedule synchronous frames, Promise microtasks, and I/O callbacks.',
      difficulty: 'intermediate',
      relatedKeywords: ['event loop', 'microtask', 'macrotask', 'promise', 'call stack', 'blocking'],
      subtopics: [
        {
          id: 'ts-queues-order',
          title: 'Call Stack, Microtasks & Macrotasks',
          estimatedMinutes: 9,
          keyTakeaways: [
            'JavaScript runs the current synchronous call stack to completion before checking queues.',
            'All queued Promise microtasks drain completely BEFORE the next timer/macrotask or browser paint.',
          ],
          byLevel: {
            beginner: {
              summary: 'Why `Promise.resolve().then(...)` always beats `setTimeout(..., 0)`.',
              coreIdea:
                'Think of the call stack as what’s in your hands right now, the microtask queue as urgent follow-ups before leaving your desk, and timers as tomorrow’s inbox.',
              analogy:
                'A chef finishes plating the dish in hand (stack), wipes the counter immediately (microtasks), then checks the next ticket (macrotask).',
              visualMentalModel: 'Sync Stack -> Drain ALL Microtasks (Promises) -> Next Macrotask (setTimeout/IO)',
              handsOnExample:
                'Predict the log order of `console.log(1); setTimeout(()=>log(2),0); Promise.resolve().then(()=>log(3)); console.log(4);` -> `1, 4, 3, 2`.',
              firstPrinciplesNote:
                'Run-to-completion semantics prevent data races within synchronous blocks.',
              pitfalls: ['Running heavy CPU loops on the main thread and starving all I/O and UI updates.'],
              checkQuestion: 'Why does a resolved Promise callback run before a 0ms setTimeout?',
            },
            intermediate: {
              summary: 'Microtask starvation and async continuation scheduling.',
              coreIdea:
                'Every `await` suspends the async function and schedules its continuation as a microtask once the awaited Promise settles. Recursive microtasks can starve rendering or I/O.',
              analogy:
                'Adding new urgent sticky notes faster than you clear them keeps the next task waiting forever.',
              visualMentalModel: 'await expr  ===  return Promise.resolve(expr).then(restOfFunction)',
              handsOnExample:
                'Yield back to the macrotask queue (`setTimeout(0)`) between giant client-side parsing chunks.',
              firstPrinciplesNote:
                'Cooperative multitasking relies on explicit yields at async boundaries.',
              pitfalls: ['Assuming `await` spawns a background CPU thread.'],
              checkQuestion: 'Does `async/await` run CPU work in parallel across cores?',
            },
            advanced: {
              summary: 'Workers isolate lifecycle, `ctx.waitUntil`, and memory budgets.',
              coreIdea:
                'In Cloudflare Workers isolates, I/O suspends cleanly at low memory cost, while `ExecutionContext.waitUntil(promise)` keeps the isolate alive for non-blocking writes after sending the HTTP response.',
              analogy:
                'Handing the customer their receipt immediately while finishing the filing in the back room before closing.',
              visualMentalModel: 'Response Sent (fast TTFB) + ctx.waitUntil(snapshotWrite)',
              handsOnExample:
                'Offload non-critical analytics/snapshot indexing to `ctx.waitUntil` without delaying UI feedback.',
              firstPrinciplesNote:
                'Worker isolates enforce strict CPU time limits distinct from wall-clock I/O wait time.',
              pitfalls: ['Dropping fire-and-forget promises without `waitUntil`, causing silent Worker cancellation.'],
              checkQuestion: 'Why must background promises in Cloudflare Workers be passed to `ctx.waitUntil`?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-promises-concurrency',
      title: 'Promises & Structured Concurrency',
      cluster: 'Runtime & Concurrency',
      layer: 2,
      summary: 'Sequential awaits vs. parallel fan-out with `Promise.all`, `allSettled`, and bounded pools.',
      difficulty: 'intermediate',
      relatedKeywords: ['promise.all', 'allsettled', 'race', 'waterfall', 'concurrency'],
      subtopics: [
        {
          id: 'ts-parallel-fanout',
          title: 'Avoiding Sequential Waterfalls',
          estimatedMinutes: 8,
          keyTakeaways: [
            'Awaiting independent requests in sequence doubles or triples latency unnecessarily.',
            '`Promise.allSettled` inspects every outcome safely when partial failure is acceptable.',
          ],
          byLevel: {
            beginner: {
              summary: 'Cooking pasta and sauce at the same time instead of waiting for one to finish first.',
              coreIdea:
                'Writing `const a = await fetchA(); const b = await fetchB();` makes `fetchB` wait idle for `fetchA`. Starting both with `Promise.all([fetchA(), fetchB()])` runs both waits concurrently.',
              analogy: 'Washing clothes while the dishwasher runs instead of watching one finish first.',
              visualMentalModel: 'Seq: [---A---][---B---]  vs  Parallel: [---A---] / [---B---]',
              handsOnExample:
                'Load learner profile, topic graph, and recent attempts simultaneously with `Promise.all`.',
              firstPrinciplesNote:
                'Latency of independent parallel I/O is max(T_i) rather than sum(T_i).',
              pitfalls: ['Writing `await` inside a `for` loop for independent API calls.'],
              checkQuestion: 'When is `Promise.allSettled` better than `Promise.all`?',
            },
            intermediate: {
              summary: 'Choosing `all`, `allSettled`, `race`, and `any` + bounded concurrency.',
              coreIdea:
                '`Promise.all` fails fast on the first rejection; `allSettled` preserves every status; `any` resolves on first success. Bounded worker pools avoid saturating rate limits or DB connections.',
              analogy:
                'Sending 1,000 requests in `Promise.all` floods the bridge; a 5-lane ferry moves everything smoothly.',
              visualMentalModel: 'Concurrency Limit K -> Queue remaining tasks cleanly.',
              handsOnExample:
                'Use `Promise.race([fetchCall, timeoutReject(5000)])` (or `AbortSignal.timeout`) to bound hung network calls.',
              firstPrinciplesNote:
                'Unbounded fan-out amplifies tail latency and downstream overload.',
              pitfalls: ['Forgetting that `Promise.all` does NOT cancel remaining in-flight fetches when one fails.'],
              checkQuestion: 'Does `Promise.all` automatically abort the other promises when one rejects?',
            },
            advanced: {
              summary: 'Idempotency, race condition hygiene, and request deduplication.',
              coreIdea:
                'Concurrent UI clicks can resolve out of order (stale response overwriting fresh state). Track request sequence tokens or AbortControllers so stale completions are discarded.',
              analogy:
                'Ordering coffee A then changing to B—make sure the slower cup A doesn’t replace cup B on your table.',
              visualMentalModel: 'Request #1 (slow) vs Request #2 (fast) -> Abort #1 or check reqId === latestId.',
              handsOnExample:
                'Attach an `AbortController` per active concept switch in Explorer.',
              firstPrinciplesNote:
                'Async interleaving violates naive state assumptions unless guarded by causal sequence numbers or cancellation.',
              pitfalls: ['Mutating shared state across `await` boundaries without re-checking freshness.'],
              checkQuestion: 'How do out-of-order network responses corrupt UI state?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-cancellation-timeouts',
      title: 'Cancellation, Timeouts & AbortSignal',
      cluster: 'Resilient Patterns',
      layer: 2,
      summary: 'Propagating cancellation cleanly through fetch, speech timers, and async workflows.',
      difficulty: 'intermediate',
      relatedKeywords: ['abortcontroller', 'abortsignal', 'timeout', 'cleanup', 'cancel'],
      subtopics: [
        {
          id: 'ts-abort-patterns',
          title: 'AbortController & Cooperative Shutdown',
          estimatedMinutes: 8,
          keyTakeaways: [
            '`AbortController` provides a standard signal respected by `fetch`, streams, and event listeners.',
            'Always pair timeouts and React effects with cleanup aborts to eliminate memory leaks.',
          ],
          byLevel: {
            beginner: {
              summary: 'Hanging up politely when the user navigates away or requests take too long.',
              coreIdea:
                'Pass an `AbortController.signal` into `fetch()`. Calling `controller.abort()` immediately cancels waiting work so outdated answers never pop onto screen.',
              analogy: 'Canceling a food order before the kitchen starts plating it.',
              visualMentalModel: 'const ac = new AbortController(); fetch(url, { signal: ac.signal });',
              handsOnExample:
                'Return `() => ac.abort()` inside React `useEffect` cleanup.',
              firstPrinciplesNote:
                'Cooperative cancellation decouples lifecycle owner from leaf async operations.',
              pitfalls: ['Treating `AbortError` as a user-facing crash banner instead of a normal cancellation.'],
              checkQuestion: 'Why shouldn’t `AbortError` trigger an error toast when a user switches pages?',
            },
            intermediate: {
              summary: '`AbortSignal.timeout` and `AbortSignal.any` composition.',
              coreIdea:
                'Combine caller cancellation with an upper deadline using `AbortSignal.any([userSignal, AbortSignal.timeout(8000)])`.',
              analogy:
                'Cancel if EITHER the passenger gets off OR the 10-second timer expires.',
              visualMentalModel: 'AbortSignal.any([manualSignal, AbortSignal.timeout(ms)])',
              handsOnExample:
                'Put a strict 12s timeout on external AI provider calls before falling back to the built-in tutor.',
              firstPrinciplesNote:
                'Propagating signals hierarchically prevents orphaned background resource holds.',
              pitfalls: ['Creating unbounded retries after a timeout already blew the caller budget.'],
              checkQuestion: 'What is the advantage of `AbortSignal.any` over manual timer cleanup?',
            },
            advanced: {
              summary: 'Signal listener leaks and cleanup discipline.',
              coreIdea:
                'Attaching long-lived listeners to a shared parent `AbortSignal` leaks memory unless removed via `{ once: true }` or explicit `removeEventListener` on completion.',
              analogy: 'Subscribing to a newsletter for a 1-second task and forgetting to unsubscribe.',
              visualMentalModel: 'signal.addEventListener("abort", fn, { once: true }) + cleanup on finally.',
              handsOnExample:
                'Audit custom async helpers to ensure every `abort` listener detaches inside `finally`.',
              firstPrinciplesNote:
                'Long-lived signals retain strong references to closure scopes through attached handlers.',
              pitfalls: ['Reusing a global long-lived AbortSignal without removing temporary handlers.'],
              checkQuestion: 'How can attaching listeners to a long-lived AbortSignal leak memory?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-error-boundaries',
      title: 'Typed Error Handling & Result Patterns',
      cluster: 'Resilient Patterns',
      layer: 2,
      summary: 'Distinguishing expected domain errors from unexpected bugs with typed Result unions.',
      difficulty: 'intermediate',
      relatedKeywords: ['result', 'try catch', 'error', 'retry', 'validation', 'fallback'],
      subtopics: [
        {
          id: 'ts-typed-results',
          title: 'Typed Results vs. Untyped Exceptions',
          estimatedMinutes: 8,
          keyTakeaways: [
            '`catch (err)` receives `unknown` in strict TypeScript—never assume `err.message` exists.',
            'Expected domain outcomes (validation, timeout, rate limit) are cleaner as typed `Result<T, E>` values.',
          ],
          byLevel: {
            beginner: {
              summary: 'Making errors visible in function signatures instead of hidden surprises.',
              coreIdea:
                'When a function returns `{ ok: true, value } | { ok: false, error }`, the compiler forces callers to handle the failure branch cleanly.',
              analogy:
                'Labeling a package "Fragile — Check Before Unpacking" instead of letting it surprise whoever catches it.',
              visualMentalModel: 'Result<T, E> = { ok: true; data: T } | { ok: false; error: E }',
              handsOnExample:
                'Handle API responses uniformly so network/4xx failures render clear retry buttons.',
              firstPrinciplesNote:
                'Explicit failure unions restore local reasoning lost under invisible exception jumps.',
              pitfalls: ['Swallowing errors inside empty `catch {}` blocks so users stare at endless spinners.'],
              checkQuestion: 'Why does strict TypeScript type `catch (err)` as `unknown`?',
            },
            intermediate: {
              summary: 'Separating operational errors from programmer bugs + safe retries.',
              coreIdea:
                'Retry transient failures (network hiccups, 429/503 with jittered backoff), never permanent validation failures (400). Wrap external error causes cleanly.',
              analogy:
                'Retrying a busy phone line makes sense; retrying a disconnected wrong number just wastes effort.',
              visualMentalModel: '400 Bad Input -> Immediate Feedback  |  503 Transient -> Exponential Backoff + Jitter',
              handsOnExample:
                'Preserve original context with `new Error("D1 write failed", { cause: err })`.',
              firstPrinciplesNote:
                'Jitter prevents synchronized thundering herds when many clients retry together.',
              pitfalls: ['Retrying non-idempotent POST writes without deduplication keys.'],
              checkQuestion: 'Why should retries always include randomness (jitter)?',
            },
            advanced: {
              summary: 'Error boundaries, fallback degradation, and observability.',
              coreIdea:
                'Graceful degradation wraps non-critical subsystems (e.g. external LLM enhancement) behind Result fallbacks so the core product continues working cleanly.',
              analogy:
                'Backup generators kicking in invisibly so the hospital keeps running during a power dip.',
              visualMentalModel: 'Primary AI Adapter -> Timeout/Error -> Deterministic Tutor Engine Fallback',
              handsOnExample:
                'Log structured error codes without leaking secrets or stack traces to client responses.',
              firstPrinciplesNote:
                'Fault containment isolates failure blast radius to the narrowest capability boundary.',
              pitfalls: ['Returning raw stack traces or environment keys in HTTP 500 JSON payloads.'],
              checkQuestion: 'How do Result boundaries prevent one flaky API from crashing the whole tutor?',
            },
          },
        },
      ],
    },
    {
      id: 'ts-streams-backpressure',
      title: 'Streams & Backpressure Control',
      cluster: 'Resilient Patterns',
      layer: 3,
      summary: 'Processing incremental data and AI token streams smoothly without blowing memory.',
      difficulty: 'advanced',
      relatedKeywords: ['stream', 'readablestream', 'backpressure', 'chunk', 'sse', 'buffer'],
      subtopics: [
        {
          id: 'ts-streaming-fundamentals',
          title: 'ReadableStreams & Backpressure',
          estimatedMinutes: 9,
          keyTakeaways: [
            'Streams process chunks incrementally instead of buffering whole payloads in memory.',
            'Backpressure lets slow consumers signal fast producers to pause before buffers overflow.',
          ],
          byLevel: {
            beginner: {
              summary: 'Drinking from a straw rather than filling a bathtub before taking a sip.',
              coreIdea:
                'Instead of waiting for a 50MB file or long AI explanation to finish completely, streams deliver small chunks right away.',
              analogy: 'A conveyor belt passing boxes one by one instead of dumping a whole truckload onto a tiny table.',
              visualMentalModel: 'Producer -> [Bounded Buffer] -> Consumer (pulls at own pace)',
              handsOnExample:
                'Read a `fetch` response incrementally with `response.body.getReader()`.',
              firstPrinciplesNote:
                'Streaming converts latency from total-payload time into time-to-first-chunk.',
              pitfalls: ['Calling `await response.text()` on a giant stream and defeating streaming benefits.'],
              checkQuestion: 'What user experience benefit does streaming give for AI explanations?',
            },
            intermediate: {
              summary: 'Web Streams API `TransformStream` and `pipeThrough`.',
              coreIdea:
                'Chaining `ReadableStream -> TextDecoderStream -> LineParser` with `pipeThrough` automatically wires backpressure signals from consumer back to producer.',
              analogy:
                'A linked factory belt where downstream slowing gently slows upstream feeding.',
              visualMentalModel: 'byteStream.pipeThrough(new TextDecoderStream()).pipeTo(writable)',
              handsOnExample:
                'Parse SSE `data:` frames across chunk boundaries without splitting multi-byte UTF-8 characters.',
              firstPrinciplesNote:
                '`TextDecoderStream` handles partial UTF-8 byte boundaries across network chunks cleanly.',
              pitfalls: ['Decoding chunks individually with `new TextDecoder().decode(chunk)` without `{ stream: true }`.'],
              checkQuestion: 'Why can splitting UTF-8 bytes across chunks corrupt naive string decoding?',
            },
            advanced: {
              summary: 'Memory bounds in edge Workers and high-water marks.',
              coreIdea:
                'Cloudflare Workers run in compact memory isolates (~128 MB). Piping responses directly keeps memory O(1) relative to payload size, whereas ignoring `desiredSize` backpressure causes OOM crashes.',
              analogy:
                'Leaving a firehose open into a bucket whose drain is tiny floods the room.',
              visualMentalModel: 'controller.desiredSize <= 0  ==>  pause upstream reads.',
              handsOnExample:
                'Check `desiredSize` in custom `ReadableStream` pull loops.',
              firstPrinciplesNote:
                'Pull-based stream scheduling aligns memory footprint to consumer throughput.',
              pitfalls: ['Pushing unbounded chunks via `enqueue()` in `start()` instead of on-demand `pull()`.'],
              checkQuestion: 'Why should custom streams pull data in `pull()` rather than pushing blindly in `start()`?',
            },
          },
        },
      ],
    },
  ],
  edges: [
    { id: 'e-ts-1', from: 'ts-narrowing', to: 'ts-discriminated-unions', relation: 'enables', label: 'Narrowing powers union branches' },
    { id: 'e-ts-2', from: 'ts-narrowing', to: 'ts-generics', relation: 'requires', label: 'Constraints refine generic bounds' },
    { id: 'e-ts-3', from: 'ts-discriminated-unions', to: 'ts-error-boundaries', relation: 'enables', label: 'Tagged unions model Result<T, E>' },
    { id: 'e-ts-4', from: 'ts-event-loop', to: 'ts-promises-concurrency', relation: 'requires', label: 'Microtask queue governs Promise resolution' },
    { id: 'e-ts-5', from: 'ts-promises-concurrency', to: 'ts-cancellation-timeouts', relation: 'requires', label: 'Concurrent tasks need AbortSignals' },
    { id: 'e-ts-6', from: 'ts-promises-concurrency', to: 'ts-error-boundaries', relation: 'related', label: 'Partial failures need structured Results' },
    { id: 'e-ts-7', from: 'ts-cancellation-timeouts', to: 'ts-streams-backpressure', relation: 'enables', label: 'Streams cancel cleanly via signals' },
    { id: 'e-ts-8', from: 'ts-generics', to: 'ts-error-boundaries', relation: 'enables', label: 'Generic Result<T, E> stays type-safe' },
  ],
  practiceItems: [
    {
      id: 'ts-q-exhaustiveness',
      format: 'mcq',
      conceptId: 'ts-narrowing',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Why do TypeScript teams assign the `default` branch of a `switch` over a union type to `const _: never = value`?',
      options: [
        {
          id: 'a',
          label: 'To force a compile-time error if a new union variant is added later and missed',
          distractorFeedback: '',
        },
        {
          id: 'b',
          label: 'To optimize JavaScript runtime loop speed in V8',
          distractorFeedback:
            'Type annotations are erased completely at runtime—the `never` check is purely a compile-time safety net.',
        },
        {
          id: 'c',
          label: 'To automatically convert `unknown` inputs into valid objects',
          distractorFeedback:
            '`never` cannot validate runtime data; it verifies that all known union variants were explicitly handled.',
        },
      ],
      correctOptionId: 'a',
      explanation:
        'Because no value can inhabit `never`, any unhandled union variant fails typechecking immediately during refactoring.',
    },
    {
      id: 'ts-q-event-loop',
      format: 'mcq',
      conceptId: 'ts-event-loop',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'In what order do these print? `log("A"); setTimeout(() => log("B"), 0); Promise.resolve().then(() => log("C")); log("D");`',
      options: [
        { id: 'a', label: 'A, B, C, D', distractorFeedback: '`setTimeout` is a macrotask, so synchronous code and microtasks finish first.' },
        { id: 'b', label: 'A, D, C, B', distractorFeedback: '' },
        { id: 'c', label: 'A, C, D, B', distractorFeedback: 'Promises schedule a microtask AFTER the synchronous stack (`D`) finishes.' },
      ],
      correctOptionId: 'b',
      explanation:
        'Synchronous stack (`A`, `D`) runs first, then all microtasks (`C`), then the next macrotask (`B`).',
    },
    {
      id: 'ts-text-unions',
      format: 'text',
      conceptId: 'ts-discriminated-unions',
      difficulty: 'beginner',
      isChallenge: false,
      prompt:
        'Explain why replacing `{ isLoading: boolean; error?: string; data?: User }` with a discriminated union prevents subtle UI bugs.',
      guidance:
        'Describe impossible combinations (like loading + error simultaneously) and how a `status` literal tag narrows available fields.',
      expectedKeyConcepts: ['status', 'tag', 'impossible', 'combination', 'narrow', 'loading', 'error'],
      sampleStrongAnswer:
        'Separate booleans allow contradictory states like `isLoading: true` and `error` present at the same time. A discriminated union uses a shared literal tag like `status: "loading" | "error" | "ready"` so TypeScript only allows `data` on ready and `error` on the error branch.',
      explanation:
        'Discriminated unions eliminate invalid flag combinations at the type level.',
    },
    {
      id: 'ts-voice-concurrency',
      format: 'voice',
      conceptId: 'ts-promises-concurrency',
      difficulty: 'intermediate',
      isChallenge: false,
      prompt:
        'Explain verbally why sequential `await` calls inside a loop slow down apps, and when you should pick `Promise.allSettled` over `Promise.all`.',
      guidance:
        'Compare sequential waiting vs. concurrent fan-out, and fail-fast vs. partial results.',
      expectedKeyConcepts: ['sequential', 'parallel', 'latency', 'fail', 'partial', 'allsettled', 'independent'],
      sampleStrongAnswer:
        'Awaiting independent requests in a loop waits for each round-trip one after another, adding latencies together. Running them with Promise.all or Promise.allSettled executes waits in parallel. Use allSettled when one failed item shouldn’t discard the successful results of the others.',
      explanation:
        'Independent I/O operations should overlap concurrently, with `allSettled` preserving partial successes.',
    },
    {
      id: 'ts-puzzle-seq-loop',
      format: 'puzzle',
      puzzleKind: 'sequence',
      conceptId: 'ts-event-loop',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Execution Turn Order',
      prompt: 'Order the JavaScript runtime steps within one event loop tick.',
      items: [
        { id: 't1', text: 'Run current synchronous call stack frame to completion' },
        { id: 't2', text: 'Drain every pending Promise callback in the microtask queue' },
        { id: 't3', text: 'Allow browser render / paint frame if due' },
        { id: 't4', text: 'Dequeue the next timer or I/O callback from macrotask queue' },
      ],
      correctOrder: ['t1', 't2', 't3', 't4'],
      explanation:
        'Microtasks always drain completely between the synchronous stack and the next macrotask.',
    },
    {
      id: 'ts-puzzle-match-async',
      format: 'puzzle',
      puzzleKind: 'match',
      conceptId: 'ts-cancellation-timeouts',
      difficulty: 'intermediate',
      isChallenge: false,
      title: 'Match the Resilience Tool',
      prompt: 'Connect each TypeScript/Async primitive to the problem it solves.',
      pairs: [
        { id: 'm1', left: 'AbortController', right: 'Cancels superseded in-flight fetch requests' },
        { id: 'm2', left: 'unknown type', right: 'Forces boundary validation before property access' },
        { id: 'm3', left: 'Result<T, E>', right: 'Makes expected failures explicit in return types' },
        { id: 'm4', left: 'Backpressure', right: 'Slows fast producers so stream buffers stay bounded' },
      ],
      explanation: 'Resilient systems combine compile-time boundaries with runtime cancellation and flow control.',
    },
    buildCrosswordPuzzle({
      id: 'ts-crossword-core',
      conceptId: 'ts-generics',
      difficulty: 'intermediate',
      title: 'TypeScript & Async Crossword',
      prompt: 'Connect compile-time type keywords with async runtime primitives.',
      explanation: 'Great fluency comes from uniting type-level precision with event-loop awareness.',
      words: [
        {
          answer: 'UNKNOWN',
          clue: 'Type-safe top type requiring narrowing before use',
          conceptId: 'ts-narrowing',
          explanation: 'Safer alternative to `any` at API and JSON boundaries.',
        },
        {
          answer: 'KEYOF',
          clue: 'Operator producing the union of property keys of a type',
          conceptId: 'ts-generics',
          explanation: 'Powers generic property lookups like `<T, K extends keyof T>`.',
        },
        {
          answer: 'NEVER',
          clue: 'Bottom type used to enforce exhaustive switch branches',
          conceptId: 'ts-narrowing',
          explanation: 'Catches missing union variants at compile time.',
        },
        {
          answer: 'ABORT',
          clue: 'Method on controller that cancels an attached signal',
          conceptId: 'ts-cancellation-timeouts',
          explanation: 'Stops stale requests and prevents out-of-order overwrites.',
        },
        {
          answer: 'STREAM',
          clue: 'Incremental chunk abstraction supporting backpressure',
          conceptId: 'ts-streams-backpressure',
          explanation: 'Processes data piece by piece within tight Worker memory.',
        },
        {
          answer: 'AWAIT',
          clue: 'Keyword pausing an async function until a Promise settles',
          conceptId: 'ts-event-loop',
          explanation: 'Resumes execution via the microtask queue.',
        },
      ],
    }),
    {
      id: 'ts-challenge-race',
      format: 'text',
      conceptId: 'ts-cancellation-timeouts',
      difficulty: 'advanced',
      isChallenge: true,
      prompt:
        'Optional Mastery Challenge: Describe how a slow earlier search request can overwrite a fast later search request in UI state, and two safeguards to prevent it.',
      guidance:
        'Cover async race conditions, AbortController cancellation, and sequence-number / stale-effect guards.',
      expectedKeyConcepts: ['race', 'order', 'stale', 'abort', 'sequence', 'overwrite', 'cleanup'],
      sampleStrongAnswer:
        'If query A takes 800ms and query B takes 120ms, B updates the UI first and then A arrives late and overwrites B with stale results. Fix it by aborting query A via AbortController cleanup when query B starts, and/or checking a monotonic request ID before committing state.',
      explanation:
        'Cancellation + sequence verification keeps async UI state strictly monotonic.',
    },
  ],
};
