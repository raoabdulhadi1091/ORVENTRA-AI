import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Paperclip,
  Link2,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Copy,
  Download,
  FileCheck2,
  StopCircle,
  RotateCcw,
  Trash2,
  Plus,
  Pause,
  Play,
  FileText,
} from 'lucide-react';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  AgentConfigRecord,
  AttachmentPayload,
  CitationSource,
  LiveTerminalEntry,
  MissionLog,
  MissionMode,
  MissionPriority,
  MissionRecord,
  MissionTask,
  OutputFormat,
  ResearchDepth,
} from '../shared/types';
import { streamSse } from '../lib/api';
import { readFileAsAttachment } from '../lib/fileUtils';
import { downloadMarkdown, downloadPrintableHtml } from '../lib/exportUtils';
import {
  createMissionRecord,
  createReportRecord,
  deleteMissionRecord,
  formatRelativeTime,
  logActivity,
  updateMissionRecord,
} from '../lib/firestoreStore';
import { IntelligenceCore3D } from '../components/IntelligenceCore3D';
import { DeptIcon } from '../components/DeptIcon';
import { MarkdownView } from '../components/MarkdownView';
import { MagneticButton, OV_SPRING } from '../components/MotionSystem';

const MISSION_PRESETS = [
  {
    label: 'Launch an AI startup',
    objective:
      'Launch an autonomous AI compliance startup targeting Series A fintech teams: conduct market positioning, draft a 12-week product roadmap, propose pricing & unit economics, identify key security risks, and produce a launch brief.',
  },
  {
    label: 'Competitive market brief',
    objective:
      'Research the leading enterprise AI workflow orchestration platforms in 2026, compare capabilities and pricing models, synthesize a SWOT positioning matrix, and recommend a differentiation strategy.',
  },
  {
    label: 'Production MVP blueprint',
    objective:
      'Architect a full-stack B2B analytics SaaS MVP including system requirements, database entities, security hardening checklist, 8-week sprint plan, and verification test strategy.',
  },
];

