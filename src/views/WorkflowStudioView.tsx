import { useRef, useState } from 'react';
import {
  Play,
  Square,
  Save,
  Plus,
  Trash2,
  Link2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  GitBranch,
  ShieldCheck,
  X,
} from 'lucide-react';
import { DEPARTMENTS, DEPARTMENT_MAP } from '../shared/departments';
import type {
  WorkflowEdge,
  WorkflowNode,
  WorkflowRecord,
  WorkflowValidationResponse,
} from '../shared/types';
import { postJson, streamSse } from '../lib/api';
import { deleteWorkflow, logActivity, saveWorkflow } from '../lib/firestoreStore';
import { MarkdownView } from '../components/MarkdownView';

const DEFAULT_NODES: WorkflowNode[] = [
  { id: 'n_trigger', type: 'trigger', label: 'Mission Input', x: 60, y: 160, status: 'idle' },
  {
    id: 'n_research',
    type: 'agent',
    label: 'Research Brief',
    departmentId: 'research',
    instruction: 'Conduct focused background research and summarize verified findings.',
    x: 290,
    y: 80,
    status: 'idle',
  },
  {
    id: 'n_biz',
    type: 'agent',
    label: 'Strategic Synthesis',
    departmentId: 'business',
    instruction: 'Convert research into a SWOT analysis and strategic recommendations.',
    x: 540,
    y: 160,
    status: 'idle',
  },
  { id: 'n_out', type: 'output', label: 'Final Deliverable', x: 780, y: 160, status: 'idle' },
];

const DEFAULT_EDGES: WorkflowEdge[] = [
  { id: 'e1', source: 'n_trigger', target: 'n_research' },
  { id: 'e2', source: 'n_research', target: 'n_biz' },
  { id: 'e3', source: 'n_biz', target: 'n_out' },
];

