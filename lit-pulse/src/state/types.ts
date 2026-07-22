export type Level = 'info' | 'warn' | 'error';

export interface TelemetryEvent {
  readonly id: number;
  /** Epoch milliseconds. */
  readonly ts: number;
  readonly service: string;
  readonly level: Level;
  readonly latencyMs: number;
  readonly message: string;
}

export interface ServiceSummary {
  readonly service: string;
  /** Events in the aggregation window. */
  readonly count: number;
  readonly errorCount: number;
  /** 0..1 within the window. */
  readonly errorRate: number;
  readonly p50: number;
  readonly p95: number;
  readonly p99: number;
  readonly lastTs: number;
  /** Newest-first, capped. */
  readonly recentErrors: readonly TelemetryEvent[];
}

export interface LatencyBucket {
  /** Bucket midpoint, epoch ms. */
  readonly t: number;
  readonly count: number;
  readonly p50: number | null;
  readonly p95: number | null;
}
