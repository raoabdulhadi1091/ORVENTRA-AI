import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Gauge,
  GitBranch,
  Globe,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { lazyWithRetry } from './lib/lazyWithRetry';
import { auth, db, googleProvider, handleFirestoreError, OperationType, testFirestoreConnection } from './lib/firebase';
import { getJson } from './lib/api';
import {
  createWorkspace,
  formatRelativeTime,
  getOrCreateUserProfile,
  listActivities,
  listAgentConfigs,
  listKnowledgeDocs,
  listMissions,
  listReports,
  listWorkflows,
  listWorkspaces,
  saveAgentConfig,
  toMillis,
  updateUserProfile,
} from './lib/firestoreStore';
import {
  computeOpsMetrics,
  formatUptime,
} from './lib/agentOpsMetrics';
import type {
  ActivityRecord,
  AgentConfigRecord,
  KnowledgeDocRecord,
  MissionRecord,
  NavSection,
  ReportRecord,
  ServerHealthResponse,
  ServerMetricsResponse,
  ThemeMode,
  UserProfileRecord,
  WorkflowRecord,
  WorkspaceRecord,
} from './shared/types';
import { DEPARTMENT_MAP } from './shared/departments';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BootScreen } from './components/BootScreen';
import { AuthPages } from './components/AuthPages';
import { LandingPage, type PublicRoute } from './views/LandingPage';
import { OnboardingModal } from './components/OnboardingModal';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { OrventraLogo } from './components/OrventraLogo';
import { WorkspaceLiveAgentWidget } from './components/WorkspaceLiveAgentWidget';
import { ToastStack, type ToastItem } from './components/MotionPrimitives';
import { NeuralBackground } from './components/NeuralBackground';
import { AmbientCursor, OV_EASE, OV_SPRING } from './components/MotionSystem';

// Shared dynamic import loaders so sibling views reuse one single network fetch
const loadAgentOpsCore = () => import('./views/AgentOpsCoreViews');
const loadAgentOpsInsights = () => import('./views/AgentOpsInsightsViews');

const OverviewView = lazyWithRetry(() => import('./views/OverviewView').then((m) => ({ default: m.OverviewView })));
const LiveAgentView = lazyWithRetry(() => import('./views/LiveAgentView').then((m) => ({ default: m.LiveAgentView })));
const ApprovalCenterView = lazyWithRetry(() => import('./views/ApprovalCenterView').then((m) => ({ default: m.ApprovalCenterView })));
const CommandCenterView = lazyWithRetry(() => import('./views/CommandCenterView').then((m) => ({ default: m.CommandCenterView })));
const AgentNetworkView = lazyWithRetry(() => import('./views/AgentNetworkView').then((m) => ({ default: m.AgentNetworkView })));
const DepartmentWorkspaceView = lazyWithRetry(() => import('./views/DepartmentWorkspaceView').then((m) => ({ default: m.DepartmentWorkspaceView })));
const DeepResearchView = lazyWithRetry(() => import('./views/DeepResearchView').then((m) => ({ default: m.DeepResearchView })));
const DataIntelligenceView = lazyWithRetry(() => import('./views/DataIntelligenceView').then((m) => ({ default: m.DataIntelligenceView })));
const DocumentIntelligenceView = lazyWithRetry(() => import('./views/DocumentIntelligenceView').then((m) => ({ default: m.DocumentIntelligenceView })));
const WorkflowStudioView = lazyWithRetry(() => import('./views/WorkflowStudioView').then((m) => ({ default: m.WorkflowStudioView })));
const ProjectBuilderView = lazyWithRetry(() => import('./views/ProjectBuilderView').then((m) => ({ default: m.ProjectBuilderView })));
const KnowledgeBaseView = lazyWithRetry(() => import('./views/KnowledgeBaseView').then((m) => ({ default: m.KnowledgeBaseView })));
const MonitoringCenterView = lazyWithRetry(() => import('./views/MonitoringCenterView').then((m) => ({ default: m.MonitoringCenterView })));
const ClusterAnalyticsView = lazyWithRetry(() => import('./views/ClusterAnalyticsView').then((m) => ({ default: m.ClusterAnalyticsView })));
const ReportsView = lazyWithRetry(() => import('./views/ReportsView').then((m) => ({ default: m.ReportsView })));
const SettingsView = lazyWithRetry(() => import('./views/SettingsView').then((m) => ({ default: m.SettingsView })));
const AgentCommunicationView = lazyWithRetry(() => loadAgentOpsCore().then((m) => ({ default: m.AgentCommunicationView })));
const SessionReplayView = lazyWithRetry(() => loadAgentOpsCore().then((m) => ({ default: m.SessionReplayView })));
const AgentPerformanceView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.AgentPerformanceView })));
const ApiConfigurationView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.ApiConfigurationView })));
const ComplianceAuditView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.ComplianceAuditView })));
const CostForecastView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.CostForecastView })));
const CostOptimizerView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.CostOptimizerView })));
const ErrorAnalyticsView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.ErrorAnalyticsView })));
const HallucinationDetectionView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.HallucinationDetectionView })));
const IntegrationsView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.IntegrationsView })));
const ModelProvidersView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.ModelProvidersView })));
const OpenTelemetryView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.OpenTelemetryView })));
const OutcomeMetricsView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.OutcomeMetricsView })));
const ToolAnalyticsView = lazyWithRetry(() => loadAgentOpsInsights().then((m) => ({ default: m.ToolAnalyticsView })));

