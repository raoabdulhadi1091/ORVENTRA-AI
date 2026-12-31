import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, ArrowRight, FileText, Orbit, X } from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type { MissionRecord, NavSection, ReportRecord } from '../shared/types';
import { DeptIcon } from './DeptIcon';

const WORKSPACES_NAV: Array<{ section: NavSection; label: string; desc: string }> = [
  { section: 'overview', label: 'Dashboard', desc: 'Agent Hand-Off LIVE network and operational telemetry' },
  { section: 'network', label: 'Agent Monitor', desc: 'All 15 specialized agents, statuses & controls' },
  { section: 'command', label: 'Orchestration', desc: 'Launch orchestrated multi-agent missions' },
  { section: 'comms', label: 'Agent Communication', desc: 'Sender-to-receiver hand-offs and transfer logs' },
  { section: 'replay', label: 'Session Replay', desc: 'Step-by-step replay of saved missions' },
  { section: 'workflows', label: 'Task Flows', desc: 'Visual node-based workflow builder' },
  { section: 'errors', label: 'Error Analytics', desc: 'Failure breakdown and mission error diagnostics' },
  { section: 'tools', label: 'Tool Analytics', desc: 'Capability utilization, success rate & latency' },
  { section: 'cost_opt', label: 'Cost Optimizer', desc: 'Token footprint & editable rate simulation' },
  { section: 'cost_forecast', label: 'Cost Forecast', desc: '30-day expenditure scenarios and trend' },
  { section: 'audit', label: 'Compliance & Audit', desc: 'User approvals, controls & exportable audit CSV' },
  { section: 'performance', label: 'Agent Performance', desc: 'Completion rates, latencies & token matrix' },
  { section: 'hallucination', label: 'Hallucination Detection', desc: 'Citation coverage & grounding verification audit' },
  { section: 'otel', label: 'OpenTelemetry', desc: 'Distributed execution span waterfall traces' },
  { section: 'outcomes', label: 'Outcome Metrics', desc: 'Quality scores, completion rate & deliverables' },
  { section: 'integrations', label: 'Integrations', desc: 'Connected services, auth & export pipelines' },
  { section: 'providers', label: 'Model Providers', desc: 'Server-side AI provider availability' },
  { section: 'api_config', label: 'API Configuration', desc: 'Backend proxy routes and live health check' },
  { section: 'research', label: 'Deep Research', desc: 'Multi-source research briefs & URL analysis' },
  { section: 'data', label: 'Data Intelligence', desc: 'CSV/Excel stats, correlations & charts' },
  { section: 'documents', label: 'Document Intelligence', desc: 'PDF, text & image OCR extraction' },
  { section: 'projects', label: 'Project Builder', desc: 'Architecture, code, roadmap & tests' },
  { section: 'knowledge', label: 'Knowledge Base', desc: 'Collections & grounded RAG retrieval' },
  { section: 'reports', label: 'Reports & Exports', desc: 'Preview, download & manage deliverables' },
  { section: 'settings', label: 'System Settings', desc: 'Profile, workspace, theme & agent configs' },
];

export function GlobalSearchModal({
  open,
  onClose,
  missions,
  reports,
  onNavigate,
  onOpenDepartment,
}: {
  open: boolean;
  onClose: () => void;
  missions: MissionRecord[];
  reports: ReportRecord[];
  onNavigate: (section: NavSection) => void;
  onOpenDepartment: (deptId: string) => void;
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const q = query.trim().toLowerCase();

  const results = useMemo(() => {
    const pages = WORKSPACES_NAV.filter(
      (p) => !q || p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q)
    ).slice(0, 5);
    const depts = DEPARTMENTS.filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.tagline.toLowerCase().includes(q) ||
        d.capabilities.some((c) => c.toLowerCase().includes(q))
    ).slice(0, q ? 8 : 4);
    const msns = q
      ? missions.filter((m) => m.title.toLowerCase().includes(q) || m.objective.toLowerCase().includes(q)).slice(0, 4)
      : [];
    const rpts = q
      ? reports.filter((r) => r.title.toLowerCase().includes(q) || r.category.toLowerCase().includes(q)).slice(0, 4)
      : [];
    return { pages, depts, msns, rpts };
  }, [q, missions, reports]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative w-full max-w-2xl rounded-2xl ov-border-beam ov-panel overflow-hidden z-10 shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)]"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--ov-border)] focus-within:border-[var(--ov-accent)] transition-colors">
              <Search className="w-4 h-4 text-[var(--ov-text-muted)] shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search workspaces, 15 AI departments, missions, or reports..."
                className="flex-1 bg-transparent text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-muted)] focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                className="p-1 text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto ov-scrollbar p-3 space-y-4">
              {results.pages.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--ov-text-muted)]">
                    Workspaces
                  </div>
                  <div className="space-y-0.5">
                    {results.pages.map((p) => (
                      <button
                        key={p.section}
                        type="button"
                        onClick={() => {
                          onNavigate(p.section);
                          onClose();
                        }}
                        className="group w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[var(--ov-surface-elevated)] text-left transition-colors cursor-pointer"
                      >
                        <div>
                          <div className="text-sm font-medium text-[var(--ov-text)]">{p.label}</div>
                          <div className="text-xs text-[var(--ov-text-muted)]">{p.desc}</div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--ov-text-muted)] shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--ov-accent)]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.depts.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--ov-text-muted)]">
                    AI Departments
                  </div>
                  <div className="space-y-0.5">
                    {results.depts.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          onOpenDepartment(d.id);
                          onClose();
                        }}
                        className="group w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl hover:bg-[var(--ov-surface-elevated)] text-left transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <DeptIcon name={d.iconName} className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110" style={{ color: d.accentHex }} />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--ov-text)] truncate">
                              {d.number}. {d.name}
                            </div>
                            <div className="text-xs text-[var(--ov-text-muted)] truncate">{d.tagline}</div>
                          </div>
                        </div>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--ov-text-muted)] shrink-0 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[var(--ov-accent)]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.msns.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--ov-text-muted)]">
                    Missions
                  </div>
                  <div className="space-y-0.5">
                    {results.msns.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          onNavigate('command');
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[var(--ov-surface-elevated)] text-left cursor-pointer"
                      >
                        <Orbit className="w-4 h-4 text-[var(--ov-accent)] shrink-0" />
                        <span className="text-sm text-[var(--ov-text)] truncate flex-1">{m.title}</span>
                        <span className="text-xs text-[var(--ov-text-muted)] capitalize">{m.status.replace('_', ' ')}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {results.rpts.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-medium text-[var(--ov-text-muted)]">
                    Reports
                  </div>
                  <div className="space-y-0.5">
                    {results.rpts.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          onNavigate('reports');
                          onClose();
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-[var(--ov-surface-elevated)] text-left cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[var(--ov-cyan)] shrink-0" />
                        <span className="text-sm text-[var(--ov-text)] truncate flex-1">{r.title}</span>
                        <span className="text-xs text-[var(--ov-text-muted)]">{r.category}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
