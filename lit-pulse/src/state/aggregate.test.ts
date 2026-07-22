import { describe, expect, it } from 'vitest';
import {
  errorRate,
  latencyBuckets,
  percentile,
  ratePerSecond,
  summarizeServices,
  windowLatencies,
} from './aggregate.js';
import type { Level, TelemetryEvent } from './types.js';

let id = 0;

function ev(overrides: Partial<TelemetryEvent> = {}): TelemetryEvent {
  return {
    id: ++id,
    ts: 0,
    service: 'api-gateway',
    level: 'info' as Level,
    latencyMs: 50,
    message: 'request completed',
    ...overrides,
  };
}

/** Newest-first list of `count` events, one per `stepMs`, ending at `now`. */
function series(count: number, now: number, stepMs: number, overrides: Partial<TelemetryEvent> = {}) {
  return Array.from({ length: count }, (_, i) => ev({ ts: now - i * stepMs, ...overrides }));
}

describe('percentile (nearest-rank)', () => {
  it('returns the exact nearest-rank value', () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1); // 1..100
    expect(percentile(values, 95)).toBe(95);
    expect(percentile(values, 50)).toBe(50);
    expect(percentile(values, 100)).toBe(100);
  });

  it('handles small and single-element inputs', () => {
    expect(percentile([42], 95)).toBe(42);
    expect(percentile([10, 20], 50)).toBe(10);
    expect(percentile([10, 20], 95)).toBe(20);
  });

  it('returns 0 for an empty list and does not mutate input', () => {
    expect(percentile([], 95)).toBe(0);
    const input = [3, 1, 2];
    percentile(input, 50);
    expect(input).toEqual([3, 1, 2]);
  });
});

describe('ratePerSecond', () => {
  it('counts only events inside the window', () => {
    const now = 100_000;
    // 30 events 500ms apart => events at now, now-500, ... now-14500.
    const events = series(30, now, 500);
    // 10s window contains ts in (90000, 100000]: offsets 0..9500 => 20 events.
    expect(ratePerSecond(events, now, 10_000)).toBe(2);
  });

  it('is 0 with no events or when all events are stale', () => {
    expect(ratePerSecond([], 1000, 10_000)).toBe(0);
    const stale = series(5, 1_000, 100);
    expect(ratePerSecond(stale, 100_000, 10_000)).toBe(0);
  });

  it('excludes the event exactly at the window edge', () => {
    const now = 10_000;
    const events = [ev({ ts: now }), ev({ ts: now - 10_000 })];
    expect(ratePerSecond(events, now, 10_000)).toBe(0.1);
  });
});

describe('errorRate', () => {
  it('computes the in-window error fraction', () => {
    const now = 50_000;
    const events = [
      ...series(2, now, 10, { level: 'error' }),
      ...series(18, now - 100, 10, { level: 'info' }),
    ];
    expect(errorRate(events, now, 10_000)).toBeCloseTo(0.1);
  });

  it('ignores errors outside the window', () => {
    const now = 50_000;
    const events = [
      ...series(10, now, 10, { level: 'info' }),
      ...series(5, now - 20_000, 10, { level: 'error' }),
    ];
    expect(errorRate(events, now, 10_000)).toBe(0);
  });

  it('returns 0 for an empty window', () => {
    expect(errorRate([], 1000, 10_000)).toBe(0);
  });
});

describe('windowLatencies', () => {
  it('collects latencies only from the window', () => {
    const now = 10_000;
    const events = [
      ev({ ts: now, latencyMs: 1 }),
      ev({ ts: now - 500, latencyMs: 2 }),
      ev({ ts: now - 5_000, latencyMs: 3 }),
    ];
    expect(windowLatencies(events, now, 1_000)).toEqual([1, 2]);
  });
});

describe('latencyBuckets', () => {
  it('places events in the right buckets, oldest bucket first', () => {
    const now = 60_000;
    const events = [
      ev({ ts: now, latencyMs: 100 }), // newest bucket (index 59)
      ev({ ts: now - 250, latencyMs: 200 }), // same bucket
      ev({ ts: now - 1_500, latencyMs: 30 }), // bucket 58
      ev({ ts: now - 59_500, latencyMs: 7 }), // bucket 0
    ];
    const buckets = latencyBuckets(events, now, 1_000, 60);
    expect(buckets).toHaveLength(60);
    expect(buckets[59].count).toBe(2);
    expect(buckets[59].p50).toBe(100);
    expect(buckets[59].p95).toBe(200);
    expect(buckets[58].count).toBe(1);
    expect(buckets[58].p50).toBe(30);
    expect(buckets[0].count).toBe(1);
    expect(buckets[0].p50).toBe(7);
    expect(buckets[30].count).toBe(0);
    expect(buckets[30].p50).toBeNull();
    expect(buckets[30].p95).toBeNull();
  });
});

describe('summarizeServices', () => {
  it('groups, aggregates and sorts by volume', () => {
    const now = 60_000;
    const events = [
      ...series(10, now, 10, { service: 'auth', latencyMs: 20 }),
      ...series(4, now - 200, 10, { service: 'billing', latencyMs: 80, level: 'error' }),
      ...series(4, now - 300, 10, { service: 'billing', latencyMs: 40 }),
    ];
    const summaries = summarizeServices(events, now, 60_000);
    expect(summaries.map((s) => s.service)).toEqual(['auth', 'billing']);
    const billing = summaries[1];
    expect(billing.count).toBe(8);
    expect(billing.errorCount).toBe(4);
    expect(billing.errorRate).toBeCloseTo(0.5);
    expect(billing.p50).toBe(40);
    expect(billing.recentErrors).toHaveLength(4);
    // Newest-first walk keeps recent errors newest-first.
    expect(billing.recentErrors[0].ts).toBeGreaterThan(billing.recentErrors[3].ts);
  });
});
