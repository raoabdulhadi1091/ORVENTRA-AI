import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { DEPARTMENTS, DEPARTMENT_MAP } from './src/shared/departments.ts';
import type { AttachmentPayload, MissionTask, WorkflowEdge, WorkflowNode } from './src/shared/types.ts';
import {
  DEFAULT_MODEL,
  formatGeminiError,
  getModelCooldownStatus,
  isGeminiConfigured,
  runGeminiJson,
  runGeminiText,
} from './server/gemini.ts';
import { analyzeDatasetRows } from './server/analytics.ts';
import {
  createRateLimiter,
  requireFirebaseAuth,
  sanitizeUrls,
  securityHeaders,
} from './server/middleware.ts';
import {
  getServerTelemetrySnapshot,
  incrementSseStreams,
  recordRequestTelemetry,
  recordServerError,
} from './server/telemetry.ts';

const PORT = Number(process.env.PORT || 3000);
const STARTED_AT = Date.now();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use(express.json({ limit: '15mb' }));

// Request telemetry timing for API routes
app.use('/api', (req: Request, res: Response, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const route = req.path || '/api';
    if (route === '/health') return;
    recordRequestTelemetry({
      route,
      durationMs: Date.now() - start,
      status: res.statusCode,
      ok: res.statusCode < 400,
    });
  });
  next();
});

const rateLimit = createRateLimiter(60);

function writeSse(res: Response, event: string, data: unknown) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function setupSse(res: Response) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
}

const attachmentSchema = z.object({
  name: z.string().min(1).max(160),
  mimeType: z.string().min(1).max(120),
  textContent: z.string().max(120000).optional(),
  base64Data: z.string().max(10_000_000).optional(),
});

// 1. Health Endpoint (real server checks)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: isGeminiConfigured() ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    geminiConfigured: isGeminiConfigured(),
    defaultModel: DEFAULT_MODEL,
    departmentCount: DEPARTMENTS.length,
    runtime: `Node.js ${process.version}`,
  });
});

app.get('/api/departments', (_req: Request, res: Response) => {
  res.json({ departments: DEPARTMENTS });
});

// 1b. Live Server Telemetry & Runtime Metrics (Auth-protected)
app.get('/api/metrics/server', requireFirebaseAuth, (_req: Request, res: Response) => {
  const snap = getServerTelemetrySnapshot();
  const cooldowns = getModelCooldownStatus();
  res.json({
    uptimeSeconds: Math.floor((Date.now() - STARTED_AT) / 1000),
    defaultModel: DEFAULT_MODEL,
    geminiConfigured: isGeminiConfigured(),
    ...snap,
    ...cooldowns,
  });
});

// 2. Master Orchestrator — Generate Execution Plan
const planSchema = z.object({
  objective: z.string().min(3).max(8000),
  mode: z.enum(['standard', 'deep', 'autonomous', 'approval']).default('standard'),
  researchDepth: z.enum(['focused', 'standard', 'exhaustive']).default('standard'),
  outputFormat: z.enum(['report', 'brief', 'technical', 'roadmap']).default('report'),
  selectedDepartments: z.array(z.string()).max(15).optional(),
  urls: z.array(z.string().max(500)).max(10).optional(),
  attachments: z.array(attachmentSchema).max(6).optional(),
});

interface PlannedTaskJson {
  id: string;
  title: string;
  departmentId: string;
  description: string;
  dependsOn: string[];
}

interface PlanResponseJson {
  missionTitle: string;
  planSummary: string;
  tasks: PlannedTaskJson[];
}

app.post('/api/orchestrator/plan', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = planSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid mission request.', details: parsed.error.flatten() });
  }
  const { objective, mode, researchDepth, outputFormat, selectedDepartments, attachments } =
    parsed.data;
  const urls = sanitizeUrls(parsed.data.urls);

  try {
    const allowedDepts =
      selectedDepartments && selectedDepartments.length > 0
        ? DEPARTMENTS.filter((d) => selectedDepartments.includes(d.id))
        : DEPARTMENTS;

    const deptCatalog = allowedDepts
      .map((d) => `- ${d.id}: ${d.name} (${d.tagline})`)
      .join('\n');

    const taskCountHint =
      mode === 'standard' ? '3 to 4' : mode === 'deep' ? '4 to 6' : '4 to 5';

    const result = await runGeminiJson<PlanResponseJson>({
      systemInstruction:
        'You are the Master Orchestrator of ORVENTRA AI. Decompose executive missions into a clean, non-cyclic DAG of subtasks assigned strictly to available department IDs.',
      prompt: `Mission objective:\n${objective}\n\nMode: ${mode} | Research depth: ${researchDepth} | Output format: ${outputFormat}\nURLs supplied: ${(urls ?? []).join(', ') || 'None'}\nAttachments supplied: ${(attachments ?? []).map((a) => a.name).join(', ') || 'None'}\n\nAvailable departments (ONLY use these exact IDs):\n${deptCatalog}\n\nCreate ${taskCountHint} concrete subtasks. Always assign short IDs like "task_1", "task_2". Make sure dependsOn references only earlier task IDs (no cycles). Always include quality verification ("quality") as the final step if available.`,
      thinkingLevel: 'low',
      schema: {
        type: 'object',
        properties: {
          missionTitle: { type: 'string' },
          planSummary: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                title: { type: 'string' },
                departmentId: { type: 'string' },
                description: { type: 'string' },
                dependsOn: { type: 'array', items: { type: 'string' } },
              },
              required: ['id', 'title', 'departmentId', 'description', 'dependsOn'],
            },
          },
        },
        required: ['missionTitle', 'planSummary', 'tasks'],
      },
    });

    const sanitizedTasks = result.tasks.slice(0, 6).map((t, idx) => ({
      id: t.id || `task_${idx + 1}`,
      title: t.title.slice(0, 120),
      departmentId: DEPARTMENT_MAP[t.departmentId] ? t.departmentId : allowedDepts[0].id,
      description: t.description.slice(0, 600),
      dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn.filter((id) => id !== t.id) : [],
      status: 'pending' as const,
    }));

    return res.json({
      missionTitle: result.missionTitle.slice(0, 120),
      planSummary: result.planSummary.slice(0, 1200),
      tasks: sanitizedTasks,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// 3. Master Orchestrator — Live SSE Execution Stream
const executeSchema = z.object({
  objective: z.string().min(3).max(8000),
  missionTitle: z.string().min(1).max(160).optional(),
  planSummary: z.string().max(4000).optional(),
  mode: z.enum(['standard', 'deep', 'autonomous', 'approval']).default('standard'),
  researchDepth: z.enum(['focused', 'standard', 'exhaustive']).default('standard'),
  outputFormat: z.enum(['report', 'brief', 'technical', 'roadmap']).default('report'),
  urls: z.array(z.string().max(500)).max(10).optional(),
  attachments: z.array(attachmentSchema).max(6).optional(),
  approvedPlan: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        departmentId: z.string(),
        description: z.string(),
        dependsOn: z.array(z.string()),
      })
    )
    .max(8)
    .optional(),
  agentOverrides: z
    .record(
      z.string(),
      z.object({
        enabled: z.boolean().optional(),
        customInstructions: z.string().max(4000).optional(),
        outputStyle: z.enum(['executive', 'detailed', 'technical', 'concise']).optional(),
      })
    )
    .optional(),
});

