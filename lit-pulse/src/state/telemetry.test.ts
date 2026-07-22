import { beforeEach, describe, expect, it } from 'vitest';
import {
  clock,
  eventsPerSec,
  epsHistory,
  errorRatePct,
  events,
  filteredEvents,
  HISTORY_POINTS,
  ingest,
  levelFilter,
  MAX_EVENTS,
  p95LatencyMs,
  reset,
  SAMPLE_INTERVAL_MS,
  seed,
  setLevelFilter,
} from './telemetry.js';
import { subscribe } from './subscribe.js';
import type { Level, TelemetryEvent } from './types.js';

let id = 0;

function ev(overrides: Partial<TelemetryEvent> = {}): TelemetryEvent {
  return {
    id: ++id,
    ts: 0,
    service: 'api-gateway',
    level: 'info' as Level,
    latencyMs: 50,
    message: 'ok',
    ...overrides,
  };
}

beforeEach(() => {
  reset();
});

describe('ingest — bounded immutable append', () => {
  it('prepends batches newest-first and advances the clock', () => {
    ingest([ev({ ts: 100 }), ev({ ts: 200 })], 200);
    ingest([ev({ ts: 300 })], 300);
    const list = events.get();
    expect(list.map((e) => e.ts)).toEqual([300, 200, 100]);
    expect(clock.get()).toBe(300);
  });

  it('never exceeds MAX_EVENTS; the oldest fall off', () => {
    const bulk = Array.from({ length: MAX_EVENTS }, (_, i) => ev({ ts: i + 1 }));
    seed(bulk, MAX_EVENTS);
    expect(events.get()).toHaveLength(MAX_EVENTS);

    ingest([ev({ ts: MAX_EVENTS + 1 }), ev({ ts: MAX_EVENTS + 2 })], MAX_EVENTS + 2);
    const list = events.get();
    expect(list).toHaveLength(MAX_EVENTS);
    expect(list[0].ts).toBe(MAX_EVENTS + 2); // newest kept
    expect(list.at(-1)!.ts).toBe(3); // ts 1 and 2 dropped
  });

  it('does not mutate the previous array (immutable identity change)', () => {
    ingest([ev({ ts: 1 })], 1);
    const before = events.get();
    ingest([ev({ ts: 2 })], 2);
    expect(events.get()).not.toBe(before);
    expect(before).toHaveLength(1);
  });
});

describe('filter computed', () => {
  it('filters by level and tracks filter changes', () => {
    ingest(
      [
        ev({ ts: 1, level: 'info' }),
        ev({ ts: 2, level: 'error' }),
        ev({ ts: 3, level: 'warn' }),
        ev({ ts: 4, level: 'error' }),
      ],
      4,
    );
    expect(filteredEvents.get()).toHaveLength(4);

    setLevelFilter('error');
    const errors = filteredEvents.get();
    expect(errors.map((e) => e.ts)).toEqual([4, 2]); // newest-first preserved
    expect(errors.every((e) => e.level === 'error')).toBe(true);

    setLevelFilter('all');
    expect(filteredEvents.get()).toHaveLength(4);
    expect(levelFilter.get()).toBe('all');
  });
});

describe('KPI computeds', () => {
  it('derives rate, error rate and p95 from the window', () => {
    const now = 100_000;
    const batch = Array.from({ length: 100 }, (_, i) =>
      ev({
        ts: now - i * 50, // all within the 10s rate window
        level: i < 10 ? 'error' : 'info',
        latencyMs: i + 1, // 1..100
      }),
    );
    // Oldest-first as a real feed batch would be.
    ingest([...batch].reverse(), now);

    expect(eventsPerSec.get()).toBeCloseTo(10); // 100 events / 10s
    expect(errorRatePct.get()).toBeCloseTo(10);
    expect(p95LatencyMs.get()).toBe(95);
  });
});

describe('history sampling', () => {
  it('samples once per SAMPLE_INTERVAL_MS and stays bounded', () => {
    let t = 0;
    // Two ingests inside the same sample window -> one sample.
    // (t=0 during seed() primes lastSampleTs at 0.)
    seed([], 0);
    ingest([ev({ ts: 1 })], (t += 400));
    ingest([ev({ ts: 2 })], (t += 400));
    expect(epsHistory.get()).toHaveLength(0);

    ingest([ev({ ts: 3 })], (t += SAMPLE_INTERVAL_MS));
    expect(epsHistory.get()).toHaveLength(1);

    for (let i = 0; i < HISTORY_POINTS + 10; i++) {
      ingest([ev({ ts: t })], (t += SAMPLE_INTERVAL_MS));
    }
    expect(epsHistory.get()).toHaveLength(HISTORY_POINTS);
  });
});

describe('subscribe (signal -> imperative bridge)', () => {
  it('notifies at microtask timing, coalesced, and unsubscribes cleanly', async () => {
    const seen: number[] = [];
    const unsubscribe = subscribe(eventsPerSec, (v) => seen.push(v));

    ingest([ev({ ts: 9_900 }), ev({ ts: 9_950 })], 10_000);
    expect(seen).toHaveLength(0); // not synchronous
    await Promise.resolve();
    await Promise.resolve();
    expect(seen).toHaveLength(1); // one batch of changes -> one notification
    expect(seen[0]).toBeCloseTo(0.2);

    unsubscribe();
    ingest([ev({ ts: 10_100 })], 10_200);
    await Promise.resolve();
    await Promise.resolve();
    expect(seen).toHaveLength(1); // no further notifications
  });
});
