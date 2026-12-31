export interface ServerErrorEntry {
  id: string;
  timestamp: string;
  route: string;
  status: number;
  message: string;
  actor: string;
}

export interface TelemetryEvent {
  route: string;
  durationMs: number;
  status: number;
  ok: boolean;
}

const MAX_ERRORS = 60;
const MAX_LATENCIES = 120;

let totalRequests = 0;
let totalErrors = 0;
let activeSseStreams = 0;
const recentLatenciesMs: number[] = [];
const recentErrors: ServerErrorEntry[] = [];
const routeCounts: Record<string, { requests: number; errors: number; avgMs: number }> = {};

export function incrementSseStreams(): () => void {
  activeSseStreams += 1;
  let decremented = false;
  return () => {
    if (!decremented) {
      decremented = true;
      activeSseStreams = Math.max(0, activeSseStreams - 1);
    }
  };
}

export function recordRequestTelemetry(event: TelemetryEvent): void {
  totalRequests += 1;
  if (!event.ok || event.status >= 400) {
    totalErrors += 1;
  }
  recentLatenciesMs.push(event.durationMs);
  if (recentLatenciesMs.length > MAX_LATENCIES) recentLatenciesMs.shift();

  const existing = routeCounts[event.route] || { requests: 0, errors: 0, avgMs: 0 };
  const nextCount = existing.requests + 1;
  existing.avgMs = Math.round(((existing.avgMs * existing.requests) + event.durationMs) / nextCount);
  existing.requests = nextCount;
  if (!event.ok || event.status >= 400) existing.errors += 1;
  routeCounts[event.route] = existing;
}

export function recordServerError(entry: Omit<ServerErrorEntry, 'id' | 'timestamp'>): void {
  recentErrors.unshift({
    id: `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    route: entry.route,
    status: entry.status,
    message: entry.message.slice(0, 320),
    actor: entry.actor.slice(0, 64),
  });
  if (recentErrors.length > MAX_ERRORS) recentErrors.pop();
}

export function getServerTelemetrySnapshot() {
  const mem = process.memoryUsage();
  const avgLatencyMs =
    recentLatenciesMs.length > 0
      ? Math.round(recentLatenciesMs.reduce((a, b) => a + b, 0) / recentLatenciesMs.length)
      : 0;
  const sortedLat = [...recentLatenciesMs].sort((a, b) => a - b);
  const p95LatencyMs =
    sortedLat.length > 0
      ? sortedLat[Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95))]
      : 0;

  return {
    totalRequests,
    totalErrors,
    errorRatePct: totalRequests > 0 ? Number(((totalErrors / totalRequests) * 100).toFixed(1)) : 0,
    activeSseStreams,
    avgLatencyMs,
    p95LatencyMs,
    memoryRssMb: Math.round(mem.rss / (1024 * 1024)),
    heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
    routes: routeCounts,
    recentErrors,
  };
}
