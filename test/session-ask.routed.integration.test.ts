import { writeFileSync } from "node:fs";
import path from "node:path";
import type { ModelRegistry } from "@earendil-works/pi-coding-agent";
import {
  AgentRouterRuntime,
  type AgentRouterServiceEventBus,
  type CreateAgentRouterRuntimeOptions,
  createStarterRouterConfig,
  type PiSdkExecutionPayload,
  type PiSdkSessionFactory,
  type RouteEvent,
  registerAgentRouterService,
} from "pi-agent-router";
import { afterEach, describe, expect, it } from "vitest";
import type { SessionAskAgentResult } from "../extensions/session-ask/agent.ts";
import { createRoutedSessionAskRunner } from "../extensions/session-ask/routed-agent.ts";
import type { SessionAskRunRequest } from "../extensions/session-ask/runner.ts";
import type { SessionLineageRow } from "../extensions/shared/session-index/index.ts";
import { createTestFilesystem } from "./test-helpers.ts";

const testFs = createTestFilesystem("pi-sessions-routed-integration-");

afterEach(() => {
  testFs.cleanup();
});

function createTargetSession(): SessionLineageRow {
  const root = testFs.createTempDir();
  const sessionId = "99999999-8888-4777-8666-555555555555";
  const sessionPath = testFs.writeJsonlFile(root, "session.jsonl", [
    {
      type: "session",
      version: 3,
      id: sessionId,
      timestamp: "2026-03-22T00:00:00.000Z",
      cwd: root,
    },
    {
      type: "message",
      id: "user-secret",
      parentId: null,
      timestamp: "2026-03-22T00:00:01.000Z",
      message: {
        role: "user",
        content: [{ type: "text", text: "E2E_PRIVATE_SENTINEL approved the migration." }],
      },
    },
  ]);
  return {
    sessionId,
    sessionPath,
    sessionName: "Integration target",
    cwd: root,
    repoRoots: [],
    modifiedAt: "2026-03-22T00:00:01.000Z",
  };
}

function modelRegistry(): ModelRegistry {
  const models = [
    {
      provider: "openai-codex",
      id: "gpt-5.4-mini",
      name: "Mini",
      api: "openai-codex-responses",
      baseUrl: "https://example.invalid",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 200_000,
      maxTokens: 32_000,
    },
    {
      provider: "openai-codex",
      id: "gpt-5.6-luna",
      name: "Luna",
      api: "openai-codex-responses",
      baseUrl: "https://example.invalid",
      reasoning: true,
      input: ["text", "image"],
      cost: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 200_000,
      maxTokens: 32_000,
    },
  ];
  return {
    find(provider: string, id: string) {
      return models.find((model) => model.provider === provider && model.id === id);
    },
    getAvailable() {
      return models;
    },
  } as unknown as ModelRegistry;
}

