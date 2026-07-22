import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetFeedIds, seedHistory, SERVICES, startFeed } from './feed.js';
import { events, paused, reset } from '../state/telemetry.js';

// Deterministic RNG for content; event COUNTS are deterministic by design.
const rng = () => 0.42;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_700_000_000_000);
  reset();
  resetFeedIds();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startFeed', () => {
  it('produces ~20 events/sec in batched ticks', () => {
    const stop = startFeed({ rng });
    vi.advanceTimersByTime(1_000);
    expect(events.get()).toHaveLength(20); // 4 ticks x 5 events

    vi.advanceTimersByTime(4_000);
    expect(events.get()).toHaveLength(100);
    stop();
  });

  it('keeps the store newest-first with valid shapes', () => {
    const stop = startFeed({ rng });
    vi.advanceTimersByTime(2_000);
    const list = events.get();
    for (let i = 1; i < list.length; i++) {
      expect(list[i - 1].ts).toBeGreaterThanOrEqual(list[i].ts);
    }
    const names = new Set(SERVICES.map((s) => s.name));
    for (const e of list) {
      expect(names.has(e.service)).toBe(true);
      expect(e.latencyMs).toBeGreaterThan(0);
      expect(['info', 'warn', 'error']).toContain(e.level);
      expect(e.message.length).toBeGreaterThan(0);
    }
    stop();
  });

  it('respects the paused signal and resumes cleanly', () => {
    const stop = startFeed({ rng });
    vi.advanceTimersByTime(1_000);
    expect(events.get()).toHaveLength(20);

    paused.set(true);
    vi.advanceTimersByTime(5_000);
    expect(events.get()).toHaveLength(20); // frozen

    paused.set(false);
    vi.advanceTimersByTime(1_000);
    expect(events.get()).toHaveLength(40);
    stop();
  });

  it('stop() halts the interval', () => {
    const stop = startFeed({ rng });
    vi.advanceTimersByTime(500);
    stop();
    vi.advanceTimersByTime(10_000);
    expect(events.get()).toHaveLength(10);
  });

  it('carries fractional events across ticks for non-integer rates', () => {
    const stop = startFeed({ rng, eventsPerSecond: 6, intervalMs: 250 });
    // 1.5 events per tick -> alternating 1/2 -> 6 per second.
    vi.advanceTimersByTime(1_000);
    expect(events.get()).toHaveLength(6);
    stop();
  });
});

describe('seedHistory', () => {
  it('generates the requested count, oldest-first, ending at now', () => {
    const now = Date.now();
    const seedEvents = seedHistory(10_000, now, 20, rng);
    expect(seedEvents).toHaveLength(10_000);
    for (let i = 1; i < seedEvents.length; i++) {
      expect(seedEvents[i].ts).toBeGreaterThanOrEqual(seedEvents[i - 1].ts);
    }
    expect(seedEvents.at(-1)!.ts).toBeLessThanOrEqual(now);
    // 10k events at 20/s spans 500s.
    expect(now - seedEvents[0].ts).toBeCloseTo(500_000, -3);
  });
});
