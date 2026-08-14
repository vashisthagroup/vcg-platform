// ─────────────────────────────────────────────────────────────
// Agent Core — base class, registry, and unified runner
// ─────────────────────────────────────────────────────────────
//
// Every agent in the platform extends `BaseAgent` and implements:
//   - name / description  (for the registry & audit)
//   - systemPrompt        (the role/instructions handed to the LLM)
//   - buildPrompt(input)  (turns structured input into a prompt)
//   - parse(content)      (turns model output into structured result)
//   - fallback(input)     (deterministic result when no LLM is available)
//
// Agents are registered once and runnable from anywhere (UI, API routes,
// cron, other agents) via `runAgent(name, input)`.
//
// NOTE: `any` is used intentionally at the registry boundary — agents have
// heterogeneous input/output types, and TypeScript's variance rules prevent
// typing the dynamic `Map<string, BaseAgent>` and the parsed-JSON helpers
// with `unknown` without unsafe casts at every call site.
/* eslint-disable @typescript-eslint/no-explicit-any */

import { generate, isLiveModel, extractJson } from './llm';

export { extractJson };

export interface AgentRunMeta {
  agent: string;
  model: string;
  provider: string;
  latencyMs: number;
  live: boolean;
}

export abstract class BaseAgent<I = any, O = any> {
  abstract readonly name: string;
  abstract readonly description: string;
  abstract buildPrompt(input: I): string;
  abstract parse(content: string, input: I): O;
  abstract fallback(input: I): O;

  async run(input: I): Promise<{ result: O; meta: AgentRunMeta }> {
    const started = Date.now();

    try {
      const live = await isLiveModel();
      if (!live) {
        return {
          result: this.fallback(input),
          meta: { agent: this.name, model: 'rule-engine', provider: 'fallback', latencyMs: Date.now() - started, live: false },
        };
      }

      const prompt = this.buildPrompt(input);
      const out = await generate(prompt, { json: true });
      let result: O;
      try {
        result = this.parse(out.content, input);
      } catch {
        result = this.fallback(input); // model output malformed → degrade gracefully
      }
      return {
        result,
        meta: { agent: this.name, model: out.model, provider: out.provider, latencyMs: Date.now() - started, live: true },
      };
    } catch {
      return {
        result: this.fallback(input),
        meta: { agent: this.name, model: 'rule-engine', provider: 'fallback', latencyMs: Date.now() - started, live: false },
      };
    }
  }
}

// ── Registry ──────────────────────────────────────────────────
const registry = new Map<string, BaseAgent<any, any>>();

export function registerAgent(agent: BaseAgent<any, any>) {
  registry.set(agent.name, agent);
}

export function listAgents() {
  return Array.from(registry.values()).map((a) => ({
    name: a.name,
    description: a.description,
  }));
}

export async function runAgent(name: string, input: any) {
  const agent = registry.get(name);
  if (!agent) throw new Error(`Unknown agent: ${name}`);
  const { result, meta } = await agent.run(input);

  // Record every agent execution to the audit/activity feed — regardless of
  // whether it was invoked over HTTP or chained inside another flow.
  try {
    const { data } = await import('../db');
    await data.agentRuns.record({
      id: crypto.randomUUID(),
      agent: meta.agent,
      input: JSON.stringify(input ?? {}).slice(0, 400),
      result: JSON.stringify(result).slice(0, 400),
      model: meta.model,
      latencyMs: meta.latencyMs,
      timestamp: new Date().toISOString(),
    });
  } catch {
    /* logging is best-effort; never break the agent */
  }

  return { result, meta };
}

// Helpers shared by agents
export function clampScore(n: number): number {
  return Math.min(100, Math.max(0, Math.round(n)));
}

export function tokenize(text: string): Set<string> {
  return new Set(
    (text || '')
      .toLowerCase()
      .replace(/[^a-z0-9+#.\s-]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 1),
  );
}