function findTool(payload: PiSdkExecutionPayload<unknown>, name: string) {
  const tool = payload.customTools?.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Missing tool: ${name}`);
  return tool as unknown as {
    execute(id: string, params: unknown): Promise<{ content?: Array<{ text?: string }> }>;
  };
}

interface IntegrationObservation {
  aborted: string[];
  disposed: string[];
  events: RouteEvent[];
  executionSessions: string[];
  judgePrompt: string;
  result: SessionAskAgentResult | undefined;
}

async function runTimeoutFallbackIntegration(): Promise<IntegrationObservation> {
  const target = createTargetSession();
  const agentDir = testFs.createTempDir();
  const configPath = path.join(agentDir, "agent-router.json");
  const healthPath = path.join(agentDir, "agent-router-health.json");
  const config = createStarterRouterConfig();
  config.candidates = config.candidates.slice(0, 2);
  config.router.attemptTimeoutMs = 500;
  config.router.overallTimeoutMs = 1_000;
  config.execution.attemptTimeoutMs = 40;
  config.execution.overallTimeoutMs = 1_000;
  config.execution.maxAttempts = 2;
  writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`, "utf8");

  const executionSessions: string[] = [];
  const aborted: string[] = [];
  const disposed: string[] = [];
  let judgePrompt = "";
  const piSessionFactory: PiSdkSessionFactory = async ({ target: route, payload }) => {
    const typedPayload = payload as PiSdkExecutionPayload<SessionAskAgentResult>;
    const rankTool = typedPayload.customTools?.find((tool) => tool.name === "rank_routes");
    const kind = rankTool ? "judge" : "execution";
    const safeModel = route.model.replaceAll(/[^a-zA-Z0-9.-]/g, "_");
    const sessionId = `${kind}-${safeModel}-${executionSessions.length + 1}`;
    if (kind === "execution") executionSessions.push(sessionId);
    let rejectPrompt: ((error: Error) => void) | undefined;
    return {
      sessionFile: path.join(agentDir, `${sessionId}.jsonl`),
      messages: [],
      agent: { state: {} },
      async prompt(prompt: string) {
        if (rankTool) {
          judgePrompt = prompt;
          await (
            rankTool as unknown as { execute(id: string, params: unknown): Promise<unknown> }
          ).execute("rank", {
            rankings: [
              {
                candidateId: "codex-mini",
                thinkingLevel: "medium",
                confidence: 0.95,
                reason: "Exercise bounded timeout fallback first.",
              },
              {
                candidateId: "codex-luna",
                thinkingLevel: "medium",
                confidence: 0.9,
                reason: "Return the valid structured result second.",
              },
            ],
          });
          return;
        }
        if (route.model.endsWith("gpt-5.4-mini")) {
          await new Promise<never>((_resolve, reject) => {
            rejectPrompt = reject;
          });
          return;
        }
        const searchResult = await findTool(typedPayload, "session_search").execute("search", {
          query: "migration",
          limit: 5,
        });
        expect(JSON.stringify(searchResult)).toContain("search is unavailable");
        const readResult = await findTool(typedPayload, "session_read").execute("read", {
          entryId: "user-secret",
          after: 0,
          body: "full",
        });
        expect(JSON.stringify(readResult)).toContain("E2E_PRIVATE_SENTINEL");
        await findTool(typedPayload, "provide_results").execute("result", {
          answer: "The migration was approved.",
          relevantFiles: [{ path: "/repo/migration.md", reason: "approval evidence" }],
        });
      },
      async abort() {
        aborted.push(sessionId);
        rejectPrompt?.(new Error("aborted by attempt deadline"));
      },
      dispose() {
        disposed.push(sessionId);
      },
      subscribe() {
        return () => undefined;
      },
    };
  };

  const registry = modelRegistry();
  const events: RouteEvent[] = [];
  const listeners = new Map<string, Set<(value: unknown) => void>>();
  const eventBus: AgentRouterServiceEventBus = {
    emit(channel, value) {
      if (value && typeof value === "object" && "routeId" in value) {
        events.push(value as RouteEvent);
      }
      for (const listener of listeners.get(channel) ?? []) listener(value);
    },
    on(channel, handler) {
      const handlers = listeners.get(channel) ?? new Set();
      handlers.add(handler);
      listeners.set(channel, handlers);
      return () => handlers.delete(handler);
    },
  };
  const createRuntime = async (options: CreateAgentRouterRuntimeOptions) =>
    AgentRouterRuntime.create({
      ...options,
      configPath,
      healthPath,
      piSessionFactory,
    });
  const serviceHost = registerAgentRouterService(eventBus, {
    configPath,
    healthPath,
    createRuntime,
  });
  const params: SessionAskRunRequest = {
    ctx: {
      model: { provider: "openai-codex", id: "gpt-5.6-sol" },
      modelRegistry: registry,
    } as SessionAskRunRequest["ctx"],
    target,
    question: "Was the migration approved?",
    indexPath: path.join(agentDir, "missing-index.sqlite"),
    askSettings: { persistRuns: true },
    thinkingLevel: "max",
  };
  const runner = createRoutedSessionAskRunner({ events: eventBus });
  try {
    const result = await runner(params);
    return { aborted, disposed, events, executionSessions, judgePrompt, result };
  } finally {
    serviceHost.dispose();
  }
}

describe("routed session_ask cross-package integration", () => {
  it("times out one fresh configured attempt and returns the second valid private result", async () => {
    const observation = await runTimeoutFallbackIntegration();

    expect(observation.result).toMatchObject({
      answer: "The migration was approved.",
      relevantFiles: [{ path: "/repo/migration.md", reason: "approval evidence" }],
      debugSessionPath: expect.stringContaining("execution-openai-codex_gpt-5.6-luna-2.jsonl"),
      routeAudit: {
        success: true,
        fallbackCount: 1,
        selectedTarget: {
          model: "openai-codex/gpt-5.6-luna",
          thinkingLevel: "medium",
        },
        attempts: [
          { model: "openai-codex/gpt-5.4-mini", failureClass: "timeout" },
          { model: "openai-codex/gpt-5.6-luna" },
        ],
      },
    });
    expect(observation.executionSessions).toHaveLength(2);
    expect(new Set(observation.executionSessions).size).toBe(2);
    expect(observation.aborted).toEqual([
      expect.stringContaining("execution-openai-codex_gpt-5.4-mini"),
    ]);
    expect(observation.disposed).toEqual(
      expect.arrayContaining([
        expect.stringContaining("judge-"),
        expect.stringContaining("execution-openai-codex_gpt-5.4-mini"),
        expect.stringContaining("execution-openai-codex_gpt-5.6-luna"),
      ]),
    );
    expect(observation.judgePrompt).not.toContain("E2E_PRIVATE_SENTINEL");
    expect(JSON.stringify(observation.events)).not.toContain("E2E_PRIVATE_SENTINEL");
    expect(JSON.stringify(observation.events)).not.toContain("gpt-5.6-sol");
    expect(JSON.stringify(observation.events)).not.toContain('"thinkingLevel":"max"');
  });
});