app.post('/api/orchestrator/execute', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = executeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid mission execution payload.' });
  }

  const {
    objective,
    missionTitle: inputTitle,
    planSummary: inputSummary,
    mode,
    researchDepth,
    outputFormat,
    attachments,
    approvedPlan,
    agentOverrides,
  } = parsed.data;
  const urls = sanitizeUrls(parsed.data.urls);

  setupSse(res);
  const releaseSse = incrementSseStreams();

  let clientClosed = false;
  res.on('close', () => {
    releaseSse();
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  try {
    let missionTitle = inputTitle || objective.slice(0, 72);
    let planSummary = inputSummary || '';
    let tasks: MissionTask[] = [];

    if (approvedPlan && approvedPlan.length > 0) {
      tasks = approvedPlan.map((t) => ({
        ...t,
        departmentId: DEPARTMENT_MAP[t.departmentId] ? t.departmentId : 'command',
        status: 'pending',
      }));
      writeSse(res, 'log', {
        actor: 'Master Orchestrator',
        level: 'info',
        message: `Resuming mission with approved ${tasks.length}-step plan.`,
      });
    } else {
      writeSse(res, 'status', { status: 'planning', progress: 8 });
      writeSse(res, 'log', {
        actor: 'Master Orchestrator',
        departmentId: 'command',
        level: 'info',
        message: 'Analyzing mission objective and mapping department dependencies...',
      });

      const deptCatalog = DEPARTMENTS.filter((d) => agentOverrides?.[d.id]?.enabled !== false)
        .map((d) => `- ${d.id}: ${d.name} (${d.tagline})`)
        .join('\n');

      const taskCount = mode === 'standard' ? '3' : mode === 'deep' ? '4 to 5' : '4';

      const planResult = await runGeminiJson<PlanResponseJson>({
        systemInstruction:
          'You are the Master Orchestrator of ORVENTRA AI. Decompose executive missions into a lean, fast DAG of subtasks using ONLY valid department IDs. Keep tasks independent (empty dependsOn) whenever possible so they execute in parallel.',
        prompt: `Mission objective:\n${objective}\n\nMode: ${mode} | Depth: ${researchDepth} | Output format: ${outputFormat}\nURLs: ${(urls ?? []).join(', ') || 'None'}\nFiles: ${(attachments ?? []).map((a) => a.name).join(', ') || 'None'}\n\nAvailable departments:\n${deptCatalog}\n\nDesign ${taskCount} high-impact subtasks using task IDs task_1, task_2, ... Use dependsOn only when a task genuinely requires another task's output.`,
        thinkingLevel: 'minimal',
        schema: {
          type: 'object',
          properties: {
            missionTitle: { type: 'string' },
            planSummary: { type: 'string' },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  departmentId: { type: 'string' },
                  description: { type: 'string' },
                  dependsOn: { type: 'array', items: { type: 'string' } },
                },
                required: ['id', 'title', 'departmentId', 'description', 'dependsOn'],
              },
            },
          },
          required: ['missionTitle', 'planSummary', 'tasks'],
        },
      });

      missionTitle = planResult.missionTitle.slice(0, 120);
      planSummary = planResult.planSummary.slice(0, 1200);
      tasks = planResult.tasks.slice(0, 5).map((t, idx) => ({
        id: t.id || `task_${idx + 1}`,
        title: t.title.slice(0, 120),
        departmentId: DEPARTMENT_MAP[t.departmentId] ? t.departmentId : 'command',
        description: t.description.slice(0, 600),
        dependsOn: Array.isArray(t.dependsOn) ? t.dependsOn : [],
        status: 'pending',
      }));

      writeSse(res, 'plan_ready', { missionTitle, planSummary, tasks });
      writeSse(res, 'log', {
        actor: 'Master Orchestrator',
        departmentId: 'command',
        level: 'success',
        message: `Execution plan generated with ${tasks.length} department tasks.`,
      });

      if (mode === 'approval') {
        writeSse(res, 'approval_required', { missionTitle, planSummary, tasks });
        res.end();
        return;
      }
    }

    if (clientClosed) {
      res.end();
      return;
    }

    writeSse(res, 'status', { status: 'running', progress: 18 });

    const priorOutputs: Array<{ task: MissionTask; output: string }> = [];
    const totalTasks = tasks.length;
    const completedIds = new Set<string>();
    const pendingTasks = [...tasks];
    let doneCount = 0;

    while (pendingTasks.length > 0 && !clientClosed) {
      // Pick every task whose dependencies are already satisfied so they run in parallel
      const readyIndices: number[] = [];
      for (let i = 0; i < pendingTasks.length; i++) {
        const deps = (pendingTasks[i].dependsOn ?? []).filter((d) =>
          tasks.some((t) => t.id === d)
        );
        if (deps.every((d) => completedIds.has(d))) {
          readyIndices.push(i);
        }
      }
      // Fallback if the plan accidentally contained a cycle
      const wave =
        readyIndices.length > 0
          ? readyIndices.reverse().map((idx) => pendingTasks.splice(idx, 1)[0]).reverse()
          : [pendingTasks.shift()!];

      const upstreamSnapshot = [...priorOutputs];

      await Promise.all(
        wave.map(async (task) => {
          const dept = DEPARTMENT_MAP[task.departmentId] ?? DEPARTMENT_MAP.command;
          const override = agentOverrides?.[dept.id];
          const progressStart = Math.round(18 + (doneCount / Math.max(1, totalTasks)) * 62);

          writeSse(res, 'step_started', {
            taskId: task.id,
            departmentId: dept.id,
            title: task.title,
            progress: progressStart,
          });
          writeSse(res, 'log', {
            actor: dept.name,
            departmentId: dept.id,
            level: 'info',
            message: `Executing "${task.title}"...`,
          });

          const started = Date.now();
          try {
            const contextBlock =
              upstreamSnapshot.length > 0
                ? upstreamSnapshot
                    .map(
                      (p) =>
                        `### Upstream Input from ${DEPARTMENT_MAP[p.task.departmentId]?.name ?? p.task.departmentId} — ${p.task.title}\n${p.output.slice(0, 4500)}`
                    )
                    .join('\n\n')
                : 'No upstream agent outputs yet. You are in the initial parallel wave.';

            const urlLine =
              urls && urls.length > 0 ? `\nReference URLs to analyze: ${urls.join(', ')}` : '';
            const styleInstruction = override?.outputStyle
              ? `Tone and depth: ${override.outputStyle}.`
              : '';
            const customBlock = override?.customInstructions
              ? `\nUser Department Instructions:\n${override.customInstructions}`
              : '';

            const { text, sources, searchFallbackNotice } = await runGeminiText({
              systemInstruction: `${dept.defaultInstructions}\n${styleInstruction}${customBlock}\nReturn crisp, focused, high-signal Markdown with concrete deliverables. Keep sections tight and scannable. Never invent URLs or fake statistics.`,
              prompt: `Overall Mission Objective:\n${objective}\n\nYour Assigned Task (${dept.number}. ${dept.name}):\nTitle: ${task.title}\nScope: ${task.description}${urlLine}\n\nResearch depth: ${researchDepth} | Target deliverable format: ${outputFormat}\n\nUpstream Context:\n${contextBlock}`,
              attachments:
                upstreamSnapshot.length === 0 || dept.acceptsFiles || dept.acceptsImages
                  ? attachments
                  : undefined,
              useSearch: Boolean(dept.usesSearch && researchDepth !== 'focused'),
              useUrlContext: Boolean(dept.usesUrlContext && urls && urls.length > 0),
              thinkingLevel: mode === 'deep' ? 'low' : 'minimal',
            });

            if (searchFallbackNotice) {
              writeSse(res, 'log', {
                actor: dept.name,
                departmentId: dept.id,
                level: 'warning',
                message: searchFallbackNotice,
              });
            }

            const durationMs = Date.now() - started;
            task.status = 'completed';
            task.output = text;
            task.sources = sources;
            task.durationMs = durationMs;
            priorOutputs.push({ task, output: text });
            completedIds.add(task.id);
            doneCount += 1;

            const progressDone = Math.round(18 + (doneCount / Math.max(1, totalTasks)) * 62);
            writeSse(res, 'step_completed', {
              taskId: task.id,
              departmentId: dept.id,
              output: text,
              sources,
              searchFallbackNotice,
              durationMs,
              progress: progressDone,
            });
            writeSse(res, 'log', {
              actor: dept.name,
              departmentId: dept.id,
              level: 'success',
              message: `Completed "${task.title}" in ${(durationMs / 1000).toFixed(1)}s${sources.length > 0 ? ` with ${sources.length} cited sources` : ''}.`,
            });
          } catch (stepErr) {
            const formatted = formatGeminiError(stepErr);
            task.status = 'failed';
            task.error = formatted.message;
            writeSse(res, 'step_failed', {
              taskId: task.id,
              departmentId: dept.id,
              error: formatted.message,
            });
            writeSse(res, 'log', {
              actor: dept.name,
              departmentId: dept.id,
              level: 'error',
              message: `Task "${task.title}" failed: ${formatted.message}`,
            });
            throw stepErr;
          }
        })
      );
    }

    if (clientClosed) {
      res.end();
      return;
    }

    // Final Synthesis & Quality Scoring
    writeSse(res, 'status', { status: 'running', progress: 86 });
    writeSse(res, 'log', {
      actor: 'Quality & Verification',
      departmentId: 'quality',
      level: 'info',
      message: 'Synthesizing final deliverable and evaluating quality rubric...',
    });

    const combinedOutputs = priorOutputs
      .map(
        (p) =>
          `## ${DEPARTMENT_MAP[p.task.departmentId]?.name ?? p.task.departmentId} — ${p.task.title}\n\n${p.output}`
      )
      .join('\n\n---\n\n');

    const { text: finalReport } = await runGeminiText({
      systemInstruction:
        'You are the Executive Editor of ORVENTRA AI. Produce a unified, cohesive, executive-ready final Markdown deliverable synthesizing all department findings. Include an Executive Summary, Key Findings, Actionable Roadmap, Risks & Assumptions, and Next Steps. Preserve real URLs cited by upstream agents without inventing new ones.',
      prompt: `Mission Title: ${missionTitle}\nMission Objective: ${objective}\nOutput Format: ${outputFormat}\n\nDepartment Outputs:\n${combinedOutputs.slice(0, 60000)}`,
      thinkingLevel: 'low',
    });

    const qualityEval = await runGeminiJson<{ score: number; notes: string }>({
      systemInstruction:
        'You are the Chief Quality Officer. Evaluate how completely and coherently the final report fulfills the mission objective. Return an honest score from 0 to 100 and 2 concise verification notes.',
      prompt: `Objective: ${objective}\n\nFinal Report Excerpt:\n${finalReport.slice(0, 12000)}`,
      thinkingLevel: 'minimal',
      schema: {
        type: 'object',
        properties: {
          score: { type: 'number' },
          notes: { type: 'string' },
        },
        required: ['score', 'notes'],
      },
    });

    const clampedScore = Math.max(0, Math.min(100, Math.round(qualityEval.score)));

    writeSse(res, 'mission_completed', {
      missionTitle,
      planSummary,
      finalReport,
      qualityScore: clampedScore,
      qualityNotes: qualityEval.notes.slice(0, 1500),
      tasks,
      progress: 100,
    });
    writeSse(res, 'log', {
      actor: 'Master Orchestrator',
      departmentId: 'command',
      level: 'success',
      message: `Mission complete. Quality score: ${clampedScore}/100.`,
    });
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    recordServerError({
      route: '/api/orchestrator/execute',
      status: formatted.status,
      message: formatted.message,
      actor: 'Orchestrator',
    });
    writeSse(res, 'mission_failed', { error: formatted.message });
    res.end();
  } finally {
    releaseSse();
  }
});

