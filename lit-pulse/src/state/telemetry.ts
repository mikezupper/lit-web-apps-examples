/**
 * The telemetry store — a plain module of signals IS the store
 * (data-and-state.md). No classes, no framework machinery.
 *
 * Invariants:
 * - `events` is NEWEST-FIRST and immutable. Updates are a bounded immutable
 *   prepend: incoming batch goes in front, then the array is truncated to
 *   MAX_EVENTS (oldest fall off the end). One array copy per feed tick
 *   (4/sec), never per event.
 * - `clock` advances only via ingest(), so pausing the feed freezes every
 *   derived KPI ("stop the tape") instead of letting rates decay to zero.
 */
import { computed, signal } from '@lit-labs/signals';
import {
  errorRate,
  latencyBuckets,
  percentile,
  ratePerSecond,
  summarizeServices,
  windowLatencies,
} from './aggregate.js';
import type { LatencyBucket, Level, ServiceSummary, TelemetryEvent } from './types.js';

export const MAX_EVENTS = 50_000;
export const RATE_WINDOW_MS = 10_000;
export const LATENCY_WINDOW_MS = 60_000;
export const CHART_BUCKET_MS = 1_000;
export const CHART_BUCKET_COUNT = 60;
export const HISTORY_POINTS = 60;
export const SAMPLE_INTERVAL_MS = 1_000;

// ---- Source signals --------------------------------------------------------

export const events = signal<readonly TelemetryEvent[]>([]);
/** Feed time (epoch ms) — advanced by ingest(), frozen while paused. */
export const clock = signal(0);
export const paused = signal(false);
export const levelFilter = signal<Level | 'all'>('all');

/** KPI trend histories — one sample per second, bounded immutable append. */
export const epsHistory = signal<readonly number[]>([]);
export const errHistory = signal<readonly number[]>([]);
export const p95History = signal<readonly number[]>([]);

// ---- Derived state (computed) ----------------------------------------------

export const filteredEvents = computed<readonly TelemetryEvent[]>(() => {
  const filter = levelFilter.get();
  const all = events.get();
  return filter === 'all' ? all : all.filter((e) => e.level === filter);
});

export const eventCount = computed(() => events.get().length);
export const filteredCount = computed(() => filteredEvents.get().length);

export const eventsPerSec = computed(() =>
  ratePerSecond(events.get(), clock.get(), RATE_WINDOW_MS),
);

export const errorRatePct = computed(
  () => errorRate(events.get(), clock.get(), RATE_WINDOW_MS) * 100,
);

export const p95LatencyMs = computed(() =>
  percentile(windowLatencies(events.get(), clock.get(), LATENCY_WINDOW_MS), 95),
);

export const chartBuckets = computed<readonly LatencyBucket[]>(() =>
  latencyBuckets(events.get(), clock.get(), CHART_BUCKET_MS, CHART_BUCKET_COUNT),
);

export const serviceSummaries = computed<readonly ServiceSummary[]>(() =>
  summarizeServices(events.get(), clock.get(), LATENCY_WINDOW_MS),
);

// ---- Actions ----------------------------------------------------------------

let lastSampleTs = 0;

/**
 * Push a batch of events (oldest-first within the batch) and advance the
 * clock. Called once per feed tick, NOT once per event.
 */
export function ingest(batch: readonly TelemetryEvent[], now: number): void {
  if (batch.length > 0) {
    const merged = [...batch].reverse().concat(events.get());
    events.set(merged.length > MAX_EVENTS ? merged.slice(0, MAX_EVENTS) : merged);
  }
  clock.set(now);
  if (now - lastSampleTs >= SAMPLE_INTERVAL_MS) {
    lastSampleTs = now;
    recordSample();
  }
}

function pushBounded(list: readonly number[], value: number): readonly number[] {
  const next = [...list, value];
  return next.length > HISTORY_POINTS ? next.slice(next.length - HISTORY_POINTS) : next;
}

function recordSample(): void {
  epsHistory.set(pushBounded(epsHistory.get(), eventsPerSec.get()));
  errHistory.set(pushBounded(errHistory.get(), errorRatePct.get()));
  p95History.set(pushBounded(p95History.get(), p95LatencyMs.get()));
}

/** Replace the store with seed history (any order; sorted newest-first). */
export function seed(history: readonly TelemetryEvent[], now: number): void {
  const newestFirst = [...history].sort((a, b) => b.ts - a.ts).slice(0, MAX_EVENTS);
  events.set(newestFirst);
  clock.set(now);
  lastSampleTs = now;
}

export function togglePaused(): void {
  paused.set(!paused.get());
}

export function setLevelFilter(filter: Level | 'all'): void {
  levelFilter.set(filter);
}

/** Test hook (testing.md: reset module-level signals in beforeEach). */
export function reset(): void {
  events.set([]);
  clock.set(0);
  paused.set(false);
  levelFilter.set('all');
  epsHistory.set([]);
  errHistory.set([]);
  p95History.set([]);
  lastSampleTs = 0;
}
