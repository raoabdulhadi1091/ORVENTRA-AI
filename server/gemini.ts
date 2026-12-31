import { GoogleGenAI } from '@google/genai';
import type { AttachmentPayload, CitationSource } from '../src/shared/types.ts';

export const DEFAULT_MODEL = 'gemini-helium';
export const FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-4-hydrogen',
] as const;
const MODEL_CHAIN = [DEFAULT_MODEL, ...FALLBACK_MODELS] as const;

// Short-lived cooldowns prevent every request from wasting latency re-probing
// models or search grounding that just returned 429 (quota) or 503 (spike).
const QUOTA_COOLDOWN_MS = 5 * 60 * 1000;
const TRANSIENT_COOLDOWN_MS = 30 * 1000;
const modelCooldownUntil = new Map<string, number>();
let searchCooldownUntil = 0;

function isModelCoolingDown(model: string): boolean {
  const until = modelCooldownUntil.get(model) ?? 0;
  return Date.now() < until;
}

function markModelCooldown(model: string, error: unknown): void {
  const ms = isQuotaError(error) ? QUOTA_COOLDOWN_MS : TRANSIENT_COOLDOWN_MS;
  modelCooldownUntil.set(model, Date.now() + ms);
}

function isSearchCoolingDown(): boolean {
  return Date.now() < searchCooldownUntil;
}

function markSearchCooldown(error: unknown): void {
  searchCooldownUntil = Date.now() + (isQuotaError(error) ? QUOTA_COOLDOWN_MS : TRANSIENT_COOLDOWN_MS);
}

export function getModelCooldownStatus(): {
  modelCooldowns: Record<string, boolean>;
  searchCoolingDown: boolean;
} {
  const modelCooldowns: Record<string, boolean> = {};
  for (const m of MODEL_CHAIN) {
    modelCooldowns[m] = isModelCoolingDown(m);
  }
  return { modelCooldowns, searchCoolingDown: isSearchCoolingDown() };
}

function getFastThinkingLevel(
  model: string,
  requested?: 'minimal' | 'low' | 'medium' | 'high'
): 'minimal' | 'low' | 'medium' | 'high' {
  if (model === 'gemini-4-hydrogen') {
    // gemini-4-hydrogen does not support 'minimal' (returns 400); 'low' is fastest.
    return requested === 'medium' || requested === 'high' ? requested : 'low';
  }
  if (model === 'gemini-3.5-flash-lite' || model === 'gemini-3-flash-preview') {
    return requested === 'high' ? 'low' : 'minimal';
  }
  return requested ?? 'low';
}

function getActiveModelOrder(preferFast = false): string[] {
  const baseOrder = preferFast
    ? [FALLBACK_MODELS[0], FALLBACK_MODELS[1], DEFAULT_MODEL, FALLBACK_MODELS[2]]
    : [...MODEL_CHAIN];
  const ready = baseOrder.filter((m) => !isModelCoolingDown(m));
  if (ready.length > 0) return ready;
  // If every model is cooling down, probe the fastest fallbacks first.
  return [...FALLBACK_MODELS, DEFAULT_MODEL];
}

function isTimeoutError(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name ?? '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    name === 'AbortError' ||
    name === 'APIUserAbortError' ||
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('aborted')
  );
}

async function withTimeout<T>(
  label: string,
  timeoutMs: number,
  run: (signal: AbortSignal) => Promise<T>
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const task = run(controller.signal);
  // Prevent unhandledRejection if the underlying request aborts after timeout wins the race.
  task.catch(() => {});
  try {
    return await Promise.race([
      task,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          const err = new Error(`${label} timed out after ${Math.round(timeoutMs / 1000)}s`);
          err.name = 'TimeoutError';
          reject(err);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let cachedClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to enable AI execution.'
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  }
  return cachedClient;
}

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const status = (error as { status?: number } | null)?.status;
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (lower.includes('not configured')) {
    return { status: 503, message: raw };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message:
        'AI API authorization failed. Please verify the GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('exceeded your current quota') ||
    lower.includes('429')
  ) {
    return {
      status: 429,
      message:
        'AI rate limit or daily Free Tier quota reached. Wait a moment and retry, or upgrade the billing tier in Settings > Secrets.',
    };
  }
  if (
    status === 503 ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('unavailable') ||
    lower.includes('503')
  ) {
    return {
      status: 503,
      message:
        'AI services are temporarily experiencing high demand. Please wait a few seconds and try again.',
    };
  }
  return {
    status: 500,
    message: raw.length > 350 ? `${raw.slice(0, 350)}...` : raw,
  };
}

export function extractCitations(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): CitationSource[] {
  const byUrl = new Map<string, CitationSource>();
  for (const step of interaction.steps ?? []) {
    if (step.type !== 'model_output') continue;
    for (const block of step.content ?? []) {
      if (block.type !== 'text') continue;
      for (const ann of block.annotations ?? []) {
        if (ann.type === 'url_citation' && ann.url && !byUrl.has(ann.url)) {
          byUrl.set(ann.url, {
            url: ann.url,
            title: ann.title || ann.url,
          });
        }
      }
    }
  }
  return Array.from(byUrl.values());
}

type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; mime_type: string; data: string }
  | { type: 'document'; mime_type: string; data: string };

