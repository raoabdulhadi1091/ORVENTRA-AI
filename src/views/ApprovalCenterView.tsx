import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DEPARTMENT_MAP } from '../shared/departments';
import type { MissionRecord } from '../shared/types';
import { formatRelativeTime, logActivity, updateMissionRecord } from '../lib/firestoreStore';
import { OV_EASE, SpotlightCard } from '../components/MotionSystem';

export function ApprovalCenterView({
  uid,
  workspaceId,
  missions,
  onOpenMission,
  onRefreshData,
  onNotify,
}: {
  uid: string;
  workspaceId: string;
  missions: MissionRecord[];
  onOpenMission: (missionId: string) => void;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'info' | 'success' | 'error') => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);

  const pending = missions.filter((m) => m.status === 'awaiting_approval');
  const recentDecided = missions
    .filter((m) => m.mode === 'approval' && m.status !== 'awaiting_approval')
    .slice(0, 6);

  const handleReject = async (mission: MissionRecord) => {
    setBusyId(mission.id);
    try {
      await updateMissionRecord(mission.id, {
        status: 'cancelled',
        errorMessage: 'Plan rejected from Approval Center.',
      });
      await logActivity(uid, {
        workspaceId,
        actor: 'Approval Center',
        action: 'Mission rejected',
        summary: `Rejected mission plan: ${mission.title}`,
        status: 'warning',
      });
      await onRefreshData();
      onNotify('Mission rejected', mission.title, 'info');
    } catch (err) {
      onNotify(
        'Action failed',
        err instanceof Error ? err.message : 'Unable to reject mission.',
        'error'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[var(--ov-text)] tracking-tight">
            Approval Center
          </h1>
          <p className="text-sm text-[var(--ov-text-muted)] mt-0.5">
            Review plans paused in Approval mode before specialist agents execute.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-[var(--ov-text-muted)] tabular-nums">
          <ShieldCheck className="w-4 h-4 text-[var(--ov-emerald)]" />
          <span>{pending.length} pending approval</span>
        </div>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-2xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-10 text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 text-[var(--ov-emerald)] mx-auto opacity-85" />
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
            No pending approvals
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)] max-w-md mx-auto">
            Launch a mission in <span className="text-[var(--ov-text)] font-medium">Approval</span>{' '}
            mode inside the Command Center and it will pause here for your review before running.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {pending.map((mission) => (
              <motion.div
                key={mission.id}
                layout
                initial={{ opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, y: -8 }}
                transition={{ duration: 0.28, ease: OV_EASE }}
              >
                <SpotlightCard
                  maxTilt={2.5}
                  glowColor="rgba(251, 191, 36, 0.12)"
                  borderGlow="rgba(251, 191, 36, 0.55)"
                  className="rounded-2xl bg-[var(--ov-surface)] border border-[var(--ov-warning)]/35 p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-2 text-[11px] font-mono-tech text-[var(--ov-warning)] mb-1">
                        <span className="relative flex h-2 w-2">
                          <span className="ov-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[var(--ov-warning)]" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--ov-warning)]" />
                        </span>
                        awaiting_approval · {formatRelativeTime(mission.updatedAt)}
                      </div>
                      <h2 className="font-display text-lg font-semibold text-[var(--ov-text)]">
                        {mission.title}
                      </h2>
                      <p className="text-xs text-[var(--ov-text-muted)] mt-1 leading-relaxed max-w-3xl">
                        {mission.planSummary || mission.objective}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <motion.button
                        type="button"
                        whileHover={{ y: -1, scale: 1.02 }}
                        whileTap={{ scale: 0.96 }}
                        disabled={busyId === mission.id}
                        onClick={() => onOpenMission(mission.id)}
                        className="group h-9 px-4 rounded-lg bg-[var(--ov-emerald)] text-[#04120C] text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_0_22px_-8px_rgba(52,211,153,0.65)] disabled:opacity-55 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Review &amp; Approve
                        <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ y: -1 }}
                        whileTap={{ scale: 0.96 }}
                        disabled={busyId === mission.id}
                        onClick={() => void handleReject(mission)}
                        className="h-9 px-4 rounded-lg bg-[var(--ov-danger)]/12 border border-[var(--ov-danger)]/35 text-[var(--ov-danger)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--ov-danger)]/20 disabled:opacity-55 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </motion.button>
                    </div>
                  </div>

              {(mission.tasks ?? []).length > 0 && (
                <div className="pt-3 border-t border-[var(--ov-border)] grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(mission.tasks ?? []).map((task) => {
                    const dept = DEPARTMENT_MAP[task.departmentId];
                    return (
                      <div
                        key={task.id}
                        className="rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] p-3"
                      >
                        <div className="text-[11px] font-medium text-[var(--ov-accent)] truncate">
                          {dept?.shortName || task.departmentId}
                        </div>
                        <div className="text-xs font-medium text-[var(--ov-text)] mt-0.5 truncate">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-[var(--ov-text-muted)] mt-1 line-clamp-2">
                          {task.description}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
                </SpotlightCard>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {recentDecided.length > 0 && (
        <section className="rounded-2xl bg-[var(--ov-surface)] border border-[var(--ov-border)] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--ov-border)]">
            <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">
              Recent Approval-Mode Missions
            </h2>
          </div>
          <div className="divide-y divide-[var(--ov-border)]">
            {recentDecided.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onOpenMission(m.id)}
                className="w-full px-5 py-3 flex items-center justify-between gap-4 hover:bg-[var(--ov-surface-elevated)] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Clock className="w-4 h-4 text-[var(--ov-text-subtle)] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--ov-text)] truncate">
                      {m.title}
                    </div>
                    <div className="text-[11px] text-[var(--ov-text-subtle)] capitalize">
                      {m.status.replace('_', ' ')} · {formatRelativeTime(m.updatedAt)}
                    </div>
                  </div>
                </div>
                <span className="font-mono-tech text-xs text-[var(--ov-accent)] tabular-nums">
                  {m.progress}%
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