// 4. Run Any Single Department (all 15 departments real!)
const deptRunSchema = z.object({
  departmentId: z.string().min(1).max(64),
  prompt: z.string().min(2).max(10000),
  urls: z.array(z.string().max(500)).max(10).optional(),
  customInstructions: z.string().max(4000).optional(),
  outputStyle: z.enum(['executive', 'detailed', 'technical', 'concise']).optional(),
  useSearch: z.boolean().optional(),
  attachments: z.array(attachmentSchema).max(6).optional(),
});

app.post('/api/department/run', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = deptRunSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid department execution payload.' });
  }
  const { departmentId, prompt, customInstructions, outputStyle, useSearch, attachments } =
    parsed.data;
  const urls = sanitizeUrls(parsed.data.urls);

  const dept = DEPARTMENT_MAP[departmentId];
  if (!dept) {
    return res.status(404).json({ error: `Department "${departmentId}" not found.` });
  }

  try {
    const started = Date.now();
    const urlLine = urls && urls.length > 0 ? `\n\nURLs to inspect:\n${urls.join('\n')}` : '';
    const styleLine = outputStyle ? `\nDesired response style: ${outputStyle}.` : '';
    const customLine = customInstructions ? `\nAdditional custom instructions:\n${customInstructions}` : '';

    const { text, sources, searchFallbackNotice } = await runGeminiText({
      systemInstruction: `${dept.defaultInstructions}${styleLine}${customLine}\nRespond in crisp, structured Markdown. Never fabricate URLs, citations, or fake test data.`,
      prompt: `${prompt}${urlLine}`,
      attachments,
      useSearch: Boolean(useSearch ?? dept.usesSearch),
      useUrlContext: Boolean(dept.usesUrlContext && urls && urls.length > 0),
      thinkingLevel: 'low',
    });

    return res.json({
      departmentId: dept.id,
      departmentName: dept.name,
      output: text,
      sources,
      searchFallbackNotice,
      durationMs: Date.now() - started,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// 5. Deep Research Workspace
const researchSchema = z.object({
  query: z.string().min(3).max(4000),
  urls: z.array(z.string().max(500)).max(10).optional(),
  depth: z.enum(['focused', 'standard', 'exhaustive']).default('standard'),
  useSearch: z.boolean().default(true),
});

app.post('/api/research/run', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = researchSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid research query.' });
  }
  const { query, depth, useSearch } = parsed.data;
  const urls = sanitizeUrls(parsed.data.urls);
  try {
    const started = Date.now();
    const urlBlock = urls && urls.length > 0 ? `\nPriority URLs:\n${urls.join('\n')}` : '';
    const depthGuide =
      depth === 'exhaustive'
        ? 'Provide a thorough multi-section intelligence report with trade-offs, competing viewpoints, open questions, and concrete recommendations.'
        : depth === 'focused'
          ? 'Provide a sharp, concise executive briefing highlighting the most verified core findings.'
          : 'Provide a balanced research memo with Executive Summary, Verified Findings, Conflicting Views / Limitations, and Strategic Takeaways.';

    const { text, sources, searchFallbackNotice } = await runGeminiText({
      systemInstruction:
        'You are the ORVENTRA AI Deep Research engine. Ground every factual claim in search grounding or supplied URLs. Never fabricate source URLs or citations. Explicitly note where independent verification is still needed.',
      prompt: `Research Objective:\n${query}${urlBlock}\n\nInstruction: ${depthGuide}`,
      useSearch,
      useUrlContext: Boolean(urls && urls.length > 0),
      thinkingLevel: depth === 'exhaustive' ? 'medium' : 'low',
    });

    return res.json({
      query,
      depth,
      useSearch,
      report: text,
      sources,
      searchFallbackNotice,
      durationMs: Date.now() - started,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// 6. Data Intelligence — Real Stats + Gemini Insights
const dataSchema = z.object({
  datasetName: z.string().min(1).max(160),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(10000),
  question: z.string().max(2000).optional(),
});

app.post('/api/data/analyze', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = dataSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid dataset payload. Ensure rows are non-empty JSON objects.' });
  }
  const { datasetName, rows, question } = parsed.data;
  try {
    const stats = analyzeDatasetRows(rows);
    let aiInsights = '';
    let aiError: string | undefined;

    if (isGeminiConfigured()) {
      try {
        const sampleRows = rows.slice(0, 8);
        const { text } = await runGeminiText({
          systemInstruction:
            'You are the ORVENTRA AI Data Intelligence Scientist. Base every observation STRICTLY on the computed statistics and sample rows provided. Highlight data cleaning actions, strongest correlations, anomalies to verify, and recommended predictive modeling approaches.',
          prompt: `Dataset: ${datasetName}\nComputed Statistics:\n${JSON.stringify(
            {
              rowCount: stats.rowCount,
              columnCount: stats.columnCount,
              duplicateRows: stats.duplicateRows,
              missingCellsTotal: stats.missingCellsTotal,
              completenessPct: stats.completenessPct,
              columns: stats.columns,
              topCorrelations: stats.correlations.slice(0, 8),
            },
            null,
            2
          )}\n\nSample Rows:\n${JSON.stringify(sampleRows, null, 2).slice(0, 4000)}\n\nUser Question: ${question || 'Provide a thorough statistical audit, key business insights, cleaning recommendations, and predictive modeling suggestions.'}`,
          thinkingLevel: 'low',
        });
        aiInsights = text;
      } catch (err) {
        aiError = formatGeminiError(err).message;
      }
    } else {
      aiError = 'GEMINI_API_KEY is not configured; statistical metrics were computed locally on the server.';
    }

    return res.json({ datasetName, stats, aiInsights, aiError });
  } catch (err) {
    return res.status(400).json({ error: err instanceof Error ? err.message : 'Dataset analysis failed.' });
  }
});

// 6b. Data Intelligence — Real Server-Side Dataset Cleaning
const dataCleanSchema = z.object({
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(10000),
  removeDuplicates: z.boolean().default(true),
  dropEmptyRows: z.boolean().default(true),
  trimStrings: z.boolean().default(true),
  missingStrategy: z.enum(['keep', 'drop', 'fill_mean_mode']).default('fill_mean_mode'),
});

app.post('/api/data/clean', requireFirebaseAuth, rateLimit, (req: Request, res: Response) => {
  const parsed = dataCleanSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid cleaning request payload.' });
  }
  const { rows: rawRows, removeDuplicates, dropEmptyRows, trimStrings, missingStrategy } = parsed.data;
  const originalRowCount = rawRows.length;
  let removedEmptyRows = 0;
  let removedDuplicates = 0;
  let filledMissingCells = 0;

  let working = rawRows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k] = trimStrings && typeof v === 'string' ? v.trim() : v;
    }
    return out;
  });

  if (dropEmptyRows) {
    const before = working.length;
    working = working.filter((row) =>
      Object.values(row).some((v) => v !== null && v !== undefined && String(v).trim() !== '')
    );
    removedEmptyRows = before - working.length;
  }

  const allCols = Array.from(new Set(working.flatMap((r) => Object.keys(r))));
  const isEmpty = (v: unknown) => v === null || v === undefined || String(v).trim() === '';

  if (missingStrategy === 'drop') {
    const before = working.length;
    working = working.filter((row) => allCols.every((c) => !isEmpty(row[c])));
    removedEmptyRows += before - working.length;
  } else if (missingStrategy === 'fill_mean_mode') {
    const fillValues: Record<string, unknown> = {};
    for (const col of allCols) {
      const nonEmpty = working.map((r) => r[col]).filter((v) => !isEmpty(v));
      if (nonEmpty.length === 0) continue;
      const numericVals = nonEmpty
        .map((v) => (typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''))))
        .filter((n) => Number.isFinite(n));
      if (numericVals.length >= nonEmpty.length * 0.8) {
        const mean = numericVals.reduce((a, b) => a + b, 0) / numericVals.length;
        fillValues[col] = Number(mean.toFixed(2));
      } else {
        const freq = new Map<string, number>();
        for (const v of nonEmpty) {
          const s = String(v);
          freq.set(s, (freq.get(s) || 0) + 1);
        }
        const mode = Array.from(freq.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (mode !== undefined) fillValues[col] = mode;
      }
    }
    working = working.map((row) => {
      const next = { ...row };
      for (const col of allCols) {
        if (isEmpty(next[col]) && col in fillValues) {
          next[col] = fillValues[col];
          filledMissingCells += 1;
        }
      }
      return next;
    });
  }

  if (removeDuplicates) {
    const seen = new Set<string>();
    const deduped: Array<Record<string, unknown>> = [];
    for (const row of working) {
      const key = JSON.stringify(allCols.map((c) => row[c] ?? ''));
      if (seen.has(key)) {
        removedDuplicates += 1;
      } else {
        seen.add(key);
        deduped.push(row);
      }
    }
    working = deduped;
  }

  const stats = analyzeDatasetRows(working.length > 0 ? working : [{}]);
  return res.json({
    rows: working,
    removedDuplicates,
    removedEmptyRows,
    filledMissingCells,
    originalRowCount,
    cleanedRowCount: working.length,
    stats,
  });
});