export function buildMultimodalInput(
  promptText: string,
  attachments?: AttachmentPayload[]
): string | ContentBlock[] {
  if (!attachments || attachments.length === 0) {
    return promptText;
  }

  const blocks: ContentBlock[] = [];
  const textNotes: string[] = [];

  for (const file of attachments.slice(0, 8)) {
    const safeName = file.name.slice(0, 120);
    if (file.base64Data && file.mimeType.startsWith('image/')) {
      blocks.push({
        type: 'image',
        mime_type: file.mimeType,
        data: file.base64Data,
      });
      textNotes.push(`[Attached image: ${safeName}]`);
    } else if (file.base64Data && file.mimeType === 'application/pdf') {
      blocks.push({
        type: 'document',
        mime_type: 'application/pdf',
        data: file.base64Data,
      });
      textNotes.push(`[Attached PDF document: ${safeName}]`);
    } else if (file.textContent) {
      const clipped = file.textContent.slice(0, 45000);
      textNotes.push(`\n--- File: ${safeName} ---\n${clipped}\n--- End File ---\n`);
    }
  }

  blocks.push({
    type: 'text',
    text: textNotes.length > 0 ? `${textNotes.join('\n')}\n\n${promptText}` : promptText,
  });

  return blocks.length === 1 && blocks[0].type === 'text' ? blocks[0].text : blocks;
}

export const SEARCH_FALLBACK_NOTICE =
  'Live Google Search grounding quota is unavailable on your current API key, so this result was generated from model knowledge and any supplied URLs only. Verify time-sensitive details independently.';

function buildFallbackNotice(usedModel: string, searchUnavailable: boolean): string | undefined {
  if (usedModel === DEFAULT_MODEL && !searchUnavailable) {
    return undefined;
  }
  if (usedModel === DEFAULT_MODEL && searchUnavailable) {
    return SEARCH_FALLBACK_NOTICE;
  }
  if (searchUnavailable) {
    return `Live Google Search grounding and ${DEFAULT_MODEL} quota are currently unavailable on your API key, so this result was generated quickly using ${usedModel} from model knowledge and any supplied URLs only. Verify time-sensitive details independently.`;
  }
  return `Primary model (${DEFAULT_MODEL}) is currently at daily quota or unavailable, so this result was generated quickly using ${usedModel}.`;
}

export function isQuotaError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  if (status === 429) return true;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('resource_exhausted') ||
    msg.includes('exceeded your current quota') ||
    msg.includes('rate limit exceeded') ||
    msg.includes('429')
  );
}

export function isTransientError(error: unknown): boolean {
  if (isTimeoutError(error)) return true;
  const status = (error as { status?: number } | null)?.status;
  if (status === 503 || status === 504 || status === 500) return true;
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('deadline_exceeded')
  );
}

export function isFailoverError(error: unknown): boolean {
  return isQuotaError(error) || isTransientError(error);
}

export async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const nonRetryable =
        isQuotaError(error) ||
        msg.includes('not configured') ||
        msg.includes('api_key_invalid') ||
        msg.includes('permission_denied') ||
        msg.includes('invalid_argument') ||
        msg.includes('400');
      if (nonRetryable || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * attempt));
    }
  }
  throw lastError;
}

export interface RunTextOptions {
  prompt: string;
  systemInstruction?: string;
  attachments?: AttachmentPayload[];
  useSearch?: boolean;
  useUrlContext?: boolean;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  preferFastModel?: boolean;
  timeoutMs?: number;
}

