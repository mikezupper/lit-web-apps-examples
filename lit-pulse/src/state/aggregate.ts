/**
 * Pure aggregation functions over the event list.
 *
 * Every function assumes events are NEWEST-FIRST (the store's invariant),
 * which lets windowed walks early-exit at the window edge instead of
 * scanning all 50k events on every tick.
 */
import type { LatencyBucket, ServiceSummary, TelemetryEvent } from './types.js';

/** Events in (now - windowMs, now], expressed as a per-second rate. */
export function ratePerSecond(
  events: readonly TelemetryEvent[],
  now: number,
  windowMs: number,
): number {
  const cutoff = now - windowMs;
  let n = 0;
  for (const e of events) {
    if (e.ts <= cutoff) break; // newest-first: everything after is older
    n++;
  }
  return n / (windowMs / 1000);
}

/** Fraction (0..1) of window events with level === 'error'. 0 when empty. */
export function errorRate(
  events: readonly TelemetryEvent[],
  now: number,
  windowMs: number,
): number {
  const cutoff = now - windowMs;
  let total = 0;
  let errors = 0;
  for (const e of events) {
    if (e.ts <= cutoff) break;
    total++;
    if (e.level === 'error') errors++;
  }
  return total === 0 ? 0 : errors / total;
}

/** Latencies of events in (now - windowMs, now], unsorted. */
export function windowLatencies(
  events: readonly TelemetryEvent[],
  now: number,
  windowMs: number,
): number[] {
  const cutoff = now - windowMs;
  const out: number[] = [];
  for (const e of events) {
    if (e.ts <= cutoff) break;
    out.push(e.latencyMs);
  }
  return out;
}

/**
 * Nearest-rank percentile (p in 0..100). Does not mutate the input.
 * Returns 0 for an empty list — callers render that as "no data".
 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[Math.min(rank, sorted.length) - 1];
}

/**
 * Fixed-width time buckets covering (now - count*bucketMs, now], oldest
 * bucket first, with per-bucket p50/p95 (null when a bucket is empty).
 */
export function latencyBuckets(
  events: readonly TelemetryEvent[],
  now: number,
  bucketMs: number,
  count: number,
): LatencyBucket[] {
  const start = now - count * bucketMs;
  const latencies: number[][] = Array.from({ length: count }, () => []);
  for (const e of events) {
    if (e.ts <= start) break;
    const idx = Math.min(count - 1, Math.floor((e.ts - start - 1) / bucketMs));
    latencies[idx].push(e.latencyMs);
  }
  return latencies.map((values, i) => ({
    t: start + (i + 0.5) * bucketMs,
    count: values.length,
    p50: values.length ? percentile(values, 50) : null,
    p95: values.length ? percentile(values, 95) : null,
  }));
}

const MAX_RECENT_ERRORS = 5;

/**
 * Per-service rollup over the window, sorted by event count (descending).
 * `recentErrors` is newest-first thanks to the walk order.
 */
export function summarizeServices(
  events: readonly TelemetryEvent[],
  now: number,
  windowMs: number,
): ServiceSummary[] {
  const cutoff = now - windowMs;
  interface Acc {
    count: number;
    errorCount: number;
    latencies: number[];
    lastTs: number;
    recentErrors: TelemetryEvent[];
  }
  const byService = new Map<string, Acc>();
  for (const e of events) {
    if (e.ts <= cutoff) break;
    let acc = byService.get(e.service);
    if (!acc) {
      acc = { count: 0, errorCount: 0, latencies: [], lastTs: e.ts, recentErrors: [] };
      byService.set(e.service, acc);
    }
    acc.count++;
    acc.latencies.push(e.latencyMs);
    acc.lastTs = Math.max(acc.lastTs, e.ts);
    if (e.level === 'error') {
      acc.errorCount++;
      if (acc.recentErrors.length < MAX_RECENT_ERRORS) acc.recentErrors.push(e);
    }
  }
  return [...byService.entries()]
    .map(([service, acc]) => ({
      service,
      count: acc.count,
      errorCount: acc.errorCount,
      errorRate: acc.errorCount / acc.count,
      p50: percentile(acc.latencies, 50),
      p95: percentile(acc.latencies, 95),
      p99: percentile(acc.latencies, 99),
      lastTs: acc.lastTs,
      recentErrors: acc.recentErrors,
    }))
    .sort((a, b) => b.count - a.count);
}