// 7. Document Intelligence & Computer Vision
const docSchema = z.object({
  mode: z.enum(['summarize', 'qa', 'extract', 'compare', 'ocr']).default('summarize'),
  question: z.string().max(4000).optional(),
  attachments: z.array(attachmentSchema).min(1).max(6),
});

app.post('/api/document/analyze', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = docSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please attach at least one valid document or image.' });
  }
  const { mode, question, attachments } = parsed.data;
  try {
    const started = Date.now();
    const modePrompt: Record<string, string> = {
      summarize:
        'Produce an executive summary, key takeaways, important dates/numbers/entities, and potential risks or open questions based strictly on the attached document(s).',
      extract:
        'Extract all structured facts, key-value fields, obligations, financial figures, tables, and action items as clean Markdown tables and lists.',
      compare:
        'Compare the attached documents systematically: shared points, key differences, contradictions, changed terms, and which items need review.',
      ocr: 'Perform accurate verbatim OCR transcription of all visible text in the attached image(s) or document(s), preserving headings, tables, and figures.',
      qa: `Answer the following question using ONLY the attached document(s). Quote relevant excerpts and explicitly say if the answer is not present:\n\n${question || 'What are the core facts in this document?'}`,
    };

    const { text } = await runGeminiText({
      systemInstruction:
        'You are the ORVENTRA AI Document & Vision Intelligence Specialist. Ground every statement in the provided files/images. Never hallucinate missing text or numbers.',
      prompt: modePrompt[mode],
      attachments: attachments as AttachmentPayload[],
      thinkingLevel: 'low',
    });

    return res.json({
      mode,
      output: text,
      durationMs: Date.now() - started,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// 8. Project Builder
const projectSchema = z.object({
  idea: z.string().min(5).max(5000),
  stackPreference: z.string().max(400).optional(),
  timeline: z.string().max(120).optional(),
});

app.post('/api/project/build', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = projectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please describe your project idea.' });
  }
  const { idea, stackPreference, timeline } = parsed.data;
  try {
    const started = Date.now();
    const { text } = await runGeminiText({
      systemInstruction:
        'You are the ORVENTRA AI Principal Software Architect & Program Manager. Output a crisp, production-oriented project blueprint in Markdown containing: 1) Project Scope & Core Requirements, 2) System Architecture & Data Model, 3) Recommended Technology Stack, 4) Phased Roadmap & Task Breakdown Table, 5) Starter Implementation Code Snippet, 6) Test Cases & Security Checklist.',
      prompt: `Project Idea:\n${idea}\n\nPreferred Stack: ${stackPreference || 'Recommend optimal modern stack'}\nTarget Timeline: ${timeline || '8 weeks'}`,
      thinkingLevel: 'medium',
    });
    return res.json({ blueprint: text, durationMs: Date.now() - started });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

// 9. Knowledge Base RAG Semantic Search
const knowledgeQuerySchema = z.object({
  query: z.string().min(2).max(2000),
  documents: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().max(200),
        collectionName: z.string().max(100),
        content: z.string().max(120000),
      })
    )
    .max(50),
});

app.post('/api/knowledge/query', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = knowledgeQuerySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid knowledge query payload.' });
  }
  const { query, documents } = parsed.data;
  if (documents.length === 0) {
    return res.json({
      answer: 'Your knowledge base has no indexed documents yet. Add documents to enable grounded retrieval.',
      matches: [],
    });
  }

  // Real lexical TF scoring to rank top matching passages
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2);

  const scored = documents
    .map((doc) => {
      const hay = `${doc.title}\n${doc.collectionName}\n${doc.content}`.toLowerCase();
      let score = 0;
      for (const term of terms) {
        const regex = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
        const hits = hay.match(regex)?.length ?? 0;
        score += hits;
        if (doc.title.toLowerCase().includes(term)) score += 3;
      }
      return { doc, score };
    })
    .sort((a, b) => b.score - a.score);

  const topDocs = scored.slice(0, 5);
  const matches = topDocs.map((m) => ({
    id: m.doc.id,
    title: m.doc.title,
    collectionName: m.doc.collectionName,
    relevanceHits: m.score,
    excerpt: m.doc.content.slice(0, 260),
  }));

  try {
    const context = topDocs
      .map(
        (m, idx) =>
          `[Source ${idx + 1}: "${m.doc.title}" in ${m.doc.collectionName}]\n${m.doc.content.slice(0, 8000)}`
      )
      .join('\n\n');

    const { text } = await runGeminiText({
      systemInstruction:
        'You are the ORVENTRA AI Knowledge & Memory Assistant. Answer strictly from the provided workspace documents. Cite document titles in brackets like [Source Title]. If the documents do not contain enough information, state that clearly.',
      prompt: `Question: ${query}\n\nRetrieved Workspace Knowledge:\n${context}`,
      thinkingLevel: 'low',
    });

    return res.json({ answer: text, matches });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return res.status(formatted.status).json({ error: formatted.message, matches });
  }
});