interface NavEntry {
  section: NavSection;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const SIDEBAR_ITEMS: NavEntry[] = [
  { section: 'overview', label: 'AI Command Center', icon: LayoutDashboard },
  { section: 'live_agent', label: 'Live AI Agent', icon: Bot },
  { section: 'network', label: 'Agent Monitor', icon: Network },
  { section: 'comms', label: 'Agent Communication', icon: MessageSquare },
  { section: 'replay', label: 'Session Replay', icon: History },
  { section: 'workflows', label: 'Task Flows', icon: GitBranch },
  { section: 'research', label: 'Deep Research', icon: Globe },
  { section: 'data', label: 'Data Intelligence', icon: BarChart3 },
  { section: 'documents', label: 'Documents & OCR', icon: FileText },
  { section: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
  { section: 'monitoring', label: 'Monitoring Center', icon: Activity },
  { section: 'errors', label: 'Error Analytics', icon: AlertTriangle },
  { section: 'cost_opt', label: 'Cost Optimizer', icon: DollarSign },
  { section: 'performance', label: 'Agent Performance', icon: Gauge },
  { section: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
  { section: 'settings', label: 'Settings', icon: Settings },
];

// Keep top bar focused and uncluttered so links always fit cleanly without colliding with right-side controls
const TOP_NAV_LINKS: Array<{ section: NavSection; label: string }> = [
  { section: 'overview', label: 'Overview' },
  { section: 'live_agent', label: 'Live Agent' },
  { section: 'command', label: 'Mission' },
  { section: 'approvals', label: 'Approvals' },
];

function getInitialPublicRoute(): PublicRoute {
  const p = window.location.pathname;
  if (p === '/login' || p === '/signup' || p === '/forgot-password') return p;
  return '/';
}

function OrventraApp() {
  const [bootDone, setBootDone] = useState(false);
  const [health, setHealth] = useState<ServerHealthResponse | null>(null);
  const [healthErr, setHealthErr] = useState<string | null>(null);
  const [dbState, setDbState] = useState<'checking' | 'connected' | 'offline' | 'restricted'>(
    'checking'
  );

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceRecord[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>('');
  const [missions, setMissions] = useState<MissionRecord[]>([]);
  const [agentConfigs, setAgentConfigs] = useState<Record<string, AgentConfigRecord>>({});
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocRecord[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [serverMetrics, setServerMetrics] = useState<ServerMetricsResponse | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [publicRoute, setPublicRoute] = useState<PublicRoute>(getInitialPublicRoute);
  const [viewingPublicSite, setViewingPublicSite] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);
  const [section, setSection] = useState<NavSection>('overview');
  const [activeDeptId, setActiveDeptId] = useState<string>('command');
  const [initialMissionId, setInitialMissionId] = useState<string | null>(null);

  // Layout Controls
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Live streaming active agent highlight state
  const [liveActiveDeptIds, setLiveActiveDeptIds] = useState<string[]>([]);

  const navigatePublic = useCallback((route: PublicRoute) => {
    setPublicRoute(route);
    if (window.location.pathname !== route) {
      window.history.pushState({}, '', route);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setPublicRoute(getInitialPublicRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const notify = useCallback(
    (title: string, description?: string, type: ToastItem['type'] = 'info') => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as ServerHealthResponse;
      setHealth(data);
      setHealthErr(null);
    } catch (err) {
      setHealthErr(err instanceof Error ? err.message : 'Server unreachable');
    }
  }, []);

  const refreshServerMetrics = useCallback(async () => {
    if (!auth.currentUser?.emailVerified) return;
    try {
      const data = await getJson<ServerMetricsResponse>('/api/metrics/server');
      setServerMetrics(data);
    } catch {
      // Metrics endpoint is auth-protected; leave previous snapshot untouched on transient failure.
    }
  }, []);

  useEffect(() => {
    let active = true;
    const safetyTimer = window.setTimeout(() => {
      if (active) setBootDone(true);
    }, 4000);
    const boot = async () => {
      await Promise.all([
        refreshHealth(),
        testFirestoreConnection().then((s) => {
          if (active) setDbState(s);
        }),
      ]);
      if (active) {
        window.clearTimeout(safetyTimer);
        setBootDone(true);
      }
    };
    void boot();
    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
    };
  }, [refreshHealth]);

  const loadUserData = useCallback(async (uid: string) => {
    const [wsList, mList, cfgList, wfList, kList, rList, aList] = await Promise.all([
      listWorkspaces(uid),
      listMissions(uid),
      listAgentConfigs(uid),
      listWorkflows(uid),
      listKnowledgeDocs(uid),
      listReports(uid),
      listActivities(uid),
    ]);
    setWorkspaces(wsList);
    setMissions(mList);
    const cfgMap: Record<string, AgentConfigRecord> = {};
    for (const c of cfgList) cfgMap[c.departmentId] = c;
    setAgentConfigs(cfgMap);
    setWorkflows(wfList);
    setKnowledgeDocs(kList);
    setReports(rList);
    setActivities(aList);
    return wsList;
  }, []);

  useEffect(() => {
    const authSafetyTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 4000);
    const unsub = onAuthStateChanged(auth, async (u) => {
      window.clearTimeout(authSafetyTimer);
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setProfile(null);
        setWorkspaces([]);
        setMissions([]);
        setWorkflows([]);
        setKnowledgeDocs([]);
        setReports([]);
        setActivities([]);
        setAgentConfigs({});
        setServerMetrics(null);
        return;
      }
      if (!u.emailVerified) {
        return;
      }
      setViewingPublicSite(false);
      try {
        const prof = await getOrCreateUserProfile(u);
        setProfile(prof);
        setTheme(prof.theme || 'dark');
        const wsList = await loadUserData(u.uid);
        void refreshServerMetrics();
        if (wsList.length === 0) {
          setNeedsOnboarding(true);
        } else {
          setNeedsOnboarding(false);
          const preferred =
            prof.activeWorkspaceId && wsList.some((w) => w.id === prof.activeWorkspaceId)
              ? prof.activeWorkspaceId
              : wsList[0].id;
          setActiveWorkspaceId(preferred);
        }
      } catch (err) {
        console.error('Initialization failed:', err);
        notify('Workspace load error', 'Please retry or check permissions.', 'error');
      }
    });
    return () => {
      window.clearTimeout(authSafetyTimer);
      unsub();
    };
  }, [loadUserData, notify, refreshServerMetrics]);

  // Real-time Firestore sync for missions and activities
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    const missionsQ = query(collection(db, 'missions'), where('ownerId', '==', user.uid), limit(60));
    const unsubMissions = onSnapshot(
      missionsQ,
      (snap) => {
        const next = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MissionRecord, 'id'>) }))
          .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
        setMissions(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'missions');
        } catch {
          // Error already logged cleanly
        }
      }
    );

    const activitiesQ = query(collection(db, 'activities'), where('ownerId', '==', user.uid), limit(40));
    const unsubActivities = onSnapshot(
      activitiesQ,
      (snap) => {
        const next = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityRecord, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        setActivities(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'activities');
        } catch {
          // Error already logged cleanly
        }
      }
    );

    return () => {
      unsubMissions();
      unsubActivities();
    };
  }, [user]);

  useEffect(() => {
    if (!user?.emailVerified) return;
    if (section === 'errors' || section === 'api_config' || section === 'monitoring') {
      void refreshServerMetrics();
    }
  }, [section, user, refreshServerMetrics]);

  const handleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in cancelled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleOnboarding = async (
    name: string,
    description: string,
    accent: 'teal' | 'cyan' | 'emerald'
  ) => {
    if (!user) return;
    const ws = await createWorkspace(user.uid, { name, description, accent });
    await updateUserProfile(user.uid, { activeWorkspaceId: ws.id, onboardingComplete: true });
    setActiveWorkspaceId(ws.id);
    setNeedsOnboarding(false);
    await loadUserData(user.uid);
    notify('Organization ready', `Welcome to ${ws.name}.`, 'success');
  };

  const handleRefreshData = useCallback(async () => {
    if (!user) return;
    await loadUserData(user.uid);
  }, [user, loadUserData]);

  const handleToggleAgent = async (deptId: string, enabled: boolean) => {
    if (!user) return;
    const current = agentConfigs[deptId];
    try {
      const saved = await saveAgentConfig(user.uid, {
        departmentId: deptId,
        enabled,
        customInstructions: current?.customInstructions || '',
        outputStyle: current?.outputStyle || 'executive',
      });
      setAgentConfigs((prev) => ({ ...prev, [deptId]: saved }));
      notify(
        `${DEPARTMENT_MAP[deptId]?.shortName || deptId} ${enabled ? 'enabled' : 'disabled'}`,
        undefined,
        'info'
      );
    } catch (err) {
      console.error('Failed to update agent configuration:', err);
      notify(
        'Agent update failed',
        err instanceof Error ? err.message : 'Unable to update agent status.',
        'error'
      );
    }
  };

  const handleSetTheme = (next: ThemeMode) => {
    setTheme(next);
    if (user) void updateUserProfile(user.uid, { theme: next });
  };

  const handleSwitchWorkspace = (wsId: string) => {
    setActiveWorkspaceId(wsId);
    if (user) void updateUserProfile(user.uid, { activeWorkspaceId: wsId });
    notify('Workspace switched', undefined, 'info');
  };

  const navigate = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const openDepartment = (deptId: string) => {
    setActiveDeptId(deptId);
    setSection('department');
    setMobileMenuOpen(false);
  };

  const openMission = (missionId: string) => {
    setInitialMissionId(missionId);
    setSection('command');
    setMobileMenuOpen(false);
  };

  const scopeRecord = useCallback(
    (wsId?: string) => {
      if (!activeWorkspaceId || workspaces.length <= 1) return true;
      return !wsId || wsId === 'default' || wsId === activeWorkspaceId;
    },
    [activeWorkspaceId, workspaces.length]
  );

  const wsMissions = useMemo(() => missions.filter((m) => scopeRecord(m.workspaceId)), [missions, scopeRecord]);
  const wsWorkflows = useMemo(() => workflows.filter((w) => scopeRecord(w.workspaceId)), [workflows, scopeRecord]);
  const wsKnowledgeDocs = useMemo(() => knowledgeDocs.filter((k) => scopeRecord(k.workspaceId)), [knowledgeDocs, scopeRecord]);
  const wsReports = useMemo(() => reports.filter((r) => scopeRecord(r.workspaceId)), [reports, scopeRecord]);
  const wsActivities = useMemo(() => activities.filter((a) => scopeRecord(a.workspaceId)), [activities, scopeRecord]);

  const opsMetrics = useMemo(
    () =>
      computeOpsMetrics({
        missions: wsMissions,
        reports: wsReports,
        workflows: wsWorkflows,
        agentConfigs,
      }),
    [wsMissions, wsReports, wsWorkflows, agentConfigs]
  );

  if (!bootDone || !authReady) {
    return <BootScreen health={health} dbState={dbState} error={healthErr} />;
  }

  if (!user || viewingPublicSite) {
    if (!user && (publicRoute === '/login' || publicRoute === '/signup' || publicRoute === '/forgot-password')) {
      return (
        <AuthPages
          mode={publicRoute}
          onNavigate={navigatePublic}
          onGoogleSignIn={handleSignIn}
          signingIn={signingIn}
          googleError={authError}
          health={health}
        />
      );
    }
    return (
      <LandingPage
        health={health}
        isAuthenticated={Boolean(user)}
        onNavigateAuth={(r) => {
          setViewingPublicSite(false);
          navigatePublic(r);
        }}
        onEnterWorkspace={() => {
          setViewingPublicSite(false);
          if (window.location.pathname !== '/') window.history.pushState({}, '', '/');
        }}
      />
    );
  }

  if (!user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#010104] text-[#F4F1F8] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl ov-glass-panel p-8 text-center space-y-5">
          <div className="flex justify-center">
            <OrventraLogo size={42} showWordmark={false} />
          </div>
          <h1 className="font-display text-xl font-semibold">Verify your email</h1>
          <p className="text-sm text-[#9E90A8] leading-relaxed">
            We sent a verification link to <span className="text-[#F0EBEB] font-medium">{user.email}</span>.
            Firestore security rules require a verified email before opening your workspace.
          </p>
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={async () => {
                await user.reload();
                if (auth.currentUser?.emailVerified) {
                  window.location.reload();
                } else {
                  notify('Not verified yet', 'Click the link in your email inbox, then retry.', 'info');
                }
              }}
              className="w-full h-11 rounded-xl ov-accent-btn text-sm font-semibold cursor-pointer"
            >
              I&apos;ve verified — Continue
            </button>
            <button
              type="button"
              disabled={resendingVerify}
              onClick={async () => {
                setResendingVerify(true);
                try {
                  await sendEmailVerification(user);
                  notify('Email sent', 'Check your inbox for the verification link.', 'success');
                } catch (err) {
                  notify('Send failed', err instanceof Error ? err.message : 'Please wait and retry.', 'error');
                } finally {
                  setResendingVerify(false);
                }
              }}
              className="w-full h-10 rounded-xl bg-[#030208] border border-[rgba(255,255,255,0.14)] text-xs font-medium text-[#C7BCB6] hover:text-white cursor-pointer disabled:opacity-50"
            >
              {resendingVerify ? 'Sending...' : 'Resend verification email'}
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="text-xs text-[#6F627A] hover:text-[#E67D84] cursor-pointer pt-1"
            >
              Sign out
            </button>
          </div>
        </div>
        <ToastStack
          toasts={toasts}
          onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
        />
      </div>
    );
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) || workspaces[0];
  const enabledAgentCount = Object.keys(DEPARTMENT_MAP).filter(
    (id) => agentConfigs[id]?.enabled !== false
  ).length;

  const renderSidebarContent = (expanded: boolean) => (
    <div className="flex flex-col h-full bg-[var(--ov-bg-secondary)]">
      <div
        className={`h-12 flex items-center shrink-0 border-b border-[var(--ov-border)] ${
          expanded ? 'px-4 justify-between' : 'justify-center px-2'
        }`}
      >
        {expanded && (
          <span className="text-[11px] font-medium tracking-[0.12em] text-[var(--ov-text-subtle)] uppercase">
            Navigation
          </span>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="hidden lg:inline-flex p-1.5 rounded-md text-[var(--ov-text-subtle)] hover:text-[var(--ov-text)] hover:bg-[var(--ov-surface-elevated)] transition-colors cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {expanded ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-[var(--ov-text-muted)] cursor-pointer"
          aria-label="Close menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Sidebar navigation" className="flex-1 overflow-y-auto ov-scrollbar py-3 px-2.5 space-y-1">
        {expanded && (
          <div className="md:hidden pb-2 mb-2 border-b border-[var(--ov-border)] space-y-1">
            <div className="px-3 pb-1 text-[10px] font-medium tracking-[0.12em] text-[var(--ov-text-subtle)] uppercase">
              Quick Access
            </div>
            {TOP_NAV_LINKS.map((link) => {
              const active = section === link.section;
              return (
                <button
                  key={`drawer_${link.section}`}
                  type="button"
                  onClick={() => navigate(link.section)}
                  className={`w-full flex items-center px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[var(--ov-accent)] bg-[var(--ov-accent)]/12'
                      : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:bg-[var(--ov-surface-elevated)]/70'
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </div>
        )}
        {SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = section === item.section;
          return (
            <button
              key={item.section}
              type="button"
              onClick={() => navigate(item.section)}
              title={expanded ? undefined : item.label}
              className={`group relative w-full flex items-center rounded-lg transition-colors duration-200 cursor-pointer ${
                expanded ? 'gap-2.5 px-3 py-2 justify-start' : 'h-9 justify-center'
              } ${
                active
                  ? 'text-[var(--ov-text)]'
                  : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] hover:bg-[var(--ov-surface-elevated)]/70'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={expanded ? 'sidebarActivePillExpanded' : 'sidebarActivePillCompact'}
                  transition={OV_SPRING}
                  className="absolute inset-0 rounded-lg bg-[var(--ov-accent)]/12 border border-[var(--ov-border-strong)] shadow-[0_0_20px_-10px_rgba(124,58,237,0.55)]"
                />
              )}
              <Icon
                className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                  active ? 'text-[var(--ov-accent)]' : ''
                }`}
              />
              {expanded && (
                <span className="relative z-10 text-[13px] font-medium truncate whitespace-nowrap transition-transform duration-200 group-hover:translate-x-0.5">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Workspace Selector & Sign out */}
      <div className="border-t border-[var(--ov-border)] p-3 space-y-2 shrink-0">
        {expanded && (
          <div className="flex items-center justify-between text-[11px] text-[var(--ov-text-subtle)] tabular-nums px-1">
            <span className="truncate">{enabledAgentCount}/15 agents active</span>
            <span className="font-mono-tech">{formatUptime(health?.uptimeSeconds)}</span>
          </div>
        )}
        <div className={`flex items-center ${expanded ? 'gap-2' : 'flex-col gap-2'}`}>
          {expanded && workspaces.length > 0 && (
            <select
              value={activeWorkspaceId}
              onChange={(e) => handleSwitchWorkspace(e.target.value)}
              aria-label="Select workspace"
              className="flex-1 min-w-0 h-8 px-2.5 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] text-xs text-[var(--ov-text)] focus:outline-none focus:border-[var(--ov-accent)]"
            >
              {workspaces.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => void signOut(auth)}
            title="Sign out"
            aria-label="Sign out"
            className="h-8 w-8 rounded-lg border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text-subtle)] hover:text-[var(--ov-danger)] hover:border-[var(--ov-danger)]/40 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden bg-[var(--ov-bg)] text-[var(--ov-text)] flex flex-col ov-ambient relative">
      <AmbientCursor isDark={theme === 'dark'} />
      <NeuralBackground enabled isDark={theme === 'dark'} intensity="subtle" showGrid={false} showBeams={false} />
      {/* 1. Full-Width Top Navigation Bar */}
      <header className="relative h-14 shrink-0 bg-[var(--ov-glass)] backdrop-blur-xl border-b border-[var(--ov-border)] px-4 sm:px-5 flex items-center justify-between gap-4 z-30 no-print">
        {/* Left: Brand mark + concise top nav links */}
        <div className="flex items-center gap-3 lg:gap-4 xl:gap-6 flex-1 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate('overview')}
              className="flex items-center gap-2.5 cursor-pointer"
            >
              <OrventraLogo size={26} showWordmark={false} />
              <span className="font-display text-[15px] font-semibold tracking-tight text-[var(--ov-text)] whitespace-nowrap">
                Orventra AI
              </span>
            </button>
          </div>

          <nav
            aria-label="Top navigation"
            className="hidden md:flex items-center gap-0.5 lg:gap-1 min-w-0 overflow-hidden py-0.5"
          >
            {TOP_NAV_LINKS.map((link) => {
              const active = section === link.section;
              return (
                <button
                  key={link.section}
                  type="button"
                  onClick={() => navigate(link.section)}
                  className={`relative shrink-0 px-2.5 lg:px-3 py-1.5 rounded-lg text-[12.5px] lg:text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'text-[var(--ov-accent)]'
                      : 'text-[var(--ov-text-muted)] hover:text-[var(--ov-text)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="topNavActivePill"
                      transition={OV_SPRING}
                      className="absolute inset-0 rounded-lg bg-[var(--ov-accent)]/12 border border-[var(--ov-border-strong)]/60"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Utility links, notifications, theme, avatar */}
        <div className="relative z-20 flex items-center gap-1.5 lg:gap-2 shrink-0 pl-2">
          <button
            type="button"
            onClick={() => {
              setViewingPublicSite(true);
              navigatePublic('/');
            }}
            className="hidden sm:inline-flex px-2 lg:px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] transition-colors cursor-pointer whitespace-nowrap"
          >
            Site
          </button>
          <button
            type="button"
            onClick={() => navigate('api_config')}
            className="hidden sm:inline-flex px-2 lg:px-2.5 py-1.5 rounded-lg text-xs font-medium text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] transition-colors cursor-pointer whitespace-nowrap"
          >
            API
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.93 }}
            onClick={() => setSearchOpen(true)}
            className="h-8 w-8 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] hover:border-[var(--ov-border-strong)] transition-colors cursor-pointer"
            aria-label="Global search"
            title="Search (⌘K)"
          >
            <Search className="w-3.5 h-3.5" />
          </motion.button>

          <div className="relative">
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.93 }}
              onClick={() => setNotifOpen((o) => !o)}
              className="h-8 w-8 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] hover:border-[var(--ov-border-strong)] transition-colors cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5" />
            </motion.button>
            <AnimatePresence>
              {notifOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.96 }}
                  transition={{ duration: 0.22, ease: OV_EASE }}
                  style={{ transformOrigin: 'top right' }}
                  className="absolute right-0 mt-2 w-72 rounded-xl bg-[var(--ov-surface)] border border-[var(--ov-border)] p-3.5 z-50 space-y-2 shadow-2xl backdrop-blur-xl"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--ov-text)]">
                    <span>Recent Activity</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[var(--ov-text-muted)] hover:text-[var(--ov-text)] cursor-pointer ov-btn-press"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {wsActivities.length === 0 ? (
                    <p className="text-xs text-[var(--ov-text-muted)] py-3 text-center">No events recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto ov-scrollbar">
                      {wsActivities.slice(0, 6).map((act, i) => (
                        <motion.div
                          key={act.id}
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.22, delay: i * 0.035, ease: OV_EASE }}
                          className="text-xs border-b border-[var(--ov-border)] pb-1.5 last:border-0"
                        >
                          <div className="flex justify-between gap-2 text-[10px]">
                            <span className="text-[var(--ov-accent)] font-medium truncate">{act.actor}</span>
                            <span className="text-[var(--ov-text-subtle)] font-mono-tech">{formatRelativeTime(act.createdAt)}</span>
                          </div>
                          <p className="text-[var(--ov-text-muted)] mt-0.5 line-clamp-2">{act.summary}</p>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => handleSetTheme(theme === 'dark' ? 'light' : 'dark')}
            className="h-8 w-8 rounded-lg bg-[var(--ov-surface-elevated)] border border-[var(--ov-border)] flex items-center justify-center text-[var(--ov-text-muted)] hover:text-[var(--ov-accent)] hover:border-[var(--ov-border-strong)] transition-colors cursor-pointer overflow-hidden"
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to Enterprise Light theme' : 'Switch to Obsidian Royal Dark theme'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ opacity: 0, rotate: -45, scale: 0.7 }}
                animate={{ opacity: 1, rotate: 0, scale: 1 }}
                exit={{ opacity: 0, rotate: 45, scale: 0.7 }}
                transition={{ duration: 0.18, ease: OV_EASE }}
                className="flex items-center justify-center"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <button
            type="button"
            onClick={() => navigate('settings')}
            className="ml-1 shrink-0 cursor-pointer"
            title={profile?.displayName || user.displayName || 'Profile & Settings'}
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[var(--ov-border-strong)]"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[var(--ov-accent)]/15 border border-[var(--ov-border-strong)] text-[var(--ov-accent)] text-xs font-semibold flex items-center justify-center">
                {(user.displayName || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
          </button>
        </div>
      </header>

      {/* Main Body: Fixed Left Sidebar + Workspace */}
      <div className="relative z-10 flex-1 flex min-h-0 overflow-hidden">
        {/* 2. Fixed Left Sidebar */}
        <aside
          className={`hidden lg:flex flex-col shrink-0 bg-[var(--ov-glass)] backdrop-blur-xl border-r border-[var(--ov-border)] transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] no-print ${
            sidebarCollapsed ? 'w-[60px]' : 'w-[228px]'
          }`}
        >
          {renderSidebarContent(!sidebarCollapsed)}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="lg:hidden fixed inset-0 z-50 flex">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileMenuOpen(false)}
                className="fixed inset-0 bg-black/70"
              />
              <motion.aside
                initial={{ x: -240 }}
                animate={{ x: 0 }}
                exit={{ x: -240 }}
                transition={{ duration: 0.14 }}
                className="relative z-10 w-[236px] h-full border-r border-[var(--ov-border)]"
              >
                {renderSidebarContent(true)}
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Scrollable Workspace with Seamless Page Transition */}
        <main className="flex-1 min-w-0 overflow-y-auto ov-scrollbar p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${section}_${activeDeptId}`}
              initial={{ opacity: 0, y: 14, scale: 0.994 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.996 }}
              transition={{ duration: 0.28, ease: OV_EASE }}
              className="will-change-transform"
            >
              <Suspense
                fallback={
                  <div className="space-y-4 py-4">
                    <div className="flex items-center gap-2.5 text-[var(--ov-text-muted)] text-xs font-mono-tech">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--ov-accent)]" />
                      Loading workspace module...
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {[0, 1, 2].map((k) => (
                        <div
                          key={k}
                          className="relative h-28 rounded-2xl ov-glass overflow-hidden ov-shimmer-bar"
                        />
                      ))}
                    </div>
                    <div className="relative h-56 rounded-2xl ov-glass overflow-hidden ov-shimmer-bar" />
                  </div>
                }
              >
                {section === 'overview' && (
                  <OverviewView
                    missions={wsMissions}
                    metrics={opsMetrics}
                    health={health}
                    liveActiveDeptIds={liveActiveDeptIds}
                    userName={profile?.displayName || user.displayName || 'Operator'}
                    onNavigate={navigate}
                    onOpenDepartment={openDepartment}
                    onOpenMission={openMission}
                    onOpenSearch={() => setSearchOpen(true)}
                  />
                )}

                {section === 'live_agent' && (
                  <LiveAgentView
                    workspace={activeWorkspace ?? null}
                    missions={wsMissions}
                    reports={wsReports}
                    agentConfigs={agentConfigs}
                    liveActiveDeptIds={liveActiveDeptIds}
                    onNavigate={navigate}
                    onOpenDepartment={openDepartment}
                    onOpenMission={openMission}
                    onNotify={(msg, tone) => notify(msg, undefined, tone)}
                  />
                )}

                {section === 'command' && (
                  <CommandCenterView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    missions={wsMissions}
                    agentConfigs={agentConfigs}
                    initialMissionId={initialMissionId}
                    onClearInitialMission={() => setInitialMissionId(null)}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                    onOpenDepartment={openDepartment}
                    onLiveActiveDepts={setLiveActiveDeptIds}
                  />
                )}

                {section === 'network' && (
                  <AgentNetworkView
                    missions={wsMissions}
                    agentConfigs={agentConfigs}
                    onOpenDepartment={openDepartment}
                    onToggleEnabled={handleToggleAgent}
                  />
                )}

                {section === 'comms' && (
                  <AgentCommunicationView
                    missions={wsMissions}
                    metrics={opsMetrics}
                    onOpenMission={openMission}
                  />
                )}

                {section === 'replay' && (
                  <SessionReplayView missions={wsMissions} onOpenMission={openMission} />
                )}

                {section === 'errors' && (
                  <ErrorAnalyticsView
                    missions={wsMissions}
                    serverMetrics={serverMetrics}
                    onRefreshServerMetrics={refreshServerMetrics}
                    onOpenMission={openMission}
                  />
                )}

                {section === 'tools' && <ToolAnalyticsView metrics={opsMetrics} />}
                {section === 'cost_opt' && <CostOptimizerView metrics={opsMetrics} />}
                {section === 'cost_forecast' && <CostForecastView metrics={opsMetrics} />}
                {section === 'audit' && (
                  <ComplianceAuditView
                    missions={wsMissions}
                    agentConfigs={agentConfigs}
                    onNotify={notify}
                  />
                )}
                {section === 'performance' && <AgentPerformanceView metrics={opsMetrics} />}
                {section === 'hallucination' && (
                  <HallucinationDetectionView missions={wsMissions} reports={wsReports} />
                )}
                {section === 'otel' && <OpenTelemetryView missions={wsMissions} />}
                {section === 'outcomes' && (
                  <OutcomeMetricsView
                    missions={wsMissions}
                    reports={wsReports}
                    metrics={opsMetrics}
                  />
                )}
                {section === 'integrations' && (
                  <IntegrationsView health={health} dbState={dbState} />
                )}
                {section === 'providers' && <ModelProvidersView health={health} />}
                {section === 'api_config' && (
                  <ApiConfigurationView
                    health={health}
                    serverMetrics={serverMetrics}
                    onRefreshHealth={async () => {
                      await Promise.all([refreshHealth(), refreshServerMetrics()]);
                    }}
                  />
                )}

                {section === 'cluster' && (
                  <ClusterAnalyticsView
                    missions={wsMissions}
                    agentConfigs={agentConfigs}
                    onOpenDepartment={openDepartment}
                  />
                )}

                {section === 'department' && (
                  <DepartmentWorkspaceView
                    departmentId={activeDeptId}
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    reports={wsReports}
                    agentConfig={agentConfigs[activeDeptId]}
                    onBack={() => navigate('network')}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {(section === 'workflows' || section === 'automation') && (
                  <WorkflowStudioView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    workflows={wsWorkflows}
                    modeTitle={section === 'automation' ? 'Automation Hub' : 'Task Flows'}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'research' && (
                  <DeepResearchView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    reports={wsReports}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'data' && (
                  <DataIntelligenceView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    reports={wsReports}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'documents' && (
                  <DocumentIntelligenceView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    reports={wsReports}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'projects' && (
                  <ProjectBuilderView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'knowledge' && (
                  <KnowledgeBaseView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    docs={wsKnowledgeDocs}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'monitoring' && (
                  <MonitoringCenterView
                    health={health}
                    dbState={dbState}
                    missions={wsMissions}
                    activities={wsActivities}
                    agentConfigs={agentConfigs}
                    serverMetrics={serverMetrics}
                    onRefreshHealth={async () => {
                      await Promise.all([refreshHealth(), refreshServerMetrics()]);
                    }}
                  />
                )}

                {section === 'approvals' && (
                  <ApprovalCenterView
                    uid={user.uid}
                    workspaceId={activeWorkspaceId || 'default'}
                    missions={wsMissions}
                    onOpenMission={openMission}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'reports' && (
                  <ReportsView
                    reports={wsReports}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}

                {section === 'settings' && (
                  <SettingsView
                    uid={user.uid}
                    profile={profile}
                    workspaces={workspaces}
                    activeWorkspaceId={activeWorkspaceId}
                    agentConfigs={agentConfigs}
                    activities={wsActivities}
                    health={health}
                    theme={theme}
                    onSetTheme={handleSetTheme}
                    onSwitchWorkspace={handleSwitchWorkspace}
                    onToggleAgent={handleToggleAgent}
                    onRefreshData={handleRefreshData}
                    onNotify={notify}
                  />
                )}
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {needsOnboarding && (
        <OnboardingModal
          defaultName={user.displayName || 'ORVENTRA'}
          onComplete={handleOnboarding}
        />
      )}

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        missions={wsMissions}
        reports={wsReports}
        onNavigate={navigate}
        onOpenDepartment={openDepartment}
      />

      <WorkspaceLiveAgentWidget
        workspace={activeWorkspace ?? null}
        missions={wsMissions}
        reports={wsReports}
        agentConfigs={agentConfigs}
        onNavigate={navigate}
        onOpenDepartment={openDepartment}
        onNotify={(msg, tone) => notify(msg, undefined, tone)}
        hidden={section === 'live_agent'}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <OrventraApp />
    </ErrorBoundary>
  );
}
