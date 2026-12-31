import { useState } from 'react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { Cpu, SlidersHorizontal, Zap } from 'lucide-react';
import type { NavSection, ServerHealthResponse } from '../shared/types';
import {
  DEFAULT_MONTHLY_COST_BUDGET,
  DEFAULT_TOKEN_BUDGET,
  type OpsSummaryMetrics,
} from '../lib/agentOpsMetrics';

export function AgentOpsResourcePanel({
  metrics,
  health,
  enabledAgentCount,
  workflowCount,
  onNavigate,
  className = '',
}: {
  metrics: OpsSummaryMetrics;
  health: ServerHealthResponse | null;
  enabledAgentCount: number;
  workflowCount: number;
  onNavigate: (section: NavSection) => void;
  className?: string;
}) {
  const [tokenBudget, setTokenBudget] = useState(DEFAULT_TOKEN_BUDGET);
  const [showBudgetEdit, setShowBudgetEdit] = useState(false);

  const pct = Math.min(100, Math.round((metrics.totalTokens / Math.max(1, tokenBudget)) * 100));
  const remaining = Math.max(0, tokenBudget - metrics.totalTokens);
  const budgetRemaining = Math.max(0, DEFAULT_MONTHLY_COST_BUDGET - metrics.totalCostUsd);
  const costPct = Math.min(100, (metrics.totalCostUsd / DEFAULT_MONTHLY_COST_BUDGET) * 100);

  // SVG circular gauge geometry
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (pct / 100) * circumference;

  const providers = [
    {
      name: 'Gemini',
      model: health?.defaultModel || 'gemini-helium',
      ready: Boolean(health?.geminiConfigured),
      note: health?.geminiConfigured ? 'Server Connected' : 'Key Unset',
    },
    { name: 'OpenAI GPT', model: 'Not configured', ready: false, note: 'Unconfigured' },
    { name: 'Anthropic Claude', model: 'Not configured', ready: false, note: 'Unconfigured' },
    { name: 'Llama / Custom', model: 'Not configured', ready: false, note: 'Unconfigured' },
  ];

  const activeToolsCount = [
    health?.geminiConfigured,
    enabledAgentCount > 0,
    workflowCount >= 0,
    true, // Data Lab (client-side profiling)
  ].filter(Boolean).length;

  return (
    <aside
      aria-label="Resource monitoring"
      className={`flex flex-col bg-[var(--ov-surface)] border-r border-[var(--ov-border)] overflow-y-auto ov-scrollbar ${className}`}
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-[var(--ov-border)] flex items-center justify-between shrink-0">
        <span className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--ov-accent)] uppercase">
          Resource Gauges
        </span>
        <button
          type="button"
          onClick={() => setShowBudgetEdit((p) => !p)}
          className="p-1 rounded text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] cursor-pointer"
          title="Adjust token capacity limit"
          aria-label="Adjust token capacity limit"
        >
          <SlidersHorizontal className="w-3 h-3" />
        </button>
      </div>

      <div className="p-3.5 space-y-4">
        {/* 1. Token Usage Circular Gauge */}
        <div className="pb-4 border-b border-[var(--ov-border)]">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--ov-text-muted)]">
              Token Usage
            </span>
            <span className="font-mono-tech text-[10px] text-[var(--ov-text-subtle)]">Est.</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative w-[96px] h-[96px] shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="rgba(124,58,237,0.16)"
                  strokeWidth="7"
                />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke="#A855F7"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  style={{ transition: 'stroke-dashoffset 0.35s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-tech text-base font-semibold text-[var(--ov-text)] tabular-nums">
                  {pct}%
                </span>
                <span className="font-mono-tech text-[9px] text-[var(--ov-text-subtle)]">
                  used
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5 font-mono-tech text-[10px]">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[var(--ov-text-muted)]">Used</span>
                <span className="text-[var(--ov-text)] tabular-nums">
                  {metrics.totalTokens.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[var(--ov-text-muted)]">Cap</span>
                <span className="text-[var(--ov-text)] tabular-nums">
                  {tokenBudget.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1">
                <span className="text-[var(--ov-text-muted)]">Left</span>
                <span className="text-[var(--ov-accent-bright)] tabular-nums">
                  {remaining.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {showBudgetEdit && (
            <div className="mt-2.5 flex items-center gap-1.5">
              {[100_000, 250_000, 1_000_000].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setTokenBudget(cap)}
                  className={`flex-1 py-1 rounded text-[10px] font-mono-tech border cursor-pointer ${
                    tokenBudget === cap
                      ? 'border-[var(--ov-accent)] text-[var(--ov-accent)] bg-[#A855F7]/12'
                      : 'border-[var(--ov-border)] text-[var(--ov-text-muted)]'
                  }`}
                >
                  {cap >= 1_000_000 ? '1M' : `${cap / 1000}K`}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Token Burn Rate */}
        <div className="pb-4 border-b border-[var(--ov-border)]">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--ov-text-muted)]">
              Burn Rate
            </span>
            <span className="font-mono-tech text-[11px] font-semibold text-[var(--ov-accent)] tabular-nums">
              {metrics.burnRatePerMin.toLocaleString()} tok/m
            </span>
          </div>
          <div className="h-[44px] w-full mt-1">
            {metrics.tokenSparkline.length > 1 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={metrics.tokenSparkline}>
                  <Area
                    type="monotone"
                    dataKey="tokens"
                    stroke="#A855F7"
                    fill="#A855F7"
                    fillOpacity={0.14}
                    strokeWidth={1.5}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center border border-dashed border-[var(--ov-border)] rounded text-[10px] font-mono-tech text-[var(--ov-text-subtle)]">
                Idle · awaiting runs
              </div>
            )}
          </div>
        </div>

        {/* 3. Cost Monitoring */}
        <div className="pb-4 border-b border-[var(--ov-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--ov-text-muted)]">
              Cost Monitor
            </span>
            <button
              type="button"
              onClick={() => onNavigate('cost_opt')}
              className="font-mono-tech text-[10px] text-[var(--ov-accent)] hover:underline cursor-pointer"
            >
              Optimize
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono-tech">
            <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
              <div className="text-[9px] text-[var(--ov-text-subtle)]">TOTAL EST.</div>
              <div className="text-xs font-semibold text-[var(--ov-text)] tabular-nums mt-0.5">
                ${metrics.totalCostUsd.toFixed(4)}
              </div>
            </div>
            <div className="p-2 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
              <div className="text-[9px] text-[var(--ov-text-subtle)]">SESSION</div>
              <div className="text-xs font-semibold text-[var(--ov-accent-bright)] tabular-nums mt-0.5">
                ${metrics.sessionCostUsd.toFixed(4)}
              </div>
            </div>
          </div>
          <div className="space-y-1 font-mono-tech text-[10px]">
            <div className="flex justify-between text-[var(--ov-text-muted)]">
              <span>Budget ${DEFAULT_MONTHLY_COST_BUDGET.toFixed(0)}</span>
              <span className="tabular-nums">${budgetRemaining.toFixed(2)} left</span>
            </div>
            <div className="h-1.5 rounded-full bg-[var(--ov-bg-secondary)] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#44384E] via-[#A855F7] to-[#F0EBEB]"
                style={{ width: `${Math.max(metrics.totalCostUsd > 0 ? 3 : 0, costPct)}%` }}
              />
            </div>
            <div className="flex justify-between text-[9px] text-[var(--ov-text-subtle)]">
              <span>Avg/mission</span>
              <span className="tabular-nums">${metrics.avgMissionCostUsd.toFixed(4)}</span>
            </div>
          </div>
        </div>

        {/* 4. Model Providers (honest state only) */}
        <div className="pb-4 border-b border-[var(--ov-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--ov-text-muted)] inline-flex items-center gap-1.5">
              <Cpu className="w-3 h-3" />
              Models
            </span>
            <button
              type="button"
              onClick={() => onNavigate('providers')}
              className="font-mono-tech text-[10px] text-[var(--ov-accent)] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="space-y-1.5">
            {providers.map((p) => (
              <button
                key={p.name}
                type="button"
                onClick={() => onNavigate('providers')}
                className="w-full px-2.5 py-1.5 rounded bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] hover:border-[var(--ov-border-strong)] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[var(--ov-text)] truncate">
                    {p.name}
                  </div>
                  <div className="font-mono-tech text-[9px] text-[var(--ov-text-subtle)] truncate">
                    {p.model}
                  </div>
                </div>
                <span
                  className={`font-mono-tech text-[9px] shrink-0 ${
                    p.ready ? 'text-[var(--ov-emerald)]' : 'text-[var(--ov-text-subtle)]'
                  }`}
                >
                  {p.note}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* 5. Resource Activation */}
        <div className="space-y-2">
          <div className="font-mono-tech text-[10px] uppercase tracking-[0.1em] text-[var(--ov-text-muted)] inline-flex items-center gap-1.5">
            <Zap className="w-3 h-3" />
            Resource Activation
          </div>
          <div className="space-y-1.5 font-mono-tech text-[10px]">
            {[
              { label: 'Agents Enabled', value: `${enabledAgentCount}/15`, ok: enabledAgentCount > 0 },
              { label: 'Active Chains', value: String(metrics.activeMissions), ok: metrics.activeMissions > 0 },
              { label: 'Saved Workflows', value: String(workflowCount), ok: workflowCount > 0 },
              { label: 'Available Tools', value: `${activeToolsCount}/4`, ok: true },
              {
                label: 'API Link',
                value: health?.geminiConfigured ? 'Ready' : 'Key Unset',
                ok: Boolean(health?.geminiConfigured),
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between py-1 border-b border-[var(--ov-border)]/50 last:border-0"
              >
                <span className="text-[var(--ov-text-muted)]">{row.label}</span>
                <span
                  className={`tabular-nums ${
                    row.ok ? 'text-[var(--ov-accent-bright)]' : 'text-[var(--ov-warning)]'
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