// 10. Visual Workflow Studio Execution (SSE)
const workflowRunSchema = z.object({
  workflowName: z.string().min(1).max(160),
  inputContext: z.string().min(1).max(8000),
  nodes: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['trigger', 'agent', 'condition', 'output']),
        label: z.string(),
        departmentId: z.string().optional(),
        instruction: z.string().optional(),
        conditionKeyword: z.string().optional(),
        x: z.number(),
        y: z.number(),
      })
    )
    .min(1)
    .max(30),
  edges: z
    .array(
      z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
        label: z.string().optional(),
      })
    )
    .max(60),
});

// 10a. Visual Workflow Validation
const workflowValidateSchema = z.object({
  nodes: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(['trigger', 'agent', 'condition', 'output']),
        label: z.string(),
        departmentId: z.string().optional(),
      })
    )
    .max(40),
  edges: z
    .array(
      z.object({
        id: z.string(),
        source: z.string(),
        target: z.string(),
      })
    )
    .max(80),
});

app.post('/api/workflow/validate', requireFirebaseAuth, rateLimit, (req: Request, res: Response) => {
  const parsed = workflowValidateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid workflow graph payload.' });
  }
  const { nodes, edges } = parsed.data;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (nodes.length === 0) {
    errors.push('Workflow must contain at least one node.');
  }

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const outDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    inDegree.set(n.id, 0);
    outDegree.set(n.id, 0);
    adj.set(n.id, []);
    if (n.type === 'agent' && n.departmentId && !DEPARTMENT_MAP[n.departmentId]) {
      errors.push(`Agent node "${n.label}" references unknown department "${n.departmentId}".`);
    }
  }

  for (const e of edges) {
    if (!nodeMap.has(e.source) || !nodeMap.has(e.target)) {
      warnings.push(`Edge "${e.id}" connects to a missing node and will be ignored.`);
      continue;
    }
    if (e.source === e.target) {
      errors.push(`Self-loop detected on node "${nodeMap.get(e.source)?.label || e.source}".`);
      continue;
    }
    adj.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
    outDegree.set(e.source, (outDegree.get(e.source) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const order: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    order.push(id);
    for (const next of adj.get(id) ?? []) {
      const nextDeg = (inDegree.get(next) ?? 1) - 1;
      inDegree.set(next, nextDeg);
      if (nextDeg === 0) queue.push(next);
    }
  }

  const hasCycle = order.length < nodes.length;
  if (hasCycle) {
    errors.push('Cycle detected in workflow graph. Remove circular links so nodes execute in order.');
  }
  if (!nodes.some((n) => n.type === 'trigger')) {
    warnings.push('No Trigger node found. Execution will begin from root nodes.');
  }
  if (!nodes.some((n) => n.type === 'output')) {
    warnings.push('No Output node found. Add an Output node to mark the final deliverable.');
  }
  for (const n of nodes) {
    if (nodes.length > 1 && (inDegree.get(n.id) ?? 0) === 0 && (outDegree.get(n.id) ?? 0) === 0) {
      warnings.push(`Node "${n.label}" is disconnected from the graph.`);
    }
  }

  return res.json({
    valid: errors.length === 0,
    hasCycle,
    executionOrder: order,
    errors,
    warnings,
  });
});

