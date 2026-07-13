import path from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type {
  AgentRouterServiceExecutionRequest,
  ExecutionTarget,
  PiSdkExecutionPayload,
  RuntimeExecutionOptions,
  RuntimeExecutionResult,
} from "pi-agent-router";
import { afterEach, expect, it } from "vitest";
import type { SessionAskAgentResult } from "../extensions/session-ask/agent.ts";
import { loadSessionNavigationData } from "../extensions/session-ask/navigate.ts";
import {
  buildSessionAskTaskContract,
  createRoutedSessionAskRunner,
  type SessionAskRouterService,
} from "../extensions/session-ask/routed-agent.ts";
import type { SessionAskRunRequest } from "../extensions/session-ask/runner.ts";
import type { SessionLineageRow } from "../extensions/shared/session-index/index.ts";
import { createTestFilesystem } from "./test-helpers.ts";

const testFs = createTestFilesystem("pi-sessions-routed-ask-");
const originalAgentDir = process.env.PI_CODING_AGENT_DIR;

afterEach(() => {
  if (originalAgentDir === undefined) delete process.env.PI_CODING_AGENT_DIR;
  else process.env.PI_CODING_AGENT_DIR = originalAgentDir;
  testFs.cleanup();
});

function targetSession(rawText = "RAW_SESSION_SENTINEL"): SessionLineageRow {
  const cwd = testFs.createTempDir();
  const sessionId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
  const sessionPath = testFs.writeJsonlFile(testFs.createTempDir(), "session.jsonl", [
    {
      type: "session",
      version: 3,
      id: sessionId,
      timestamp: "2026-03-22T00:00:00.000Z",
      cwd,
    },
    {
      type: "message",
      id: "user-1",
      parentId: null,
      timestamp: "2026-03-22T00:00:01.000Z",
      message: { role: "user", content: [{ type: "text", text: rawText }] },
    },
  ]);
  return {
    sessionId,
    sessionPath,
    sessionName: "Private target",
    cwd,
    repoRoots: [],
    modifiedAt: "2026-03-22T00:00:01.000Z",
  };
}

function request(target = targetSession()): SessionAskRunRequest {
  return {
    ctx: {
      model: { provider: "openai-codex", id: "gpt-5.6-sol" },
      modelRegistry: { foregroundSentinel: "sol-max" },
    } as unknown as ExtensionContext,
    target,
    question: "What decision was made?",
    indexPath: path.join(testFs.createTempDir(), "missing-index.sqlite"),
    askSettings: { persistRuns: true },
    thinkingLevel: "max",
  };
}

function audit() {
  return {
    version: 1 as const,
    routeId: "route-session-ask",
    taskId: "session-ask:test",
    taskKind: "session-analysis",
    success: true,
    decisionSource: "router",
    selectedTarget: {
      executorId: "pi",
      model: "openai-codex/gpt-5.4-mini",
      thinkingLevel: "medium",
    },
    selectedHealth: { status: "unknown" },
    elapsedMs: 120,
    fallbackCount: 1,
    ranked: [],
    attempts: [],
  };
}

function successfulResult<TResult>(
  task: RuntimeExecutionOptions<unknown>["task"],
  target: ExecutionTarget,
  value: TResult,
): RuntimeExecutionResult<TResult> {
  const decision = {
    contractVersion: 1 as const,
    routeId: "route-session-ask",
    taskId: task.taskId,
    source: "router" as const,
    ranked: [
      {
        target,
        rank: 1,
        confidence: 0.9,
        reason: "Configured test target.",
      },
    ],
    decidedAt: "2026-03-22T00:00:00.000Z",
  };
  return {
    planning: {
      decision,
      input: { contractVersion: 1, task: {} as never, candidates: [] },
      rejections: [],
      judgeFailures: [],
    },
    outcome: {
      contractVersion: 1,
      routeId: decision.routeId,
      taskId: task.taskId,
      decision,
      attempts: [],
      success: true,
      selectedTarget: target,
      result: value,
      finishedAt: "2026-03-22T00:00:00.120Z",
    },
    diagnostics: [],
    eventErrors: [],
    audit: audit(),
  };
}

it("builds a minimized sensitive task contract without raw session bodies or foreground state", () => {
  const params = request();
  const navigationData = loadSessionNavigationData(params.target.sessionPath);

  const task = buildSessionAskTaskContract(params, navigationData);
  const serialized = JSON.stringify(task);

  expect(task.taskKind).toBe("session-analysis");
  expect(task.requirements).toMatchObject({
    sideEffectClass: "read",
    dataSensitivity: "sensitive",
    output: { kind: "tool", contractName: "session-ask-result.v1" },
  });
  expect(task.requirements.allowedTools).toEqual(
    expect.arrayContaining(["session_search", "session_read", "provide_results"]),
  );
  expect(serialized).not.toContain("RAW_SESSION_SENTINEL");
  expect(serialized).not.toContain("sol-max");
  expect(serialized).not.toContain('"max"');
});

