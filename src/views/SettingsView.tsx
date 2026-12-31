import { useState } from 'react';
import { Sun, Moon, Plus, Save, CheckCircle2, AlertCircle, Shield } from 'lucide-react';
import { DEPARTMENTS } from '../shared/departments';
import type {
  ActivityRecord,
  AgentConfigRecord,
  ServerHealthResponse,
  ThemeMode,
  UserProfileRecord,
  WorkspaceRecord,
} from '../shared/types';
import { createWorkspace, formatRelativeTime, updateUserProfile } from '../lib/firestoreStore';

export function SettingsView({
  uid,
  profile,
  workspaces,
  activeWorkspaceId,
  agentConfigs,
  activities = [],
  health,
  theme,
  onSetTheme,
  onSwitchWorkspace,
  onToggleAgent,
  onRefreshData,
  onNotify,
}: {
  uid: string;
  profile: UserProfileRecord | null;
  workspaces: WorkspaceRecord[];
  activeWorkspaceId: string;
  agentConfigs: Record<string, AgentConfigRecord>;
  activities?: ActivityRecord[];
  health: ServerHealthResponse | null;
  theme: ThemeMode;
  onSetTheme: (mode: ThemeMode) => void;
  onSwitchWorkspace: (workspaceId: string) => void;
  onToggleAgent: (deptId: string, enabled: boolean) => Promise<void>;
  onRefreshData: () => Promise<void>;
  onNotify: (title: string, description?: string, type?: 'success' | 'error' | 'info') => void;
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    profile?.notificationsEnabled !== false
  );
  const [reducedMotion, setReducedMotion] = useState(Boolean(profile?.reducedMotion));
  const [savingProfile, setSavingProfile] = useState(false);

  const [newWsName, setNewWsName] = useState('');
  const [newWsDesc, setNewWsDesc] = useState('');
  const [creatingWs, setCreatingWs] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateUserProfile(uid, {
        displayName: displayName.trim() || profile?.displayName || 'Executive User',
        theme,
        notificationsEnabled,
        reducedMotion,
      });
      await onRefreshData();
      onNotify('Preferences saved', undefined, 'success');
    } catch (err) {
      onNotify('Save failed', err instanceof Error ? err.message : 'Error.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateWs = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) return;
    setCreatingWs(true);
    try {
      const ws = await createWorkspace(uid, {
        name: newWsName.trim(),
        description: newWsDesc.trim() || 'ORVENTRA AI workspace',
        accent: 'teal',
      });
      setNewWsName('');
      setNewWsDesc('');
      await onRefreshData();
      onSwitchWorkspace(ws.id);
      onNotify('Workspace created', ws.name, 'success');
    } catch (err) {
      onNotify('Create failed', err instanceof Error ? err.message : 'Error.', 'error');
    } finally {
      setCreatingWs(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[var(--ov-text)]">
          Agent Settings & Preferences
        </h1>
        <p className="text-sm text-[var(--ov-text-muted)] mt-1">
          Manage your profile, workspaces, appearance, AI runtime status, and department toggles.
        </p>
      </div>

      {/* Profile & Appearance */}
      <form onSubmit={saveProfile} className="ov-panel rounded-2xl p-6 space-y-5">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
          Profile & Appearance
        </h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-[var(--ov-text-muted)] mb-1.5">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--ov-text-muted)] mb-1.5">Account Email</label>
            <input
              type="text"
              disabled
              value={profile?.email || 'Verified Google Account'}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-text-muted)]"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--ov-text-muted)] mb-1.5">Access Role</label>
            <div className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-sm text-[var(--ov-accent)] font-mono-tech uppercase inline-flex items-center gap-2">
              <Shield className="w-3.5 h-3.5" />
              {profile?.role || 'operator'}
            </div>
          </div>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ov-text)]">Theme Mode</span>
            <button
              type="button"
              onClick={() => onSetTheme(theme === 'dark' ? 'light' : 'dark')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ov-accent)] cursor-pointer"
            >
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'dark' ? 'Dark' : 'Light'}
            </button>
          </div>
          <label className="p-3.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] flex items-center justify-between cursor-pointer">
            <span className="text-xs font-medium text-[var(--ov-text)]">Notifications</span>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="accent-[#A855F7]"
            />
          </label>
          <label className="p-3.5 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] flex items-center justify-between cursor-pointer">
            <span className="text-xs font-medium text-[var(--ov-text)]">Reduced Motion</span>
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(e) => setReducedMotion(e.target.checked)}
              className="accent-[#A855F7]"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="h-10 px-5 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#7C3AED] text-[#05040A] font-semibold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {savingProfile ? 'Saving...' : 'Save Preferences'}
        </button>
      </form>

      {/* AI Provider Status (NO raw API key input fields) */}
      <div className="ov-panel rounded-2xl p-6 space-y-3">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
          AI Provider & Security
        </h2>
        <div className="flex items-start gap-3 p-4 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)]">
          {health?.geminiConfigured ? (
            <CheckCircle2 className="w-5 h-5 text-[var(--ov-emerald)] shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          )}
          <div className="text-xs leading-relaxed">
            <div className="text-sm font-medium text-[var(--ov-text)]">
              {health?.geminiConfigured
                ? `Gemini Orchestrator Connected (${health.defaultModel})`
                : 'Gemini API Key Required'}
            </div>
            <p className="text-[var(--ov-text-muted)] mt-1">
              API credentials are managed strictly server-side through the platform environment
              secret (`GEMINI_API_KEY`). Open <strong>Settings &gt; Secrets</strong> to view or update
              your attached key.
            </p>
          </div>
        </div>
      </div>

      {/* Workspaces */}
      <div className="ov-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">Workspaces</h2>
        <div className="divide-y divide-[var(--ov-border)]">
          {workspaces.map((ws) => (
            <div key={ws.id} className="py-3 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--ov-text)]">{ws.name}</div>
                <div className="text-xs text-[var(--ov-text-muted)]">{ws.description}</div>
              </div>
              <button
                type="button"
                onClick={() => onSwitchWorkspace(ws.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer border ${
                  ws.id === activeWorkspaceId
                    ? 'border-[var(--ov-accent)] text-[var(--ov-accent)]'
                    : 'border-[var(--ov-border)] text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                }`}
              >
                {ws.id === activeWorkspaceId ? 'Active' : 'Switch'}
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreateWs} className="pt-4 border-t border-[var(--ov-border)] flex flex-wrap gap-2">
          <input
            type="text"
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="New workspace name"
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
          />
          <input
            type="text"
            value={newWsDesc}
            onChange={(e) => setNewWsDesc(e.target.value)}
            placeholder="Description"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)]"
          />
          <button
            type="submit"
            disabled={creatingWs || !newWsName.trim()}
            className="h-9 px-4 rounded-xl border border-[var(--ov-accent)]/50 text-xs font-medium text-[var(--ov-accent)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Workspace
          </button>
        </form>
      </div>

      {/* Department Toggles */}
      <div className="ov-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
          Orchestrator Department Availability
        </h2>
        <div className="grid sm:grid-cols-2 gap-2.5">
          {DEPARTMENTS.map((d) => {
            const enabled = agentConfigs[d.id]?.enabled !== false;
            return (
              <label
                key={d.id}
                className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--ov-bg-secondary)] border border-[var(--ov-border)] cursor-pointer text-xs"
              >
                <span className="text-[var(--ov-text)] truncate">
                  {d.number}. {d.name}
                </span>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => void onToggleAgent(d.id, e.target.checked)}
                  className="accent-[#A855F7] shrink-0"
                />
              </label>
            );
          })}
        </div>
      </div>

      {/* Workspace Audit History */}
      <div className="ov-panel rounded-2xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[var(--ov-text)]">
          Workspace Audit History ({activities.length})
        </h2>
        {activities.length === 0 ? (
          <p className="text-xs text-[var(--ov-text-muted)] py-6 text-center border border-dashed border-[var(--ov-border)] rounded-xl">
            No workspace actions recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto max-h-72 overflow-y-auto ov-scrollbar">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="border-b border-[var(--ov-border)] text-[var(--ov-text-muted)] font-mono-tech text-[10px] uppercase">
                <tr>
                  <th className="py-2 px-3">Actor</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Summary</th>
                  <th className="py-2 px-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {activities.slice(0, 30).map((act) => (
                  <tr key={act.id}>
                    <td className="py-2.5 px-3 text-[var(--ov-accent)] whitespace-nowrap font-medium">
                      {act.actor}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--ov-text)] whitespace-nowrap">
                      {act.action}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--ov-text-muted)] max-w-sm truncate">
                      {act.summary}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tech text-[11px] text-[var(--ov-text-subtle)] whitespace-nowrap">
                      {formatRelativeTime(act.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