export async function runGeminiText(opts: RunTextOptions): Promise<{
  text: string;
  sources: CitationSource[];
  searchFallbackNotice?: string;
}> {
  const ai = getGeminiClient();
  const input = buildMultimodalInput(opts.prompt, opts.attachments);
  const perModelTimeoutMs = opts.timeoutMs ?? 25000;
  const noSearchInstruction = [
    'NOTE: Live web search grounding is currently unavailable. Answer accurately from your existing knowledge and any supplied URLs/attachments only. Do NOT fabricate, guess, or invent URLs, links, or external citations. Explicitly note where independent verification of recent or time-sensitive facts is needed.',
    opts.systemInstruction,
  ]
    .filter(Boolean)
    .join('\n\n');

  const executeCall = (model: string, includeSearch: boolean, systemInstruction?: string) => {
    const tools: Array<{ type: 'google_search' } | { type: 'url_context' }> = [];
    if (includeSearch) tools.push({ type: 'google_search' });
    if (opts.useUrlContext) tools.push({ type: 'url_context' });

    return withTimeout(model, perModelTimeoutMs, (signal) =>
      ai.interactions.create(
        {
          model,
          input: input as Parameters<typeof ai.interactions.create>[0]['input'],
          system_instruction: systemInstruction,
          tools: tools.length > 0 ? tools : undefined,
          generation_config: {
            thinking_level: getFastThinkingLevel(model, opts.thinkingLevel),
          },
          store: false,
        },
        // Disable SDK internal 32s retry loop so failovers respond immediately
        { maxRetries: 0, timeout: perModelTimeoutMs, signal }
      )
    );
  };

  let interaction: Awaited<ReturnType<typeof executeCall>> | undefined;
  let usedModel: string = DEFAULT_MODEL;
  let searchUnavailable = false;
  let lastErr: unknown;

  // Attempt search grounding only when search isn't in cooldown
  if (opts.useSearch) {
    if (isSearchCoolingDown() || isModelCoolingDown(DEFAULT_MODEL)) {
      searchUnavailable = true;
    } else {
      try {
        interaction = await executeCall(DEFAULT_MODEL, true, opts.systemInstruction);
        usedModel = DEFAULT_MODEL;
      } catch (searchErr) {
        if (!isFailoverError(searchErr)) throw searchErr;
        markSearchCooldown(searchErr);
        searchUnavailable = true;
        lastErr = searchErr;
      }
    }
  }

  if (!interaction) {
    const instruction = searchUnavailable ? noSearchInstruction : opts.systemInstruction;
    const order = getActiveModelOrder(opts.preferFastModel);
    for (const model of order) {
      try {
        interaction = await executeCall(model, false, instruction);
        usedModel = model;
        break;
      } catch (err) {
        if (!isFailoverError(err)) throw err;
        markModelCooldown(model, err);
        lastErr = err;
      }
    }
  }

  // Final single transient retry on fastest fallback if every model errored with 503
  if (!interaction && lastErr && isTransientError(lastErr)) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    interaction = await executeCall(
      FALLBACK_MODELS[0],
      false,
      searchUnavailable ? noSearchInstruction : opts.systemInstruction
    );
    usedModel = FALLBACK_MODELS[0];
  }

  if (!interaction) {
    throw lastErr ?? new Error('All AI models are temporarily unavailable. Please try again shortly.');
  }

  const text = interaction.output_text?.trim() || '';
  if (!text) {
    throw new Error('The AI model returned an empty response. Please refine your prompt and try again.');
  }
  const sources = extractCitations(interaction as Parameters<typeof extractCitations>[0]);
  return {
    text,
    sources,
    searchFallbackNotice: buildFallbackNotice(usedModel, searchUnavailable),
  };
}

export async function runGeminiJson<T>(opts: {
  prompt: string;
  systemInstruction?: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
  preferFastModel?: boolean;
  timeoutMs?: number;
}): Promise<T> {
  const ai = getGeminiClient();
  const perModelTimeoutMs = opts.timeoutMs ?? 25000;

  const callJson = (model: string) =>
    withTimeout(model, perModelTimeoutMs, (signal) =>
      ai.interactions.create(
        {
          model,
          input: opts.prompt,
          system_instruction: opts.systemInstruction,
          generation_config: {
            thinking_level: getFastThinkingLevel(model, opts.thinkingLevel ?? 'minimal'),
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: opts.schema,
          },
          store: false,
        },
        { maxRetries: 0, timeout: perModelTimeoutMs, signal }
      )
    );

  let interaction: Awaited<ReturnType<typeof callJson>> | undefined;
  let lastErr: unknown;

  for (const model of getActiveModelOrder(opts.preferFastModel)) {
    try {
      interaction = await callJson(model);
      break;
    } catch (err) {
      if (!isFailoverError(err)) throw err;
      markModelCooldown(model, err);
      lastErr = err;
    }
  }

  if (!interaction && lastErr && isTransientError(lastErr)) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    interaction = await callJson(FALLBACK_MODELS[0]);
  }

  if (!interaction) {
    throw lastErr ?? new Error('All AI models are temporarily unavailable. Please try again shortly.');
  }

  const raw = interaction.output_text?.trim() || '';
  if (!raw) {
    throw new Error('Structured AI generation returned empty JSON output.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new Error('Failed to parse structured JSON returned by the AI model.');
  }
}