app.post('/api/workflow/run', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = workflowRunSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid workflow graph.' });
  }
  const { workflowName, inputContext, nodes, edges } = parsed.data;
  setupSse(res);
  const releaseSse = incrementSseStreams();
  let clientClosed = false;
  res.on('close', () => {
    releaseSse();
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  try {
    // Topological ordering
    const nodeMap = new Map<string, WorkflowNode>(nodes.map((n) => [n.id, n]));
    const inDegree = new Map<string, number>();
    const adj = new Map<string, string[]>();
    for (const n of nodes) {
      inDegree.set(n.id, 0);
      adj.set(n.id, []);
    }
    for (const e of edges as WorkflowEdge[]) {
      if (nodeMap.has(e.source) && nodeMap.has(e.target)) {
        adj.get(e.source)!.push(e.target);
        inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
      }
    }

    const queue: string[] = [];
    for (const [id, deg] of inDegree.entries()) {
      if (deg === 0) queue.push(id);
    }
    const order: WorkflowNode[] = [];
    while (queue.length > 0) {
      const id = queue.shift()!;
      const n = nodeMap.get(id);
      if (n) order.push(n);
      for (const next of adj.get(id) ?? []) {
        const nextDeg = (inDegree.get(next) ?? 1) - 1;
        inDegree.set(next, nextDeg);
        if (nextDeg === 0) queue.push(next);
      }
    }
    if (order.length === 0) {
      throw new Error('Workflow contains no runnable start nodes (check for cycles).');
    }

    writeSse(res, 'log', { message: `Starting workflow "${workflowName}" (${order.length} nodes).`, level: 'info' });
    let currentContext = inputContext;

    for (const node of order) {
      if (clientClosed) {
        writeSse(res, 'log', { message: 'Workflow stopped by client.', level: 'warning' });
        break;
      }
      writeSse(res, 'node_started', { nodeId: node.id, label: node.label });

      if (node.type === 'trigger') {
        writeSse(res, 'node_completed', {
          nodeId: node.id,
          output: `Trigger activated with input payload (${inputContext.length} characters).`,
        });
        continue;
      }

      if (node.type === 'condition') {
        const kw = (node.conditionKeyword || '').trim().toLowerCase();
        const passed = kw ? currentContext.toLowerCase().includes(kw) : true;
        const msg = kw
          ? `Condition "${kw}" evaluated to ${passed ? 'MATCH' : 'NO MATCH'}.`
          : 'Condition check passed (no filter keyword specified).';
        writeSse(res, 'node_completed', { nodeId: node.id, output: msg });
        writeSse(res, 'log', { message: msg, level: passed ? 'success' : 'warning' });
        continue;
      }

      if (node.type === 'output') {
        writeSse(res, 'node_completed', {
          nodeId: node.id,
          output: currentContext,
        });
        writeSse(res, 'log', { message: `Output node "${node.label}" finalized deliverable.`, level: 'success' });
        continue;
      }

      // Agent node
      const dept = DEPARTMENT_MAP[node.departmentId || 'command'] ?? DEPARTMENT_MAP.command;
      const { text, searchFallbackNotice } = await runGeminiText({
        systemInstruction: `${dept.defaultInstructions}\nRespond clearly in concise structured Markdown.`,
        prompt: `Workflow: ${workflowName}\nNode Instruction: ${node.instruction || node.label}\n\nInput Context:\n${currentContext.slice(0, 24000)}`,
        useSearch: Boolean(dept.usesSearch),
        thinkingLevel: 'low',
      });
      if (searchFallbackNotice) {
        writeSse(res, 'log', { message: searchFallbackNotice, level: 'warning' });
      }
      currentContext = text;
      writeSse(res, 'node_completed', { nodeId: node.id, output: text });
      writeSse(res, 'log', { message: `${dept.name} completed node "${node.label}".`, level: 'success' });
    }

    if (!clientClosed) {
      writeSse(res, 'workflow_completed', { finalOutput: currentContext });
    }
    res.end();
  } catch (err) {
    const formatted = formatGeminiError(err);
    recordServerError({
      route: '/api/workflow/run',
      status: formatted.status,
      message: formatted.message,
      actor: 'Workflow Studio',
    });
    writeSse(res, 'workflow_failed', { error: formatted.message });
    res.end();
  } finally {
    releaseSse();
  }
});