export function WorkflowStudioView({
  uid,
  workspaceId,
  workflows,
  modeTitle = 'Workflow Studio',
  onRefreshData,
  onNotify,
}: {
  uid: string;
  workspaceId: string;
  workflows: WorkflowRecord[];
  modeTitle?: string;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [selectedWfId, setSelectedWfId] = useState<string | null>(null);
  const [name, setName] = useState('Research-to-Strategy Pipeline');
  const [description, setDescription] = useState(
    'Automated multi-agent chain turning an executive topic into a researched strategic brief.'
  );
  const [triggerType, setTriggerType] = useState<'manual' | 'schedule' | 'webhook' | 'event'>('manual');
  const [scheduleLabel, setScheduleLabel] = useState('');
  const [nodes, setNodes] = useState<WorkflowNode[]>(DEFAULT_NODES);
  const [edges, setEdges] = useState<WorkflowEdge[]>(DEFAULT_EDGES);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('n_research');
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [inputContext, setInputContext] = useState(
    'Evaluate the opportunity for launching an enterprise AI compliance assistant in Europe in 2026.'
  );
  const [running, setRunning] = useState(false);
  const [validating, setValidating] = useState(false);
  const [validation, setValidation] = useState<WorkflowValidationResponse | null>(null);
  const [saving, setSaving] = useState(false);
  const [logs, setLogs] = useState<Array<{ msg: string; level: string; ts: string }>>([]);
  const [finalOutput, setFinalOutput] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  const loadWorkflow = (wf: WorkflowRecord) => {
    setSelectedWfId(wf.id);
    setName(wf.name);
    setDescription(wf.description || '');
    setTriggerType(wf.triggerType || 'manual');
    setScheduleLabel(wf.scheduleLabel || '');
    setNodes(wf.nodes.map((n) => ({ ...n, status: 'idle' })));
    setEdges(wf.edges);
    setSelectedNodeId(wf.nodes[0]?.id || null);
    setFinalOutput(wf.lastRunSummary || '');
    setLogs([]);
  };

  const addNode = (type: WorkflowNode['type']) => {
    const id = `n_${Date.now().toString(36)}`;
    const newNode: WorkflowNode = {
      id,
      type,
      label:
        type === 'trigger'
          ? 'Trigger'
          : type === 'condition'
            ? 'Condition Check'
            : type === 'output'
              ? 'Final Output'
              : 'Agent Step',
      departmentId: type === 'agent' ? 'command' : undefined,
      instruction: type === 'agent' ? 'Analyze upstream context and produce actionable output.' : undefined,
      conditionKeyword: type === 'condition' ? '' : undefined,
      x: 160 + (nodes.length % 4) * 140,
      y: 80 + Math.floor(nodes.length / 4) * 130,
      status: 'idle',
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
  };

  const handleNodeClick = (id: string) => {
    if (connectFrom && connectFrom !== id) {
      const exists = edges.some((e) => e.source === connectFrom && e.target === id);
      if (!exists) {
        setEdges((prev) => [...prev, { id: `e_${Date.now()}`, source: connectFrom, target: id }]);
        onNotify('Nodes connected', undefined, 'info');
      }
      setConnectFrom(null);
      return;
    }
    setSelectedNodeId(id);
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(16, Math.min(840, e.clientX - rect.left - 85));
    const y = Math.max(16, Math.min(340, e.clientY - rect.top - 34));
    setNodes((prev) => prev.map((n) => (n.id === draggingId ? { ...n, x, y } : n)));
  };

  const updateSelectedNode = (patch: Partial<WorkflowNode>) => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNodeId ? { ...n, ...patch } : n)));
  };

  const removeSelectedNode = () => {
    if (!selectedNodeId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedNodeId));
    setEdges((prev) => prev.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
    setSelectedNodeId(null);
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      const id = await saveWorkflow(
        uid,
        {
          workspaceId,
          name: name.trim(),
          description: description.trim(),
          triggerType,
          scheduleLabel: scheduleLabel.trim() || undefined,
          nodes,
          edges,
          status: 'active',
          lastRunSummary: finalOutput.slice(0, 9000) || undefined,
        },
        selectedWfId || undefined
      );
      setSelectedWfId(id);
      await onRefreshData();
      onNotify('Workflow saved', name, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    setValidating(true);
    try {
      const res = await postJson<WorkflowValidationResponse>('/api/workflow/validate', {
        nodes,
        edges,
      });
      setValidation(res);
      if (res.valid) {
        onNotify(
          'Graph valid',
          res.warnings.length > 0
            ? `${res.warnings.length} warning(s) noted.`
            : `${res.executionOrder.length} step execution order verified.`,
          'success'
        );
      } else {
        onNotify('Validation issues found', res.errors[0] || 'Check highlighted errors.', 'error');
      }
    } catch (err) {
      onNotify('Validation failed', err instanceof Error ? err.message : 'Unable to validate graph.', 'error');
    } finally {
      setValidating(false);
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    const ts = new Date().toLocaleTimeString([], { hour12: false });
    setLogs((prev) => [...prev, { msg: 'Pipeline cancelled by operator.', level: 'warning', ts }]);
    setNodes((prev) => prev.map((n) => (n.status === 'running' ? { ...n, status: 'idle' } : n)));
    onNotify('Pipeline stopped', 'Execution stream cancelled.', 'info');
  };

  const handleRun = async () => {
    if (nodes.length === 0 || !inputContext.trim()) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setLogs([]);
    setFinalOutput('');
    setNodes((prev) => prev.map((n) => ({ ...n, status: 'idle', lastOutput: undefined })));

    try {
      await streamSse(
        '/api/workflow/run',
        {
          workflowName: name,
          inputContext: inputContext.trim(),
          nodes,
          edges,
        },
        (event, data) => {
          const ts = new Date().toLocaleTimeString([], { hour12: false });
          if (event === 'log') {
            setLogs((prev) => [...prev, { msg: String(data.message || ''), level: String(data.level || 'info'), ts }]);
          } else if (event === 'node_started') {
            const nid = String(data.nodeId);
            setNodes((prev) => prev.map((n) => (n.id === nid ? { ...n, status: 'running' } : n)));
          } else if (event === 'node_completed') {
            const nid = String(data.nodeId);
            setNodes((prev) =>
              prev.map((n) =>
                n.id === nid ? { ...n, status: 'completed', lastOutput: String(data.output || '') } : n
              )
            );
          } else if (event === 'workflow_completed') {
            const out = String(data.finalOutput || '');
            setFinalOutput(out);
            void logActivity(uid, {
              workspaceId,
              actor: 'Workflow Studio',
              departmentId: 'automation',
              action: 'Workflow Completed',
              summary: `Executed "${name}" (${nodes.length} nodes).`,
              status: 'success',
            });
            onNotify('Workflow completed', name, 'success');
          } else if (event === 'workflow_failed') {
            const msg = String(data.error || 'Workflow failed.');
            setLogs((prev) => [...prev, { msg, level: 'error', ts }]);
            onNotify('Workflow failed', msg, 'error');
          }
        },
        controller.signal
      );
      await onRefreshData();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Execution failed.';
      onNotify('Workflow error', msg, 'error');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setRunning(false);
    }
  };

  const removeEdge = (edgeId: string) => {
    setEdges((prev) => prev.filter((e) => e.id !== edgeId));
    setValidation(null);
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteWorkflow(id);
      if (selectedWfId === id) {
        setSelectedWfId(null);
        setName('New Workflow');
        setNodes(DEFAULT_NODES);
        setEdges(DEFAULT_EDGES);
      }
      await onRefreshData();
      onNotify('Workflow deleted', undefined, 'info');
    } catch (err) {
      onNotify('Delete failed', err instanceof Error ? err.message : 'Error.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
            {modeTitle}
          </h1>
          <p className="text-sm text-[var(--ov-text-muted)] mt-1">
            Build, connect, save, and execute multi-agent pipelines with conditional routing and
            live node state inspection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleValidate()}
            disabled={validating || nodes.length === 0}
            className="h-9 px-3.5 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
          >
            {validating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5 text-[var(--ov-accent)]" />}
            Validate Graph
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="h-9 px-4 rounded-xl border border-[var(--ov-border)] text-xs font-medium text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving...' : 'Save Workflow'}
          </button>
          {running && (
            <button
              type="button"
              onClick={handleStop}
              className="h-9 px-3.5 rounded-xl border border-rose-500/45 bg-rose-500/10 text-xs font-medium text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              Stop
            </button>
          )}
          <button
            type="button"
            disabled={running}
            onClick={() => void handleRun()}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-[#22D3EE] to-[#6366F1] text-[#04060B] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-55"
          >
            {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Running...' : 'Run Pipeline'}
          </button>
        </div>
      </div>

      {validation && (
        <div
          className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
            validation.valid
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-semibold">
            <span className="inline-flex items-center gap-1.5">
              {validation.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400" />
              )}
              {validation.valid ? 'Graph structure valid' : 'Graph validation failed'}
              {validation.hasCycle ? ' (Cycle detected)' : ''}
            </span>
            <button
              type="button"
              onClick={() => setValidation(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {validation.errors.map((err, i) => (
            <div key={i} className="text-rose-200">• {err}</div>
          ))}
          {validation.warnings.map((w, i) => (
            <div key={i} className="text-amber-200 inline-flex items-center gap-1.5 mr-4">
              <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
              {w}
            </div>
          ))}
          {validation.valid && validation.executionOrder.length > 0 && (
            <div className="font-mono-tech text-[11px] text-emerald-200/80">
              Order: {validation.executionOrder.map((id) => nodes.find((n) => n.id === id)?.label || id).join(' → ')}
            </div>
          )}
        </div>
      )}

      {/* Metadata + Saved workflows */}
      <div className="ov-panel rounded-2xl p-5 grid md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-4">
          <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">Workflow Name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
          />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">Trigger Mode</label>
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value as typeof triggerType)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
          >
            <option value="manual">Manual Launch</option>
            <option value="schedule">Scheduled Cadence</option>
            <option value="webhook">Webhook Endpoint</option>
            <option value="event">Mission Event</option>
          </select>
        </div>
        <div className="md:col-span-5">
          <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">Add Node</label>
          <div className="flex flex-wrap gap-1.5">
            {(['trigger', 'agent', 'condition', 'output'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => addNode(t)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--ov-border)] text-xs text-[var(--ov-text)] hover:border-[var(--ov-accent)] inline-flex items-center gap-1 capitalize cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="grid xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 ov-panel rounded-3xl overflow-hidden bg-[#060B14]">
          <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center justify-between text-xs text-[#8291A5]">
            <span>Drag nodes to arrange · Click Connect to link edges</span>
            {connectFrom && (
              <button
                type="button"
                onClick={() => setConnectFrom(null)}
                className="text-[#38BDF8] cursor-pointer"
              >
                Click target node (Cancel)
              </button>
            )}
          </div>
          <div
            className="relative h-[420px] overflow-x-auto select-none"
            onPointerMove={handleCanvasMove}
            onPointerUp={() => setDraggingId(null)}
            onPointerLeave={() => setDraggingId(null)}
            style={{
              backgroundImage:
                'radial-gradient(rgba(130,145,165,0.16) 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          >
            <svg className="absolute inset-0 w-[1000px] h-full pointer-events-none">
              {edges.map((edge) => {
                const s = nodes.find((n) => n.id === edge.source);
                const t = nodes.find((n) => n.id === edge.target);
                if (!s || !t) return null;
                const x1 = s.x + 170;
                const y1 = s.y + 34;
                const x2 = t.x;
                const y2 = t.y + 34;
                const midX = (x1 + x2) / 2;
                const active = s.status === 'completed' && t.status === 'running';
                return (
                  <path
                    key={edge.id}
                    d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? '#38BDF8' : 'rgba(56, 189, 248, 0.28)'}
                    strokeWidth={active ? 2.5 : 1.5}
                  />
                );
              })}
            </svg>

            {nodes.map((node) => {
              const dept = node.departmentId ? DEPARTMENT_MAP[node.departmentId] : null;
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onPointerDown={() => setDraggingId(node.id)}
                  onClick={() => handleNodeClick(node.id)}
                  style={{ left: node.x, top: node.y }}
                  className={`absolute w-[170px] rounded-xl p-3 bg-[#0D1622] border transition-shadow cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? 'border-[#38BDF8] shadow-lg shadow-[#38BDF8]/15'
                      : connectFrom === node.id
                        ? 'border-[#438DFF]'
                        : 'border-white/15 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tech uppercase text-[#8291A5]">
                    <span style={{ color: dept?.accentHex || '#38BDF8' }}>{node.type}</span>
                    {node.status === 'running' && <Loader2 className="w-3 h-3 animate-spin text-[#438DFF]" />}
                    {node.status === 'completed' && <CheckCircle2 className="w-3 h-3 text-[#34D399]" />}
                    {node.status === 'failed' && <AlertCircle className="w-3 h-3 text-rose-400" />}
                  </div>
                  <div className="text-xs font-semibold text-[#F4F8FF] truncate mt-1">
                    {node.label}
                  </div>
                  {dept && (
                    <div className="text-[10px] text-[#8291A5] truncate mt-0.5">{dept.shortName}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Node Inspector */}
        <div className="xl:col-span-4 ov-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-[var(--ov-text)] inline-flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[var(--ov-accent)]" />
              Node Configuration
            </h2>
            {selectedNode && (
              <button
                type="button"
                onClick={removeSelectedNode}
                className="p-1.5 text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                title="Delete node"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!selectedNode ? (
            <p className="text-xs text-[var(--ov-text-muted)]">Select a node on the canvas to configure it.</p>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">Label</label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) => updateSelectedNode({ label: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                />
              </div>

              {selectedNode.type === 'agent' && (
                <>
                  <div>
                    <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                      Assigned Department
                    </label>
                    <select
                      value={selectedNode.departmentId || 'command'}
                      onChange={(e) => updateSelectedNode({ departmentId: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                    >
                      {DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.number}. {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                      Step Instruction
                    </label>
                    <textarea
                      rows={3}
                      value={selectedNode.instruction || ''}
                      onChange={(e) => updateSelectedNode({ instruction: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                    />
                  </div>
                </>
              )}

              {selectedNode.type === 'condition' && (
                <div>
                  <label className="block text-[11px] text-[var(--ov-text-muted)] mb-1">
                    Keyword Match Condition
                  </label>
                  <input
                    type="text"
                    value={selectedNode.conditionKeyword || ''}
                    onChange={(e) => updateSelectedNode({ conditionKeyword: e.target.value })}
                    placeholder="e.g. risk"
                    className="w-full px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => setConnectFrom(selectedNode.id)}
                className="w-full h-9 rounded-xl border border-[var(--ov-border)] hover:border-[var(--ov-cyan)] text-xs font-medium text-[var(--ov-text)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5 text-[var(--ov-cyan)]" />
                Connect Outgoing Edge
              </button>

              {(() => {
                const connectedEdges = edges.filter(
                  (e) => e.source === selectedNode.id || e.target === selectedNode.id
                );
                if (connectedEdges.length === 0) return null;
                return (
                  <div className="pt-3 border-t border-[var(--ov-border)] space-y-1.5">
                    <div className="text-[11px] font-medium text-[var(--ov-text-muted)]">
                      Connected Edges ({connectedEdges.length})
                    </div>
                    {connectedEdges.map((edge) => {
                      const isOutgoing = edge.source === selectedNode.id;
                      const peerId = isOutgoing ? edge.target : edge.source;
                      const peer = nodes.find((n) => n.id === peerId);
                      return (
                        <div
                          key={edge.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-[11px]"
                        >
                          <span className="truncate text-[var(--ov-text)]/90">
                            {isOutgoing ? '→ ' : '← '}
                            {peer?.label || peerId}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeEdge(edge.id)}
                            className="text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer shrink-0"
                            title="Delete edge"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {selectedNode.lastOutput && (
                <div className="pt-3 border-t border-[var(--ov-border)] max-h-40 overflow-y-auto ov-scrollbar text-xs text-[var(--ov-text-muted)]">
                  <div className="font-medium text-[var(--ov-text)] mb-1">Last Output</div>
                  {selectedNode.lastOutput.slice(0, 420)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Input Payload & Live Output */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 ov-panel rounded-2xl p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold text-[var(--ov-text)]">
            Pipeline Input Context
          </h2>
          <textarea
            rows={4}
            value={inputContext}
            onChange={(e) => setInputContext(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
          />
          {logs.length > 0 && (
            <div className="space-y-1.5 max-h-48 overflow-y-auto ov-scrollbar font-mono-tech text-[11px]">
              {logs.map((l, i) => (
                <div key={i} className="text-[var(--ov-text-muted)]">
                  <span className="text-[var(--ov-cyan)]">[{l.ts}]</span>{' '}
                  <span className={l.level === 'error' ? 'text-rose-400' : 'text-[var(--ov-text)]/90'}>
                    {l.msg}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 ov-panel rounded-2xl p-5">
          <h2 className="font-display text-sm font-semibold text-[var(--ov-text)] mb-3">
            Pipeline Deliverable Output
          </h2>
          {finalOutput ? (
            <div className="max-h-96 overflow-y-auto ov-scrollbar pr-1">
              <MarkdownView content={finalOutput} />
            </div>
          ) : (
            <p className="text-xs text-[var(--ov-text-muted)] py-10 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
              Run the workflow pipeline to execute connected agent nodes and view synthesized results.
            </p>
          )}
        </div>
      </div>

      {/* Saved Workflows List */}
      <div className="ov-panel rounded-2xl p-6">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)] mb-3">
          Saved Workflows ({workflows.length})
        </h2>
        {workflows.length === 0 ? (
          <p className="text-xs text-[var(--ov-text-muted)]">No saved workflows yet.</p>
        ) : (
          <div className="divide-y divide-[var(--ov-border)]">
            {workflows.map((wf) => (
              <div key={wf.id} className="py-3 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => loadWorkflow(wf)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="text-sm font-medium text-[var(--ov-text)] truncate">{wf.name}</div>
                  <div className="text-xs text-[var(--ov-text-muted)] mt-0.5 capitalize">
                    {wf.triggerType || 'manual'} · {wf.nodes.length} nodes · {wf.edges.length} links
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(wf.id)}
                  className="p-2 text-[var(--ov-text-muted)] hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
