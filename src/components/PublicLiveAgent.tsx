import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import { OrventraHumanoid3D, type RobotLifecycleState } from './OrventraHumanoid3D';
import { OrventraLogo } from './OrventraLogo';
import { ViewportMount } from './ViewportMount';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  error?: boolean;
}

const SUGGESTED_QUESTIONS = [
  'What is ORVENTRA AI?',
  'What AI agents are included?',
  'How does document analysis work?',
  'How do I get started?',
];

const STATE_LABELS: Record<RobotLifecycleState, { label: string; color: string; desc: string }> = {
  idle: { label: 'READY', color: '#22E6FF', desc: 'Online · tracking cursor' },
  listening: { label: 'LISTENING', color: '#38BDF8', desc: 'Receiving your question' },
  thinking: { label: 'THINKING', color: '#A78BFA', desc: 'Reasoning through capabilities' },
  responding: { label: 'RESPONDING', color: '#22E6FF', desc: 'Streaming live response' },
  executing: { label: 'EXECUTING', color: '#2EE5A8', desc: 'Coordinating agent stream' },
  success: { label: 'COMPLETE', color: '#2EE5A8', desc: 'Response delivered' },
  error: { label: 'OFFLINE', color: '#FB7185', desc: 'Connection error — retry' },
};

/**
 * Large, centered square/stage embedded Public Live AI Agent showcase for the landing page.
 * Streams real answers from POST /api/public/assistant with strict public-only isolation.
 */