// 12. Public Website Live AI Agent (Rate-limited, SSE streamed, ZERO private workspace access)
const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().min(1).max(2000),
});

const publicAssistantSchema = z.object({
  message: z.string().min(1).max(1600),
  history: z.array(chatMessageSchema).max(10).optional(),
});

const publicAssistantRateLimit = createRateLimiter(20);

app.post('/api/public/assistant', publicAssistantRateLimit, async (req: Request, res: Response) => {
  const parsed = publicAssistantSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Please enter a valid question (up to 1,600 characters).' });
  }

  const { message, history = [] } = parsed.data;
  setupSse(res);

  let closed = false;
  res.on('close', () => {
    if (!res.writableEnded) closed = true;
  });

  try {
    writeSse(res, 'status', { state: 'thinking', label: 'Analyzing your question...' });

    const deptSummary = DEPARTMENTS.map((d) => `${d.name} (${d.tagline})`).join('; ');
    const recentHistory = history
      .slice(-6)
      .map((m) => `${m.role === 'user' ? 'Visitor' : 'ORVENTRA AI'}: ${m.content}`)
      .join('\n');

    const { text } = await runGeminiText({
      systemInstruction: `You are the official Public Live AI Agent for ORVENTRA AI — an autonomous multi-agent intelligence operations platform.
Rules:
- Be concise, articulate, warm, and enterprise-grade (2-4 short paragraphs max, bullet points welcome when helpful).
- Only describe capabilities that actually exist in ORVENTRA AI:
  * Master Coordinator orchestrating ${DEPARTMENTS.length} specialized departments: ${deptSummary}.
  * Real-time Server-Sent Events (SSE) mission execution streaming.
  * Live Deep Research with web search & URL extraction.
  * Document Intelligence (PDF, OCR, text extraction) and Data Intelligence (CSV/XLSX profiling).
  * Visual Task Flows (Workflow Studio), Reports & Exports, Knowledge Base, and real operational telemetry.
  * Human Approval Mode (pauses execution in the Approval Center for operator sign-off before running waves).
  * Firebase Authentication, isolated workspaces, and Firestore real-time persistence.
  * Server-side API key security via Express backend routes.
- STRICT PRIVACY BOUNDARY: You are on the PUBLIC website. You have NO access to any private user missions, uploaded documents, reports, or authenticated workspace data. If asked about private user data, clearly state that visitors must sign in and use the Private Dashboard Live Agent inside their authenticated workspace.
- Never invent pricing tiers, fake SLAs, fake certifications, or unimplemented features.`,
      prompt: `${recentHistory ? `Recent conversation:\n${recentHistory}\n\n` : ''}Visitor question: ${message}`,
      thinkingLevel: 'minimal',
      preferFastModel: true,
      timeoutMs: 15000,
    });

    if (closed) return;

    writeSse(res, 'status', { state: 'responding', label: 'Responding...' });

    // Stream progressive word chunks cleanly for responsive live delivery
    const tokens = text.split(/(\s+)/);
    const chunkSize = 4;
    for (let i = 0; i < tokens.length; i += chunkSize) {
      if (closed) return;
      const chunk = tokens.slice(i, i + chunkSize).join('');
      writeSse(res, 'token', { text: chunk });
      await new Promise((r) => setTimeout(r, 22));
    }

    if (!closed) {
      writeSse(res, 'done', { state: 'success', fullText: text });
      res.end();
    }
  } catch (err) {
    const formatted = formatGeminiError(err);
    recordServerError({
      route: '/api/public/assistant',
      status: formatted.status,
      message: formatted.message,
      actor: 'Public Live Agent',
    });
    if (!closed) {
      writeSse(res, 'error', { state: 'error', message: formatted.message });
      res.end();
    }
  }
});

