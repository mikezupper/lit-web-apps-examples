/**
 * Mock telemetry feed. Generates plausible service events at ~20/sec in
 * batched ticks (4 ticks/sec), plus a 10,000-event historical seed.
 *
 * Event COUNT per tick is deterministic (rate x interval with fractional
 * carry) so tests can assert exact throughput with fake timers; only event
 * CONTENT (service, level, latency, message) is randomized, and the RNG is
 * injectable for determinism.
 */
import { ingest, paused } from '../state/telemetry.js';
import type { Level, TelemetryEvent } from '../state/types.js';

interface ServiceProfile {
  readonly name: string;
  readonly baseMs: number;
  /** Probability that a given event is an error under normal operation. */
  readonly errorWeight: number;
}

export const SERVICES: readonly ServiceProfile[] = [
  { name: 'api-gateway', baseMs: 42, errorWeight: 0.012 },
  { name: 'auth', baseMs: 28, errorWeight: 0.008 },
  { name: 'billing', baseMs: 95, errorWeight: 0.03 },
  { name: 'search', baseMs: 130, errorWeight: 0.018 },
  { name: 'ingest', baseMs: 61, errorWeight: 0.015 },
  { name: 'notifications', baseMs: 74, errorWeight: 0.01 },
];

const MESSAGES: Record<Level, readonly string[]> = {
  info: [
    'request completed',
    'cache hit',
    'token refreshed',
    'batch flushed',
    'healthcheck ok',
    'connection reused',
  ],
  warn: [
    'slow upstream response',
    'retrying request (attempt 2)',
    'cache miss burst',
    'queue depth above threshold',
    'response truncated',
  ],
  error: [
    'upstream timeout after 2000ms',
    'connection reset by peer',
    '503 from dependency',
    'deadline exceeded',
    'circuit breaker open',
  ],
};

export type Rng = () => number;

let nextId = 1;

function pick<T>(list: readonly T[], rng: Rng): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}

/** Skewed latency: log-normal-ish around the service base with a rare tail. */
function sampleLatency(profile: ServiceProfile, rng: Rng, degraded: boolean): number {
  let ms = profile.baseMs * Math.exp((rng() * 2 - 1) * 0.7);
  if (rng() < 0.04) ms *= 3 + rng() * 3; // tail
  if (degraded) ms *= 2.5;
  return Math.round(ms * 10) / 10;
}

function makeEvent(ts: number, rng: Rng, degradedService: string | null): TelemetryEvent {
  const profile = pick(SERVICES, rng);
  const degraded = profile.name === degradedService;
  const errorP = degraded ? 0.25 : profile.errorWeight;
  const roll = rng();
  const level: Level = roll < errorP ? 'error' : roll < errorP + 0.06 ? 'warn' : 'info';
  return {
    id: nextId++,
    ts,
    service: profile.name,
    level,
    latencyMs: sampleLatency(profile, rng, degraded),
    message: pick(MESSAGES[level], rng),
  };
}

export interface FeedOptions {
  intervalMs?: number;
  eventsPerSecond?: number;
  rng?: Rng;
}

/**
 * Start the live feed. Respects the store's `paused` signal (interval keeps
 * running, ticks are skipped). Returns a stop() function.
 */
export function startFeed(options: FeedOptions = {}): () => void {
  const { intervalMs = 250, eventsPerSecond = 20, rng = Math.random } = options;
  let carry = 0;
  let degradedService: string | null = null;
  let degradedUntil = 0;

  const id = setInterval(() => {
    if (paused.get()) return;
    const now = Date.now();

    // Occasionally degrade one service for a few seconds (demo realism).
    if (degradedService && now > degradedUntil) degradedService = null;
    if (!degradedService && rng() < 0.01) {
      degradedService = pick(SERVICES, rng).name;
      degradedUntil = now + 8_000;
    }

    const exact = (eventsPerSecond * intervalMs) / 1000 + carry;
    const n = Math.floor(exact);
    carry = exact - n;
    const batch: TelemetryEvent[] = [];
    for (let i = 0; i < n; i++) {
      // Spread timestamps across the tick so buckets aren't spiky.
      const ts = now - intervalMs + Math.round(((i + 1) / n) * intervalMs);
      batch.push(makeEvent(ts, rng, degradedService));
    }
    ingest(batch, now);
  }, intervalMs);

  return () => clearInterval(id);
}

/**
 * Deterministically-paced historical seed: `count` events at `ratePerSec`
 * ending at `now`, oldest-first.
 */
export function seedHistory(
  count = 10_000,
  now = Date.now(),
  ratePerSec = 20,
  rng: Rng = Math.random,
): TelemetryEvent[] {
  const stepMs = 1000 / ratePerSec;
  const out: TelemetryEvent[] = [];
  for (let i = 0; i < count; i++) {
    const ts = Math.round(now - (count - i) * stepMs);
    out.push(makeEvent(ts, rng, null));
  }
  return out;
}

/** Test hook — keeps event ids stable across tests. */
export function resetFeedIds(): void {
  nextId = 1;
}