export function CommandCenterView({
  uid,
  workspaceId,
  missions,
  agentConfigs,
  initialMissionId,
  onClearInitialMission,
  onRefreshData,
  onNotify,
  onOpenDepartment,
  onLiveEvent,
  onLiveActiveDepts,
  onStreamingChange,
}: {
  uid: string;
  workspaceId: string;
  missions: MissionRecord[];
  agentConfigs: Record<string, AgentConfigRecord>;
  initialMissionId: string | null;
  onClearInitialMission: () => void;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
  onOpenDepartment: (deptId: string) => void;
  onLiveEvent?: (entry: LiveTerminalEntry) => void;
  onLiveActiveDepts?: (deptIds: string[]) => void;
  onStreamingChange?: (streaming: boolean) => void;
}) {
  const [objective, setObjective] = useState('');
  const [mode, setMode] = useState<MissionMode>('standard');
  const [priority, setPriority] = useState<MissionPriority>('normal');
  const [researchDepth, setResearchDepth] = useState<ResearchDepth>('standard');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('report');
  const [urlInput, setUrlInput] = useState('');
  const [urls, setUrls] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<AttachmentPayload[]>([]);
  const [showPrefs, setShowPrefs] = useState(false);

  // Live execution state
  const [activeMissionId, setActiveMissionId] = useState<string | null>(null);
  const [missionTitle, setMissionTitle] = useState('');
  const [planSummary, setPlanSummary] = useState('');
  const [status, setStatus] = useState<MissionRecord['status'] | 'idle'>('idle');
  const [progress, setProgress] = useState(0);
  const [tasks, setTasks] = useState<MissionTask[]>([]);
  const [logs, setLogs] = useState<MissionLog[]>([]);
  const [finalReport, setFinalReport] = useState('');
  const [qualityScore, setQualityScore] = useState<number | null>(null);
  const [qualityNotes, setQualityNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savingReport, setSavingReport] = useState(false);
  const [agentSelectMode, setAgentSelectMode] = useState<'auto' | 'manual'>('auto');
  const [selectedDeptIds, setSelectedDeptIds] = useState<string[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const manualActionRef = useRef<'paused' | 'cancelled' | null>(null);
  const activeMissionIdRef = useRef<string | null>(null);
  const latestTasksRef = useRef<MissionTask[]>([]);
  const latestLogsRef = useRef<MissionLog[]>([]);
  const latestProgressRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const finalReportRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    activeMissionIdRef.current = activeMissionId;
  }, [activeMissionId]);
  useEffect(() => {
    latestTasksRef.current = tasks;
  }, [tasks]);
  useEffect(() => {
    latestLogsRef.current = logs;
  }, [logs]);
  useEffect(() => {
    latestProgressRef.current = progress;
  }, [progress]);

  useEffect(() => {
    if (!initialMissionId) return;
    const found = missions.find((m) => m.id === initialMissionId);
    if (found) {
      loadMissionIntoView(found);
    }
    onClearInitialMission();
  }, [initialMissionId, missions]);

  const loadMissionIntoView = (m: MissionRecord) => {
    setActiveMissionId(m.id);
    setMissionTitle(m.title);
    setObjective(m.objective);
    setPlanSummary(m.planSummary || '');
    setStatus(m.status);
    setProgress(m.progress || 0);
    setTasks(m.tasks || []);
    setLogs(m.logs || []);
    setFinalReport(m.finalReport || '');
    setQualityScore(typeof m.qualityScore === 'number' ? m.qualityScore : null);
    setQualityNotes(m.qualityNotes || '');
    setErrorMsg(m.errorMessage || null);
    setMode(m.mode);
    setPriority(m.priority);
    if (m.researchDepth) setResearchDepth(m.researchDepth);
    if (m.outputFormat) setOutputFormat(m.outputFormat);
    setUrls(m.urls || []);
  };

  const addUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      onNotify('Invalid URL', 'Please enter a full URL starting with http:// or https://', 'error');
      return;
    }
    if (!urls.includes(trimmed)) setUrls((prev) => [...prev, trimmed].slice(0, 8));
    setUrlInput('');
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      try {
        const payload = await readFileAsAttachment(file);
        setAttachments((prev) => [...prev, payload].slice(0, 6));
      } catch (err) {
        onNotify('File error', err instanceof Error ? err.message : 'Unable to read file.', 'error');
      }
    }
  };

  const appendLog = (entry: Omit<MissionLog, 'id' | 'timestamp'>, acc: MissionLog[]) => {
    const item: MissionLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString([], { hour12: false }),
      ...entry,
    };
    acc.push(item);
    setLogs([...acc]);
    onLiveEvent?.({
      id: item.id,
      timestamp: item.timestamp,
      severity:
        item.level === 'success'
          ? 'success'
          : item.level === 'warning'
            ? 'warning'
            : item.level === 'error'
              ? 'error'
              : 'info',
      actor: item.actor,
      departmentId: item.departmentId,
      message: item.message,
      taskId: activeMissionIdRef.current?.slice(0, 12),
      source: 'live',
    });
  };

  const runMission = async (approvedPlan?: MissionTask[], existingId?: string) => {
    const trimmed = objective.trim();
    if (trimmed.length < 3) {
      onNotify('Mission objective required', 'Describe what ORVENTRA AI should accomplish.', 'error');
      return;
    }

    const prevController = abortRef.current;
    manualActionRef.current = null;
    if (prevController) {
      abortRef.current = null;
      prevController.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    let currentTitle = approvedPlan ? missionTitle : trimmed.slice(0, 72);
    let currentSummary = approvedPlan ? planSummary : '';
    let localTasks: MissionTask[] = approvedPlan
      ? approvedPlan.map((t) => ({ ...t, status: 'pending' }))
      : [];
    const localLogs: MissionLog[] = approvedPlan
      ? [
          ...latestLogsRef.current,
          {
            id: `log_${Date.now()}_resume`,
            timestamp: new Date().toLocaleTimeString([], { hour12: false }),
            actor: 'Master Orchestrator',
            level: 'info',
            message: 'Resuming mission execution from saved plan.',
          },
        ]
      : [];

    setErrorMsg(null);
    setFinalReport('');
    setQualityScore(null);
    setQualityNotes('');
    const initialProgress = approvedPlan ? Math.max(12, latestProgressRef.current) : 5;
    setProgress(initialProgress);
    latestProgressRef.current = initialProgress;
    setStatus(approvedPlan ? 'running' : 'planning');
    onStreamingChange?.(true);
    onLiveActiveDepts?.(['command']);
    setMissionTitle(currentTitle);
    setTasks(localTasks);
    latestTasksRef.current = localTasks;
    setLogs(localLogs);
    latestLogsRef.current = localLogs;

    let missionId = existingId || '';
    try {
      if (!missionId) {
        missionId = await createMissionRecord(uid, {
          workspaceId,
          title: currentTitle,
          objective: trimmed,
          mode,
          priority,
          researchDepth,
          outputFormat,
          status: approvedPlan ? 'running' : 'planning',
          progress: initialProgress,
          urls,
          attachmentNames: attachments.map((a) => a.name),
          tasks: localTasks,
          logs: localLogs,
        });
        activeMissionIdRef.current = missionId;
        setActiveMissionId(missionId);
      } else {
        activeMissionIdRef.current = missionId;
        await updateMissionRecord(missionId, {
          status: 'running',
          progress: initialProgress,
          errorMessage: '',
        });
      }

      if (controller.signal.aborted || abortRef.current !== controller) {
        const endStatus = manualActionRef.current;
        if (missionId && endStatus) {
          manualActionRef.current = null;
          await updateMissionRecord(missionId, {
            status: endStatus,
            progress: latestProgressRef.current,
            tasks: latestTasksRef.current,
            logs: latestLogsRef.current,
          });
          await onRefreshData();
        }
        return;
      }

      const overrides: Record<
        string,
        { enabled?: boolean; customInstructions?: string; outputStyle?: AgentConfigRecord['outputStyle'] }
      > = {};
      for (const [k, v] of Object.entries(agentConfigs)) {
        overrides[k] = {
          enabled: v.enabled,
          customInstructions: v.customInstructions,
          outputStyle: v.outputStyle,
        };
      }

      const objectiveWithManualAgents =
        agentSelectMode === 'manual' && selectedDeptIds.length > 0 && !approvedPlan
          ? `${trimmed}\n\n[Prioritize these departments: ${selectedDeptIds.join(', ')}]`
          : trimmed;

      await streamSse(
        '/api/orchestrator/execute',
        {
          objective: objectiveWithManualAgents,
          missionTitle: currentTitle,
          planSummary: currentSummary,
          mode,
          researchDepth,
          outputFormat,
          urls,
          attachments,
          approvedPlan: approvedPlan?.map((t) => ({
            id: t.id,
            title: t.title,
            departmentId: t.departmentId,
            description: t.description,
            dependsOn: t.dependsOn,
          })),
          agentOverrides: overrides,
        },
        (event, data) => {
          if (controller.signal.aborted || abortRef.current !== controller) return;
          if (event === 'status') {
            if (typeof data.status === 'string') setStatus(data.status as MissionRecord['status']);
            if (typeof data.progress === 'number') {
              setProgress(data.progress);
              latestProgressRef.current = data.progress;
            }
          } else if (event === 'log') {
            appendLog(
              {
                actor: String(data.actor || 'Orchestrator'),
                departmentId: typeof data.departmentId === 'string' ? data.departmentId : undefined,
                level: (data.level as MissionLog['level']) || 'info',
                message: String(data.message || ''),
              },
              localLogs
            );
            latestLogsRef.current = [...localLogs];
          } else if (event === 'plan_ready') {
            currentTitle = String(data.missionTitle || currentTitle);
            currentSummary = String(data.planSummary || '');
            localTasks = (data.tasks as MissionTask[]) || [];
            setMissionTitle(currentTitle);
            setPlanSummary(currentSummary);
            setTasks([...localTasks]);
            latestTasksRef.current = [...localTasks];
          } else if (event === 'approval_required') {
            setStatus('awaiting_approval');
            setProgress(20);
            void updateMissionRecord(missionId, {
              title: currentTitle,
              planSummary: currentSummary,
              status: 'awaiting_approval',
              progress: 20,
              tasks: localTasks,
              logs: localLogs,
            });
            onNotify('Approval Required', 'Review the execution plan before launching agents.', 'info');
          } else if (event === 'step_started') {
            const tid = String(data.taskId);
            localTasks = localTasks.map((t) => (t.id === tid ? { ...t, status: 'running' } : t));
            setTasks([...localTasks]);
            latestTasksRef.current = [...localTasks];
            onLiveActiveDepts?.(
              localTasks.filter((t) => t.status === 'running').map((t) => t.departmentId)
            );
            if (typeof data.progress === 'number') {
              setProgress(data.progress);
              latestProgressRef.current = data.progress;
            }
          } else if (event === 'step_completed') {
            const tid = String(data.taskId);
            localTasks = localTasks.map((t) =>
              t.id === tid
                ? {
                    ...t,
                    status: 'completed',
                    output: String(data.output || ''),
                    sources: (data.sources as CitationSource[]) || [],
                    durationMs: typeof data.durationMs === 'number' ? data.durationMs : undefined,
                  }
                : t
            );
            setTasks([...localTasks]);
            latestTasksRef.current = [...localTasks];
            onLiveActiveDepts?.(
              localTasks.filter((t) => t.status === 'running').map((t) => t.departmentId)
            );
            if (typeof data.progress === 'number') {
              setProgress(data.progress);
              latestProgressRef.current = data.progress;
            }
          } else if (event === 'step_failed') {
            const tid = String(data.taskId);
            localTasks = localTasks.map((t) =>
              t.id === tid ? { ...t, status: 'failed', error: String(data.error || '') } : t
            );
            setTasks([...localTasks]);
            latestTasksRef.current = [...localTasks];
            onLiveActiveDepts?.(
              localTasks.filter((t) => t.status === 'running').map((t) => t.departmentId)
            );
          } else if (event === 'mission_completed') {
            const reportText = String(data.finalReport || '');
            const score = typeof data.qualityScore === 'number' ? data.qualityScore : 0;
            const qNotes = String(data.qualityNotes || '');
            const finalTasks = (data.tasks as MissionTask[]) || localTasks;

            setFinalReport(reportText);
            setQualityScore(score);
            setQualityNotes(qNotes);
            setTasks(finalTasks);
            setProgress(100);
            setStatus('completed');

            void updateMissionRecord(missionId, {
              title: currentTitle,
              planSummary: currentSummary,
              status: 'completed',
              progress: 100,
              tasks: finalTasks,
              logs: localLogs,
              finalReport: reportText,
              qualityScore: score,
              qualityNotes: qNotes,
            });
            void logActivity(uid, {
              workspaceId,
              actor: 'Master Orchestrator',
              departmentId: 'command',
              action: 'Mission Completed',
              summary: `Completed "${currentTitle}" with ${finalTasks.length} agent stages (Quality ${score}/100).`,
              status: 'success',
            });
            onNotify('Mission completed', `${currentTitle} · Quality ${score}/100`, 'success');
          } else if (event === 'mission_failed') {
            const msg = String(data.error || 'Mission execution failed.');
            setErrorMsg(msg);
            setStatus('failed');
            void updateMissionRecord(missionId, {
              title: currentTitle,
              status: 'failed',
              tasks: localTasks,
              logs: localLogs,
              errorMessage: msg,
            });
            void logActivity(uid, {
              workspaceId,
              actor: 'Master Orchestrator',
              departmentId: 'command',
              action: 'Mission Failed',
              summary: msg,
              status: 'error',
            });
            onNotify('Mission failed', msg, 'error');
          }
        },
        controller.signal
      );

      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      onStreamingChange?.(false);
      onLiveActiveDepts?.([]);
      if (!controller.signal.aborted) {
        await onRefreshData();
      }
    } catch (err) {
      const isAbort =
        (err as { name?: string })?.name === 'AbortError' || controller.signal.aborted;
      const isCurrent = abortRef.current === controller;
      if (isCurrent) {
        abortRef.current = null;
      }
      onStreamingChange?.(false);
      onLiveActiveDepts?.([]);
      if (isAbort) {
        // Explicit handlePauseMission/handleCancelMission already updated UI and Firestore immediately.
        if (manualActionRef.current) {
          manualActionRef.current = null;
          return;
        }
        if (isCurrent) {
          setStatus('cancelled');
          if (missionId) {
            void updateMissionRecord(missionId, { status: 'cancelled', logs: localLogs });
          }
          onNotify('Mission cancelled', 'Execution stream stopped by user.', 'info');
          await onRefreshData();
        }
        return;
      }
      if (!isCurrent) return;
      const msg = err instanceof Error ? err.message : 'Mission failed to execute.';
      setErrorMsg(msg);
      setStatus('failed');
      if (missionId) {
        void updateMissionRecord(missionId, { status: 'failed', errorMessage: msg });
      }
      onNotify('Execution error', msg, 'error');
      await onRefreshData();
    }
  };

  const stopActiveMission = async (targetStatus: 'paused' | 'cancelled') => {
    manualActionRef.current = targetStatus;
    const controller = abortRef.current;
    abortRef.current = null;
    if (controller) {
      controller.abort();
    }

    const updatedTasks: MissionTask[] = latestTasksRef.current.map((t) =>
      t.status === 'running' ? { ...t, status: 'pending' } : t
    );
    const stopLog: MissionLog = {
      id: `log_${Date.now()}_${targetStatus}`,
      timestamp: new Date().toLocaleTimeString([], { hour12: false }),
      actor: 'User Control',
      level: targetStatus === 'paused' ? 'warning' : 'error',
      message:
        targetStatus === 'paused'
          ? 'Mission paused by user. Click Resume to continue.'
          : 'Mission cancelled by user.',
    };
    const updatedLogs = [...latestLogsRef.current, stopLog];

    latestTasksRef.current = updatedTasks;
    latestLogsRef.current = updatedLogs;
    setTasks(updatedTasks);
    setLogs(updatedLogs);
    setErrorMsg(null);
    setStatus(targetStatus);
    onStreamingChange?.(false);
    onLiveActiveDepts?.([]);
    onLiveEvent?.({
      id: stopLog.id,
      timestamp: stopLog.timestamp,
      severity: targetStatus === 'paused' ? 'warning' : 'error',
      actor: stopLog.actor,
      message: stopLog.message,
      taskId: activeMissionIdRef.current?.slice(0, 12),
      source: 'live',
    });

    const idToUpdate = activeMissionIdRef.current || activeMissionId;
    if (idToUpdate) {
      try {
        await updateMissionRecord(idToUpdate, {
          status: targetStatus,
          progress: latestProgressRef.current,
          tasks: updatedTasks,
          logs: updatedLogs,
        });
      } catch (err) {
        onNotify(
          `Failed to save ${targetStatus} state`,
          err instanceof Error ? err.message : 'Firestore update failed.',
          'error'
        );
      }
    }

    onNotify(
      targetStatus === 'paused' ? 'Mission paused' : 'Mission cancelled',
      targetStatus === 'paused'
        ? 'Click Resume to continue execution.'
        : 'Execution stopped immediately.',
      'info'
    );
    await onRefreshData();
  };

  const handlePauseMission = () => {
    void stopActiveMission('paused');
  };

  const handleCancelMission = () => {
    void stopActiveMission('cancelled');
  };

  const handleSaveReport = async () => {
    if (!finalReport) return;
    setSavingReport(true);
    try {
      const allSources = tasks.flatMap((t) => t.sources || []);
      await createReportRecord(uid, {
        workspaceId,
        missionId: activeMissionId || undefined,
        departmentId: 'command',
        title: missionTitle || 'Mission Deliverable',
        category: 'Mission Mode',
        summary: planSummary || objective.slice(0, 240),
        content: finalReport,
        format: 'markdown',
        sources: allSources.slice(0, 30),
      });
      await onRefreshData();
      onNotify('Saved to Reports', 'Deliverable archived in Reports & Exports.', 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Unable to save report.', 'error');
    } finally {
      setSavingReport(false);
    }
  };

  const handleDeleteMission = async (id: string) => {
    try {
      await deleteMissionRecord(id);
      if (activeMissionId === id) {
        setActiveMissionId(null);
        setStatus('idle');
        setTasks([]);
        setLogs([]);
        setFinalReport('');
        setObjective('');
      }
      await onRefreshData();
      onNotify('Mission removed', undefined, 'info');
    } catch (err) {
      onNotify('Delete failed', err instanceof Error ? err.message : 'Error deleting mission.', 'error');
    }
  };

  const isExecuting = status === 'planning' || status === 'running';

  return (
    <div className="space-y-8">
      {/* Hero Command Input with Live 3D Core */}
      <section className="ov-panel ov-hud-frame ov-border-beam rounded-3xl overflow-hidden">
        <div className="grid lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono-tech tracking-[0.18em] text-[var(--ov-accent)] mb-2 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--ov-accent)]" />
                Master Orchestrator · Mission Mode
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)] tracking-tight">
                What should we accomplish today?
              </h1>
              <p className="text-sm text-[var(--ov-text-muted)] mt-1.5">
                Give ORVENTRA a mission. The Master Orchestrator plans subtasks, delegates across
                15 specialized departments, verifies results, and delivers a unified brief.
              </p>

              {/* Main Command Input */}
              <div className="mt-5">
                <textarea
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  rows={4}
                  placeholder="What would you like ORVENTRA AI to accomplish today?"
                  className="ov-input-glow w-full p-4 rounded-2xl bg-[var(--ov-bg-secondary)]/90 border border-[var(--ov-border)] text-sm text-[var(--ov-text)] placeholder:text-[var(--ov-text-subtle)] focus:outline-none focus:border-[var(--ov-accent)] transition-colors resize-y min-h-[116px]"
                />
              </div>

              {/* Preset chips */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {MISSION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setObjective(preset.objective)}
                    className="px-3 py-1.5 rounded-lg text-xs text-[var(--ov-text-muted)] border border-[var(--ov-border)] hover:border-[var(--ov-accent)]/50 hover:text-[var(--ov-text)] transition-colors cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Attached files & URLs */}
              {(attachments.length > 0 || urls.length > 0) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {attachments.map((file, idx) => (
                    <span
                      key={`${file.name}_${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-text)]"
                    >
                      <Paperclip className="w-3 h-3 text-[var(--ov-cyan)]" />
                      <span className="truncate max-w-[160px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {urls.map((u) => (
                    <span
                      key={u}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-[var(--ov-cyan)]"
                    >
                      <Link2 className="w-3 h-3" />
                      <span className="truncate max-w-[200px]">{u}</span>
                      <button
                        type="button"
                        onClick={() => setUrls((prev) => prev.filter((item) => item !== u))}
                        className="text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* URL Input Row */}
              {showPrefs && (
                <div className="mt-4 pt-4 border-t border-[var(--ov-border)] space-y-4">
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addUrl();
                        }
                      }}
                      placeholder="https://example.com/report (Add reference URL)"
                      className="ov-input-glow flex-1 px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
                    />
                    <button
                      type="button"
                      onClick={addUrl}
                      className="px-3 py-2 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] cursor-pointer inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add URL
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                        Priority
                      </label>
                      <select
                        value={priority}
                        onChange={(e) => setPriority(e.target.value as MissionPriority)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                      >
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                        Research Depth
                      </label>
                      <select
                        value={researchDepth}
                        onChange={(e) => setResearchDepth(e.target.value as ResearchDepth)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                      >
                        <option value="focused">Focused</option>
                        <option value="standard">Standard</option>
                        <option value="exhaustive">Exhaustive</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                        Deliverable Format
                      </label>
                      <select
                        value={outputFormat}
                        onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                        className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                      >
                        <option value="report">Executive Report</option>
                        <option value="brief">Strategic Brief</option>
                        <option value="technical">Technical Spec</option>
                        <option value="roadmap">Execution Roadmap</option>
                      </select>
                    </div>
                  </div>

                  {/* Auto vs Manual Agent Selection */}
                  <div className="space-y-2.5 pt-2 border-t border-[var(--ov-border)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--ov-text-muted)]">Agent Selection</span>
                      <div className="flex items-center p-0.5 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                        {(['auto', 'manual'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setAgentSelectMode(m)}
                            className={`relative px-2.5 py-1 rounded-md text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                              agentSelectMode === m
                                ? 'text-[var(--ov-accent)]'
                                : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                            }`}
                          >
                            {agentSelectMode === m && (
                              <motion.span
                                layoutId="ccAgentSelectPill"
                                transition={OV_SPRING}
                                className="absolute inset-0 rounded-md bg-[var(--ov-surface-elevated)] border border-[var(--ov-border-strong)]"
                              />
                            )}
                            <span className="relative z-10">{m}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    {agentSelectMode === 'manual' && (
                      <div className="flex flex-wrap gap-1.5">
                        {DEPARTMENTS.map((d) => {
                          const picked = selectedDeptIds.includes(d.id);
                          return (
                            <button
                              key={d.id}
                              type="button"
                              onClick={() =>
                                setSelectedDeptIds((prev) =>
                                  picked ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                                )
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer transition-colors ${
                                picked
                                  ? 'bg-[#38BDF8]/14 border-[#38BDF8]/45 text-[var(--ov-accent)]'
                                  : 'bg-[var(--ov-bg-secondary)] border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                              }`}
                            >
                              {d.shortName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Controls Row */}
            <div className="mt-5 pt-4 border-t border-[var(--ov-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.txt,.md,.csv,.xlsx,.xls,.json,image/*"
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5" />
                  Attach Files
                </button>
                <button
                  type="button"
                  onClick={() => setShowPrefs((prev) => !prev)}
                  className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  {showPrefs ? 'Hide Options' : 'URLs & Options'}
                </button>

                <div className="flex items-center p-0.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
                  {(
                    [
                      { id: 'standard', label: 'Standard' },
                      { id: 'deep', label: 'Deep' },
                      { id: 'autonomous', label: 'Autonomous' },
                      { id: 'approval', label: 'Approval' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`relative px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        mode === m.id
                          ? 'text-[var(--ov-accent)]'
                          : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                      }`}
                    >
                      {mode === m.id && (
                        <motion.span
                          layoutId="ccModePill"
                          transition={OV_SPRING}
                          className="absolute inset-0 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border-strong)]"
                        />
                      )}
                      <span className="relative z-10">{m.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isExecuting && (
                  <>
                    <button
                      type="button"
                      onClick={handlePauseMission}
                      className="h-10 px-3.5 rounded-xl border border-[var(--ov-warning)]/45 text-[var(--ov-warning)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--ov-warning)]/10 transition-colors cursor-pointer"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      Pause
                    </button>
                    <button
                      type="button"
                      onClick={handleCancelMission}
                      className="h-10 px-3.5 rounded-xl border border-[var(--ov-danger)]/45 text-[var(--ov-danger)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--ov-danger)]/10 transition-colors cursor-pointer"
                    >
                      <StopCircle className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                  </>
                )}
                {status === 'paused' && (
                  <button
                    type="button"
                    onClick={() =>
                      void runMission(tasks.length > 0 ? tasks : undefined, activeMissionId || undefined)
                    }
                    className="h-10 px-4 rounded-xl border border-[var(--ov-accent)]/45 text-[var(--ov-accent)] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[var(--ov-accent)]/10 transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Resume
                  </button>
                )}
                {finalReport && !isExecuting && (
                  <button
                    type="button"
                    onClick={() => finalReportRef.current?.scrollIntoView({ behavior: 'smooth' })}
                    className="h-10 px-3.5 rounded-xl border border-[var(--ov-border-strong)] text-[var(--ov-text)] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[var(--ov-surface-elevated)] transition-colors cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[var(--ov-accent)]" />
                    View Final Report
                  </button>
                )}
                <MagneticButton strength={0.18}>
                  <button
                    type="button"
                    disabled={isExecuting || !objective.trim()}
                    onClick={() => void runMission()}
                    className="h-10 px-5 rounded-xl ov-accent-btn ov-border-beam font-semibold text-sm inline-flex items-center gap-2 transition-all disabled:opacity-55 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isExecuting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Executing {progress}%
                      </>
                    ) : (
                      <>
                        Launch Mission
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </MagneticButton>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 relative overflow-hidden bg-[#020408] border-t lg:border-t-0 lg:border-l border-[var(--ov-border)] flex flex-col items-center justify-center p-5 min-h-[260px]">
            <div aria-hidden="true" className="ov-scanline" />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, rgba(34,230,255,0.14) 0%, rgba(124,107,255,0.06) 44%, transparent 72%)',
              }}
            />
            <div className="relative z-10 w-full flex items-center justify-between text-[10px] font-mono-tech tracking-[0.18em] text-[#8CA2C4] mb-1">
              <span>CORE // LIVE</span>
              <span className="inline-flex items-center gap-1.5 text-[#22E6FF]">
                <span className={`w-1.5 h-1.5 rounded-full ${isExecuting ? 'bg-[#22E6FF] animate-pulse' : 'bg-[#2EE5A8]'}`} />
                {isExecuting ? 'ACTIVE' : 'STANDBY'}
              </span>
            </div>
            <div className="relative z-10">
              <IntelligenceCore3D active={isExecuting} size="sm" />
            </div>
            <div className="relative z-10 mt-2 text-center">
              <div className="text-xs font-mono-tech text-[#22E6FF] uppercase tracking-wider">
                {status === 'idle' ? 'Ready for Directive' : status.replace('_', ' ')}
              </div>
              <div className="text-[11px] text-[#94A3B8] mt-1 tabular-nums">
                {tasks.length > 0
                  ? `${tasks.filter((t) => t.status === 'completed').length}/${tasks.length} stages complete`
                  : `${DEPARTMENTS.filter((d) => agentConfigs[d.id]?.enabled !== false).length} departments available`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Human Approval Gate */}
      <AnimatePresence>
        {status === 'awaiting_approval' && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="ov-panel ov-hud-frame ov-border-beam rounded-2xl p-6 border-[var(--ov-warning)]/40"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="relative flex h-2.5 w-2.5 mt-2 shrink-0">
                  <span className="ov-pulse-ring absolute inline-flex h-full w-full rounded-full bg-[var(--ov-warning)]" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--ov-warning)]" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-semibold text-[var(--ov-text)]">
                    Approval Required Before Execution
                  </h2>
                  <p className="text-xs text-[var(--ov-text-muted)] mt-1">
                    Review the generated {tasks.length}-step orchestration plan below before running
                    department agents.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelMission}
                  className="h-9 px-4 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-danger)] transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void runMission(tasks, activeMissionId || undefined)}
                  className="h-9 px-5 rounded-xl ov-accent-btn ov-border-beam text-xs font-semibold cursor-pointer"
                >
                  Approve & Execute Plan
                </button>
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Error State */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-medium">Mission Execution Failed</div>
              <p className="text-xs text-rose-200/85 mt-1">{errorMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void runMission(tasks.length > 0 ? tasks : undefined, activeMissionId || undefined)}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-xs font-medium hover:bg-rose-500/30 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      )}

      {/* Live Execution Plan & Logs */}
      {(tasks.length > 0 || logs.length > 0) && (
        <section className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 ov-panel rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
                  {missionTitle || 'Orchestration Execution Plan'}
                </h2>
                {planSummary && (
                  <p className="text-xs text-[var(--ov-text-muted)] mt-1 leading-relaxed">
                    {planSummary}
                  </p>
                )}
              </div>
              <span className="font-mono-tech text-sm font-semibold text-[var(--ov-accent)] shrink-0 tabular-nums">
                {progress}%
              </span>
            </div>

            <div className="h-1.5 rounded-full bg-[var(--ov-bg-secondary)] overflow-hidden">
              <motion.div
                initial={false}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.35 }}
                className="relative h-full ov-shimmer-bar"
                style={{
                  background:
                    'linear-gradient(90deg, #22E6FF 0%, #3B82F6 50%, #7C6BFF 100%)',
                }}
              />
            </div>

            <div className="space-y-3 pt-1">
              {tasks.map((task, idx) => {
                const dept = DEPARTMENT_MAP[task.departmentId] ?? DEPARTMENT_MAP.command;
                return (
                  <div
                    key={task.id}
                    className="p-4 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[var(--ov-surface)] border border-[var(--ov-border)] mt-0.5"
                          style={{ color: dept.accentHex }}
                        >
                          <DeptIcon name={dept.iconName} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-[var(--ov-text-muted)] flex items-center gap-2 flex-wrap">
                            <span>Stage {idx + 1}</span>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() => onOpenDepartment(dept.id)}
                              className="hover:underline cursor-pointer"
                              style={{ color: dept.accentHex }}
                            >
                              {dept.name}
                            </button>
                            {task.dependsOn?.length > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Depends on {task.dependsOn.join(', ')}</span>
                              </>
                            )}
                          </div>
                          <div className="text-sm font-medium text-[var(--ov-text)] mt-0.5">
                            {task.title}
                          </div>
                          <p className="text-xs text-[var(--ov-text-muted)] mt-1">
                            {task.description}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1.5 text-xs">
                        {task.status === 'running' && (
                          <Loader2 className="w-4 h-4 text-[var(--ov-cyan)] animate-spin" />
                        )}
                        {task.status === 'completed' && (
                          <CheckCircle2 className="w-4 h-4 text-[var(--ov-emerald)]" />
                        )}
                        {task.status === 'failed' && (
                          <AlertCircle className="w-4 h-4 text-rose-400" />
                        )}
                        {task.status === 'pending' && (
                          <Clock className="w-4 h-4 text-[var(--ov-text-muted)]" />
                        )}
                        <span className="capitalize text-[var(--ov-text-muted)]">
                          {task.status}
                        </span>
                      </div>
                    </div>

                    {task.output && (
                      <details className="mt-3 pt-3 border-t border-[var(--ov-border)]">
                        <summary className="text-xs font-medium text-[var(--ov-accent)] cursor-pointer select-none">
                          Inspect department output
                          {task.durationMs ? ` (${(task.durationMs / 1000).toFixed(1)}s)` : ''}
                        </summary>
                        <div className="mt-3">
                          <MarkdownView content={task.output} />
                          {task.sources && task.sources.length > 0 && (
                            <div className="mt-3 pt-2 border-t border-[var(--ov-border)] text-xs space-y-1">
                              <div className="text-[var(--ov-text-muted)] font-medium">
                                Verified Sources
                              </div>
                              {task.sources.map((src) => (
                                <a
                                  key={src.url}
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block text-[var(--ov-cyan)] hover:underline truncate"
                                >
                                  {src.title || src.url}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </details>
                    )}
                    {task.error && (
                      <p className="mt-2 text-xs text-rose-400">{task.error}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Event Log */}
          <div className="lg:col-span-5 ov-panel rounded-2xl p-6">
            <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-4">
              Agent Communication Log
            </h2>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto ov-scrollbar pr-1 font-mono-tech text-[11px]">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]"
                >
                  <div className="flex items-center justify-between gap-2 text-[var(--ov-text-muted)]">
                    <span
                      className={
                        entry.level === 'success'
                          ? 'text-[var(--ov-emerald)]'
                          : entry.level === 'error'
                            ? 'text-rose-400'
                            : 'text-[var(--ov-cyan)]'
                      }
                    >
                      {entry.actor}
                    </span>
                    <span>{entry.timestamp}</span>
                  </div>
                  <div className="text-[var(--ov-text)]/90 mt-1 font-sans text-xs leading-relaxed">
                    {entry.message}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Final Synthesized Deliverable */}
      {finalReport && (
        <section ref={finalReportRef} className="ov-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--ov-border)] pb-5">
            <div>
              <p className="text-xs font-mono-tech text-[var(--ov-emerald)] mb-1">
                Verified Final Deliverable
                {qualityScore !== null ? ` · Quality Score ${qualityScore}/100` : ''}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[var(--ov-text)]">
                {missionTitle}
              </h2>
              {qualityNotes && (
                <p className="text-xs text-[var(--ov-text-muted)] mt-1.5 max-w-2xl">
                  {qualityNotes}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveReport()}
                disabled={savingReport}
                className="h-9 px-3.5 rounded-xl bg-[var(--ov-surface-elevated)] border border-[var(--ov-accent)]/40 text-xs font-medium text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                {savingReport ? 'Saving...' : 'Save to Reports'}
              </button>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(finalReport);
                  onNotify('Copied deliverable', 'Markdown copied to clipboard.', 'info');
                }}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                type="button"
                onClick={() => downloadMarkdown(finalReport, missionTitle)}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                .MD
              </button>
              <button
                type="button"
                onClick={() => downloadPrintableHtml(missionTitle, finalReport, 'Mission Mode')}
                className="h-9 px-3 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                HTML / PDF
              </button>
            </div>
          </div>

          <MarkdownView content={finalReport} />
        </section>
      )}

      {/* Saved Mission History */}
      <section className="ov-panel rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
            Mission History
          </h2>
          <span className="text-xs text-[var(--ov-text-muted)] tabular-nums">
            {missions.length} saved
          </span>
        </div>
        {missions.length === 0 ? (
          <p className="text-xs text-[var(--ov-text-muted)] py-6 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
            Completed and in-progress missions will be stored here permanently.
          </p>
        ) : (
          <div className="divide-y divide-[var(--ov-border)]">
            {missions.map((m) => (
              <div
                key={m.id}
                className={`py-3 flex items-center justify-between gap-4 px-2 -mx-2 rounded-lg transition-colors ${
                  activeMissionId === m.id ? 'bg-[var(--ov-surface-elevated)]' : 'hover:bg-[var(--ov-surface-elevated)]/50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => loadMissionIntoView(m)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div className="text-sm font-medium text-[var(--ov-text)] truncate">{m.title}</div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 flex items-center gap-2 flex-wrap">
                    <span className="capitalize">{m.status.replace('_', ' ')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{m.mode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{m.progress}%</span>
                    {typeof m.qualityScore === 'number' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Quality {m.qualityScore}/100</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{formatRelativeTime(m.updatedAt)}</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteMission(m.id)}
                  className="p-2 text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer shrink-0"
                  aria-label="Delete mission"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
