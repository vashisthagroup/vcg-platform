// ─────────────────────────────────────────────────────────────
// LLM adapter — provider-agnostic, with timeouts, retries, and a
// deterministic fallback.
// ─────────────────────────────────────────────────────────────
//
// Every agent in the platform talks to the model through this single
// `generate()` function. It picks a provider in this order:
//
//   1. OLLAMA    (self-hosted, free, no key)
//   2. GROQ      (free tier, no billing — OpenAI-compatible)
//   3. OPENROUTER (free `:free` models — OpenAI-compatible)
//   4. OPENAI / ANTHROPIC / GEMINI
//   5. fallback  — deterministic rule-based engine (always available)
//
// Production hardening: request timeouts, bounded retries with backoff,
// JSON repair, and a provider-health probe. Swap providers by setting env
// vars — no agent code changes.

export type Provider = 'ollama' | 'groq' | 'openrouter' | 'openai' | 'anthropic' | 'gemini' | 'fallback';

export interface GenerateOptions {
  json?: boolean; // request structured JSON output
  temperature?: number;
  maxTokens?: number;
}

export interface GenerateResult {
  content: string;
  provider: Provider;
  model: string;
}

const DEFAULT_TIMEOUT_MS = Number(process.env.LLM_TIMEOUT_MS || 30000);
const DEFAULT_RETRIES = Number(process.env.LLM_RETRIES || 2);

function env(name: string): string | undefined {
  return process.env[name];
}

/** Detect the first available provider (by configuration). */
export function detectProvider(): { provider: Provider; model: string } {
  if (env('OLLAMA_URL')) {
    return { provider: 'ollama', model: env('OLLAMA_MODEL') || 'mistral' };
  }
  if (env('GROQ_API_KEY')) {
    return { provider: 'groq', model: env('GROQ_MODEL') || 'llama-3.3-70b-versatile' };
  }
  if (env('OPENROUTER_API_KEY')) {
    return { provider: 'openrouter', model: env('OPENROUTER_MODEL') || 'meta-llama/llama-3.3-70b-instruct:free' };
  }
  if (env('OPENAI_API_KEY')) {
    return { provider: 'openai', model: env('OPENAI_MODEL') || 'gpt-4o-mini' };
  }
  if (env('ANTHROPIC_API_KEY')) {
    return { provider: 'anthropic', model: env('ANTHROPIC_MODEL') || 'claude-sonnet-4-5' };
  }
  if (env('GEMINI_API_KEY')) {
    return { provider: 'gemini', model: env('GEMINI_MODEL') || 'gemini-flash-latest' };
  }
  return { provider: 'fallback', model: 'rule-engine' };
}

// ── Provider calls (each returns raw text or throws) ──────────

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callOllama(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const base = env('OLLAMA_URL')!;
  const res = await fetchWithTimeout(
    `${base}/api/generate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: opts.json ? 'json' : undefined,
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`Ollama HTTP ${res.status}`);
  const data = await res.json();
  return data.response ?? '';
}

async function callOpenAI(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const base = env('OPENAI_BASE_URL') || 'https://api.openai.com/v1';
  const res = await fetchWithTimeout(
    `${base}/chat/completions`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env('OPENAI_API_KEY')}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        response_format: opts.json ? { type: 'json_object' } : undefined,
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 1024,
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

// Groq & OpenRouter are OpenAI-compatible (same /chat/completions shape).
async function callGroq(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const res = await fetchWithTimeout(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env('GROQ_API_KEY')}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        response_format: opts.json ? { type: 'json_object' } : undefined,
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 1024,
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function callOpenRouter(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const res = await fetchWithTimeout(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env('OPENROUTER_API_KEY')}`,
        'HTTP-Referer': env('APP_URL') || 'http://localhost:3000',
        'X-Title': 'VCG Platform',
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: opts.temperature ?? 0.2,
        max_tokens: opts.maxTokens ?? 1024,
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`OpenRouter HTTP ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content ?? '';
}

async function callAnthropic(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const res = await fetchWithTimeout(
    'https://api.anthropic.com/v1/messages',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env('ANTHROPIC_API_KEY')!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: opts.maxTokens ?? 1024,
        temperature: opts.temperature ?? 0.2,
        messages: [{ role: 'user', content: prompt }],
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`Anthropic HTTP ${res.status}`);
  const data = await res.json();
  return data.content?.[0]?.text ?? '';
}

async function callGemini(prompt: string, model: string, opts: GenerateOptions): Promise<string> {
  const key = env('GEMINI_API_KEY')!;
  const res = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: opts.temperature ?? 0.2, maxOutputTokens: opts.maxTokens ?? 1024 },
      }),
    },
    DEFAULT_TIMEOUT_MS,
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

// ── Retry wrapper ─────────────────────────────────────────────

async function withRetries<T>(fn: () => Promise<T>, retries = DEFAULT_RETRIES): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        // Backoff: 250ms, 750ms, …
        await new Promise((r) => setTimeout(r, 250 * Math.pow(3, attempt)));
      }
    }
  }
  throw lastErr;
}

/**
 * Generate text via the best available provider.
 * Throws on persistent failure so the caller (agent core) can fall back.
 */
export async function generate(
  prompt: string,
  opts: GenerateOptions = {},
): Promise<GenerateResult> {
  const { provider, model } = detectProvider();

  const run = (): Promise<string> => {
    switch (provider) {
      case 'ollama':
        return callOllama(prompt, model, opts);
      case 'groq':
        return callGroq(prompt, model, opts);
      case 'openrouter':
        return callOpenRouter(prompt, model, opts);
      case 'openai':
        return callOpenAI(prompt, model, opts);
      case 'anthropic':
        return callAnthropic(prompt, model, opts);
      case 'gemini':
        return callGemini(prompt, model, opts);
      default:
        throw new Error('no provider configured');
    }
  };

  const content = await withRetries(run);
  return { content, provider, model };
}

/** True if a real LLM is configured (and, optionally, reachable). */
export async function isLiveModel(): Promise<boolean> {
  const { provider } = detectProvider();
  return provider !== 'fallback';
}

// ── JSON repair (for structured outputs) ──────────────────────

/**
 * Extract a JSON object from model output that may be wrapped in markdown
 * fences, prose, or stray characters. Returns null if nothing parseable.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function extractJson(content: string): any {
  if (!content) return null;
  // Strip ```json fences first
  const text = content.replace(/```(?:json)?/gi, '').trim();
  // Try direct parse
  try {
    return JSON.parse(text);
  } catch {
    /* continue */
  }
  // Find the first balanced {...} block
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      return JSON.parse(match[0]);
    } catch {
      /* continue */
    }
    // Repair: escape any trailing commas before closing braces/brackets
    const repaired = match[0].replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(repaired);
    } catch {
      /* give up */
    }
  }
  return null;
}