// 13. Private Dashboard Operational Live Agent (Firebase Auth protected, workspace-scoped context)
const privateAssistantSchema = z.object({
  message: z.string().min(1).max(3000),
  history: z.array(chatMessageSchema).max(12).optional(),
  workspaceContext: z
    .object({
      workspaceName: z.string().max(120).optional(),
      missionCount: z.number().int().min(0).max(5000).optional(),
      runningCount: z.number().int().min(0).max(500).optional(),
      awaitingApprovalCount: z.number().int().min(0).max(500).optional(),
      reportCount: z.number().int().min(0).max(5000).optional(),
      enabledDepartmentIds: z.array(z.string().max(40)).max(20).optional(),
      recentMissions: z
        .array(
          z.object({
            title: z.string().max(160),
            status: z.string().max(40),
            progress: z.number().min(0).max(100),
            qualityScore: z.number().min(0).max(100).optional(),
          }),
        )
        .max(10)
        .optional(),
      recentReports: z
        .array(
          z.object({
            title: z.string().max(160),
            departmentName: z.string().max(80).optional(),
          }),
        )
        .max(8)
        .optional(),
    })
    .optional(),
});

interface PrivateAgentJson {
  reply: string;
  actionType: 'none' | 'navigate' | 'draft_mission' | 'open_approvals' | 'open_department';
  actionLabel?: string;
  actionDescription?: string;
  targetSection?: string;
  targetDepartmentId?: string;
  missionTitle?: string;
  missionObjective?: string;
  missionMode?: 'standard' | 'deep' | 'approval' | 'autonomous';
}

app.post('/api/assistant/chat', requireFirebaseAuth, rateLimit, async (req: Request, res: Response) => {
  const parsed = privateAssistantSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid assistant request.', details: parsed.error.flatten() });
  }

  const { message, history = [], workspaceContext } = parsed.data;
  const ctxLines: string[] = [];
  if (workspaceContext) {
    ctxLines.push(`Active workspace: ${workspaceContext.workspaceName || 'Default Workspace'}`);
    ctxLines.push(
      `Missions: ${workspaceContext.missionCount ?? 0} total | ${workspaceContext.runningCount ?? 0} running | ${workspaceContext.awaitingApprovalCount ?? 0} awaiting approval | ${workspaceContext.reportCount ?? 0} reports`,
    );
    if (workspaceContext.enabledDepartmentIds?.length) {
      ctxLines.push(`Enabled departments: ${workspaceContext.enabledDepartmentIds.join(', ')}`);
    }
    if (workspaceContext.recentMissions?.length) {
      ctxLines.push(
        `Recent missions:\n${workspaceContext.recentMissions
          .map(
            (m) =>
              `  - "${m.title}" [${m.status}, ${m.progress}%${m.qualityScore ? `, score ${m.qualityScore}` : ''}]`,
          )
          .join('\n')}`,
      );
    }
    if (workspaceContext.recentReports?.length) {
      ctxLines.push(
        `Recent reports:\n${workspaceContext.recentReports
          .map((r) => `  - "${r.title}"${r.departmentName ? ` (${r.departmentName})` : ''}`)
          .join('\n')}`,
      );
    }
  }

  const validDeptIds = DEPARTMENTS.map((d) => `${d.id} (${d.name})`).join(', ');
  const recentHistory = history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Operator' : 'Live Agent'}: ${m.content}`)
    .join('\n');

  try {
    const result = await runGeminiJson<PrivateAgentJson>({
      systemInstruction: `You are the authenticated Operational Live AI Agent inside ORVENTRA AI's private dashboard.
You assist signed-in operators using their real workspace context and coordinate with ORVENTRA AI's Master Orchestrator and ${DEPARTMENTS.length} specialized departments: ${validDeptIds}.

CRITICAL RULES:
- Base any statements about missions, reports, counts, or approvals STRICTLY on the supplied workspaceContext. Never fabricate missions, statuses, logs, or numbers.
- Never claim a mission or action has already executed — instead, when the operator asks to launch a mission, inspect approvals, or open a module/department, return an explicit confirmation action via actionType so the operator can confirm and trigger the real workflow.
- Valid targetSection values for actionType="navigate": overview, command, network, workflows, research, data, documents, reports, approvals, monitoring, knowledge, settings, performance, cost_opt, errors.
- Keep replies clear, decisive, and concise (2-5 sentences or tight bullets).`,
      prompt: `Authenticated workspace snapshot:\n${ctxLines.join('\n') || 'No missions recorded yet.'}\n\n${
        recentHistory ? `Conversation history:\n${recentHistory}\n\n` : ''
      }Operator instruction: ${message}`,
      thinkingLevel: 'minimal',
      preferFastModel: true,
      timeoutMs: 15000,
      schema: {
        type: 'object',
        properties: {
          reply: { type: 'string' },
          actionType: {
            type: 'string',
            enum: ['none', 'navigate', 'draft_mission', 'open_approvals', 'open_department'],
          },
          actionLabel: { type: 'string' },
          actionDescription: { type: 'string' },
          targetSection: { type: 'string' },
          targetDepartmentId: { type: 'string' },
          missionTitle: { type: 'string' },
          missionObjective: { type: 'string' },
          missionMode: { type: 'string', enum: ['standard', 'deep', 'approval', 'autonomous'] },
        },
        required: ['reply', 'actionType'],
      },
    });

    const data = result;
    const safeAction =
      data.actionType && data.actionType !== 'none'
        ? {
            type: data.actionType,
            label: data.actionLabel || 'Open recommended action',
            description: data.actionDescription || '',
            targetSection: data.targetSection,
            targetDepartmentId:
              data.targetDepartmentId && DEPARTMENT_MAP[data.targetDepartmentId]
                ? data.targetDepartmentId
                : undefined,
            missionTitle: data.missionTitle,
            missionObjective: data.missionObjective,
            missionMode: data.missionMode || 'standard',
          }
        : null;

    res.json({
      reply: data.reply,
      suggestedAction: safeAction,
      model: DEFAULT_MODEL,
      operatorUid: req.authUser?.uid,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    recordServerError({
      route: '/api/assistant/chat',
      status: formatted.status,
      message: formatted.message,
      actor: 'Dashboard Live Agent',
    });
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Return JSON 404 for unmatched API routes before SPA fallback
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

// Safe JSON error handler for API routes
app.use('/api', (err: unknown, req: Request, res: Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : 'Unexpected server error.';
  recordServerError({
    route: req.path,
    status: 500,
    message,
    actor: 'Express',
  });
  if (!res.headersSent) {
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

// Mount Vite middleware in dev or static dist in production
async function startServer() {
  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ORVENTRA AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ORVENTRA AI server:', err);
  process.exit(1);
});