it("keeps session reads private, creates fresh result capture per attempt, and ignores root max", async () => {
  const params = request();
  const executionTarget: ExecutionTarget = {
    candidateId: "codex-mini",
    executorId: "pi",
    model: "openai-codex/gpt-5.4-mini",
    thinkingLevel: "medium",
  };
  let capturedTask: RuntimeExecutionOptions<unknown>["task"] | undefined;
  let capturedServiceRequest: { modelRegistry: unknown; cwd: string } | undefined;
  const service: SessionAskRouterService = {
    async execute<TResult = unknown, TPayload = unknown>(
      serviceRequest: AgentRouterServiceExecutionRequest<TPayload>,
    ) {
      capturedServiceRequest = serviceRequest;
      const options = serviceRequest.execution as RuntimeExecutionOptions<TPayload>;
      capturedTask = options.task;
      const signal = new AbortController().signal;
      const first = (await options.createPayload(
        executionTarget,
        1,
        signal,
      )) as PiSdkExecutionPayload<SessionAskAgentResult>;
      const second = (await options.createPayload(
        executionTarget,
        2,
        signal,
      )) as PiSdkExecutionPayload<SessionAskAgentResult>;
      const readTool = first.customTools?.find(
        (tool) => tool.name === "session_read",
      ) as unknown as {
        execute(id: string, params: unknown): Promise<{ content: Array<{ text?: string }> }>;
      };
      const readResult = await readTool.execute("read", {
        entryId: "user-1",
        after: 0,
        body: "full",
      });
      expect(JSON.stringify(readResult)).toContain("RAW_SESSION_SENTINEL");
      const provideFirst = first.customTools?.find(
        (tool) => tool.name === "provide_results",
      ) as unknown as {
        execute(id: string, params: unknown): Promise<unknown>;
      };
      await provideFirst.execute("result-1", { answer: "stale", relevantFiles: [] });
      expect(first.captureResult?.()).toMatchObject({ answer: "stale" });
      expect(second.captureResult?.()).toBeUndefined();
      const provideSecond = second.customTools?.find(
        (tool) => tool.name === "provide_results",
      ) as unknown as {
        execute(id: string, params: unknown): Promise<unknown>;
      };
      await provideSecond.execute("result-2", {
        answer: "verified routed answer",
        relevantFiles: [{ path: "/repo/file.ts", reason: "evidence" }],
      });
      const value = second.captureResult?.();
      expect(options.outputContracts.validate(options.task, value)).toMatchObject({ ok: true });
      return successfulResult(
        options.task,
        executionTarget,
        value,
      ) as unknown as RuntimeExecutionResult<TResult>;
    },
  };
  const progress: string[] = [];
  params.onProgress = (message) => progress.push(message);
  const runner = createRoutedSessionAskRunner({ service });

  const result = await runner(params);

  expect(result).toMatchObject({
    answer: "verified routed answer",
    relevantFiles: [{ path: "/repo/file.ts", reason: "evidence" }],
    routeAudit: {
      selectedTarget: {
        model: "openai-codex/gpt-5.4-mini",
        thinkingLevel: "medium",
      },
    },
  });
  expect(JSON.stringify(capturedTask)).not.toContain("RAW_SESSION_SENTINEL");
  expect(capturedServiceRequest).toMatchObject({
    cwd: params.target.cwd,
    modelRegistry: params.ctx.modelRegistry,
  });
  expect(progress).toEqual(
    expect.arrayContaining([
      "Selecting a configured Agent route…",
      expect.stringContaining("gpt-5.4-mini@medium"),
    ]),
  );
});

it("propagates cancellation and fails closed on the terminal routed outcome", async () => {
  const params = request();
  const controller = new AbortController();
  params.signal = controller.signal;
  const service: SessionAskRouterService = {
    async execute<TResult = unknown, TPayload = unknown>(
      serviceRequest: AgentRouterServiceExecutionRequest<TPayload>,
    ) {
      const options = serviceRequest.execution as RuntimeExecutionOptions<TPayload>;
      expect(options.signal).toBe(controller.signal);
      if (!options.signal?.aborted) {
        await new Promise<void>((resolve) => {
          options.signal?.addEventListener("abort", () => resolve(), { once: true });
        });
      }
      const target: ExecutionTarget = {
        candidateId: "codex-mini",
        executorId: "pi",
        model: "openai-codex/gpt-5.4-mini",
        thinkingLevel: "medium",
      };
      const result = successfulResult(options.task, target, undefined);
      result.outcome.success = false;
      delete result.outcome.selectedTarget;
      result.outcome.terminalFailure = "aborted";
      return result as unknown as RuntimeExecutionResult<TResult>;
    },
  };
  const runner = createRoutedSessionAskRunner({ service });

  const running = runner(params);
  controller.abort("cancelled by test");
  await expect(running).rejects.toThrow("session_ask routed execution failed (aborted)");
});

it("fails closed before child execution when the mandatory Router service is missing", async () => {
  const runner = createRoutedSessionAskRunner();

  await expect(runner(request())).rejects.toThrow("Agent Router service is not available");
});