export function PublicLiveAgent({
  onStateChange,
  onOpenConsole,
}: {
  onStateChange?: (state: RobotLifecycleState) => void;
  onOpenConsole: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello — I am the ORVENTRA AI Live Agent. Ask me about our 15 specialist departments, multi-agent coordination, document analysis, workflows, security safeguards, or how to open your private console.',
    },
  ]);
  const [input, setInput] = useState('');
  const [agentState, setAgentState] = useState<RobotLifecycleState>('idle');
  const [busy, setBusy] = useState(false);
  const [activationSignal, setActivationSignal] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const updateState = (next: RobotLifecycleState) => {
    setAgentState(next);
    onStateChange?.(next);
  };

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || busy) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
    };
    const replyId = `a_${Date.now()}`;
    const placeholder: ChatMessage = {
      id: replyId,
      role: 'assistant',
      content: '',
    };

    const historyPayload = messages
      .filter((m) => !m.error && m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg, placeholder]);
    setInput('');
    setBusy(true);
    setActivationSignal((n) => n + 1);
    updateState('thinking');

    try {
      const res = await fetch('/api/public/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed, history: historyPayload }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.error || `Assistant returned ${res.status}`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming response unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';
      let assembled = '';
      let gotError = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let sep = buffer.indexOf('\n\n');
        while (sep !== -1) {
          const chunk = buffer.slice(0, sep).trim();
          buffer = buffer.slice(sep + 2);
          sep = buffer.indexOf('\n\n');
          if (!chunk) continue;

          let evt = 'message';
          let dataRaw = '';
          for (const line of chunk.split('\n')) {
            if (line.startsWith('event:')) evt = line.slice(6).trim();
            else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
          }
          if (!dataRaw) continue;

          try {
            const payload = JSON.parse(dataRaw) as {
              state?: RobotLifecycleState;
              text?: string;
              message?: string;
              fullText?: string;
            };
            if (evt === 'status' && payload.state) {
              updateState(payload.state);
            } else if (evt === 'token' && payload.text) {
              assembled += payload.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === replyId ? { ...m, content: assembled } : m)),
              );
            } else if (evt === 'done') {
              const finalText = payload.fullText || assembled;
              setMessages((prev) =>
                prev.map((m) => (m.id === replyId ? { ...m, content: finalText } : m)),
              );
              updateState('success');
            } else if (evt === 'error') {
              gotError = true;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === replyId
                    ? {
                        ...m,
                        content: payload.message || 'Unable to reach AI assistant right now.',
                        error: true,
                      }
                    : m,
                ),
              );
              updateState('error');
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }

      window.setTimeout(() => updateState('idle'), gotError ? 2600 : 2200);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      const msg = err instanceof Error ? err.message : 'Unable to connect to the live assistant.';
      setMessages((prev) =>
        prev.map((m) => (m.id === replyId ? { ...m, content: msg, error: true } : m)),
      );
      updateState('error');
      window.setTimeout(() => updateState('idle'), 2600);
    } finally {
      setBusy(false);
    }
  };

  const stateMeta = STATE_LABELS[agentState];

  return (
    <div
      className="relative w-full max-w-[1120px] mx-auto rounded-[32px] ov-hud-frame ov-border-beam border border-[rgba(186,214,255,0.18)] overflow-hidden shadow-[0_38px_120px_-34px_rgba(34,230,255,0.24)]"
      style={{
        background:
          'linear-gradient(145deg, rgba(7,12,24,0.96) 0%, rgba(3,6,14,0.98) 55%, rgba(9,14,28,0.95) 100%)',
      }}
    >
      {/* Top Status Bar */}
      <div className="relative z-10 px-5 sm:px-7 py-4 border-b border-[rgba(186,214,255,0.12)] flex flex-wrap items-center justify-between gap-3 bg-[rgba(4,8,16,0.72)]">
        <div className="flex items-center gap-3 min-w-0">
          <OrventraLogo size={30} showWordmark={false} variant="icon" />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm sm:text-base font-semibold text-[#F2F7FF] truncate">
                ORVENTRA Live Agent
              </span>
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: stateMeta.color, boxShadow: `0 0 10px ${stateMeta.color}` }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono-tech text-[10px] tracking-[0.14em] text-[#8EA3BF]">
              <span style={{ color: stateMeta.color }}>{stateMeta.label}</span>
              <span className="mx-1.5 text-[#4B5E7B]">·</span>
              {stateMeta.desc}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#8EA3BF]">
            <Lock className="w-3.5 h-3.5 text-[#22E6FF]" />
            Public mode · isolated from private workspaces
          </span>
          <button
            type="button"
            onClick={onOpenConsole}
            className="h-9 px-4 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
          >
            <span>Open Console</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Large Square/Stage Split: 3D Robot Stage + Live Streaming Console */}
      <div className="relative z-10 grid lg:grid-cols-12 min-h-[540px] lg:min-h-[600px]">
        {/* Left: Full 3D Humanoid Robot Stage */}
        <div className="lg:col-span-5 relative flex flex-col justify-between p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-[rgba(186,214,255,0.10)] overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 60% at 50% 45%, rgba(34,230,255,0.16) 0%, rgba(124,107,255,0.1) 46%, transparent 76%)',
            }}
          />

          <div className="relative z-10 flex-1 flex items-center justify-center min-h-[280px] sm:min-h-[340px]">
            <ViewportMount
              className="h-[360px] sm:h-[420px] lg:h-[460px] flex items-center justify-center"
              rootMargin="320px 0px"
              fallback={
                <div className="w-full h-full flex items-center justify-center" aria-hidden="true">
                  <div className="w-40 h-40 rounded-full border border-[rgba(34,230,255,0.2)] bg-[radial-gradient(circle,rgba(34,230,255,0.12)_0%,transparent_70%)] animate-pulse" />
                </div>
              }
            >
              <OrventraHumanoid3D
                variant="showcase"
                state={agentState}
                activationSignal={activationSignal}
              />
            </ViewportMount>
          </div>

          <div className="relative z-10 pt-3 border-t border-[rgba(186,214,255,0.10)] grid grid-cols-3 gap-2 text-center">
            {[
              { label: 'Agents', value: '15' },
              { label: 'Streaming', value: 'Live SSE' },
              { label: 'Boundary', value: 'Public' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-[rgba(255,255,255,0.03)] border border-[rgba(186,214,255,0.09)] py-2 px-2"
              >
                <div className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-[#7D90AB]">
                  {item.label}
                </div>
                <div className="font-display text-xs sm:text-sm font-semibold text-[#F2F7FF] mt-0.5 tabular-nums">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Full Live Conversation Panel */}
        <div className="lg:col-span-7 flex flex-col min-h-[420px] lg:min-h-0">
          {/* Messages Scroll Area */}
          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto ov-scrollbar p-5 sm:p-6 space-y-4 max-h-[420px] lg:max-h-[460px]"
          >
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[86%] rounded-2xl px-4 py-3 text-xs sm:text-[13.5px] leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-[#06B6D4]/26 to-[#3B82F6]/26 border border-[#22E6FF]/40 text-[#F2F7FF]'
                      : m.error
                        ? 'bg-[#FB7185]/12 border border-[#FB7185]/35 text-[#FECDD3]'
                        : 'bg-[#0C1424]/94 border border-[rgba(186,214,255,0.13)] text-[#E2E8F0]'
                  }`}
                >
                  {m.content || (
                    <span className="inline-flex items-center gap-1.5 text-[#93A4BD]">
                      <Sparkles className="w-3.5 h-3.5 text-[#22E6FF] animate-pulse" />
                      Thinking...
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Suggested Prompts */}
          <div className="px-5 sm:px-6 pb-3 flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={busy}
                onClick={() => void sendMessage(q)}
                className="text-xs px-3 py-1.5 rounded-full bg-[rgba(255,255,255,0.035)] border border-[rgba(186,214,255,0.15)] text-[#CBD5E1] hover:text-white hover:border-[#22E6FF]/50 hover:bg-[rgba(34,230,255,0.08)] transition-all cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-4 sm:p-5 border-t border-[rgba(186,214,255,0.12)] bg-[rgba(4,8,16,0.85)] flex items-center gap-3"
          >
            <div className="flex-1 h-12 rounded-full bg-[#0A1222] border border-[rgba(186,214,255,0.16)] focus-within:border-[#22E6FF]/60 px-4 flex items-center gap-2.5 transition-colors">
              <MessageSquare className="w-4 h-4 text-[#5C6E8A] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  if (!busy) updateState(e.target.value.trim() ? 'listening' : 'idle');
                }}
                onFocus={() => {
                  if (!busy) updateState('listening');
                }}
                onBlur={() => {
                  if (!busy) updateState('idle');
                }}
                placeholder="Ask anything about ORVENTRA AI..."
                maxLength={1600}
                className="flex-1 bg-transparent text-xs sm:text-sm text-[#F2F7FF] placeholder-[#5C6E8A] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Send message"
              className="h-12 px-5 rounded-full bg-white text-[#050811] hover:bg-[#EAF8FF] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 disabled:opacity-40 cursor-pointer shadow-[0_8px_24px_-10px_rgba(255,255,255,0.45)] transition-colors"
            >
              <span>Send</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
