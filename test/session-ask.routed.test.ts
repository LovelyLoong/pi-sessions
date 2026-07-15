import path from "node:path";
import type { ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { AgentJobCapability, AgentWorkerExecution } from "pi-agent-router";
import { afterEach, expect, it } from "vitest";
import { createSessionAskAttempt } from "../extensions/session-ask/agent.ts";
import { loadSessionNavigationData } from "../extensions/session-ask/navigate.ts";
import {
  buildSessionAskTaskContract,
  createRoutedSessionAskRunner,
} from "../extensions/session-ask/routed-agent.ts";
import type { SessionAskRunRequest } from "../extensions/session-ask/runner.ts";
import type { SessionLineageRow } from "../extensions/shared/session-index/index.ts";
import { createAgentRouterV2ServiceFixture } from "./helpers/agent-router-v2.ts";
import { createTestFilesystem } from "./test-helpers.ts";

const testFs = createTestFilesystem("pi-sessions-routed-ask-");

function capability(
  capabilities: readonly AgentJobCapability[] | undefined,
  name: string,
): AgentJobCapability {
  const value = capabilities?.find((item) => item.toolName === name);
  if (!value) throw new Error(`Missing capability ${name}`);
  return value;
}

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
  };
}

afterEach(() => testFs.cleanup());

it("builds minimized sensitive metadata without raw session, question, or foreground state", () => {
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
    expect.arrayContaining(["read", "session_search", "session_read", "provide_results"]),
  );
  expect(serialized).not.toContain("RAW_SESSION_SENTINEL");
  expect(serialized).not.toContain("What decision was made?");
  expect(serialized).not.toContain("sol-max");
  expect(serialized).not.toContain('"max"');
  expect(serialized).not.toContain(params.target.sessionId);
});

it("keeps evidence and result capture private while running one owner-bound V2 full-Agent job", async () => {
  const params = request();
  const observed: {
    read?: unknown;
    descriptor?: unknown;
    payload?: AgentWorkerExecution;
  } = {};
  const fixture = createAgentRouterV2ServiceFixture(async (serviceRequest) => {
    observed.descriptor = serviceRequest.job.descriptor;
    observed.payload = serviceRequest.job.execution.payload as AgentWorkerExecution;
    const capabilities = serviceRequest.job.execution.capabilities;
    observed.read = await capability(capabilities, "session_read").invoke(
      { entryId: "user-1", after: 0, body: "full" },
      serviceRequest.job.signal ?? new AbortController().signal,
    );
    await capability(capabilities, "provide_results").invoke(
      {
        answer: " verified supervised answer ",
        relevantFiles: [{ path: "/repo/file.ts", reason: "evidence" }],
      },
      serviceRequest.job.signal ?? new AbortController().signal,
    );
    return {
      output: "Worker prose is not the structured result.",
      candidateId: "codex-mini",
      model: "openai-codex/gpt-5.4-mini",
      thinkingLevel: "medium",
    };
  });
  const progress: string[] = [];
  params.onProgress = (message) => progress.push(message);
  const runner = createRoutedSessionAskRunner({ service: fixture.service });

  const result = await runner(params);

  expect(JSON.stringify(observed.read)).toContain("RAW_SESSION_SENTINEL");
  expect(observed.payload).toMatchObject({
    kind: "agent",
    prompt: expect.stringContaining("What decision was made?"),
    appendSystemPrompt: expect.stringContaining("evidence-first session analyst"),
  });
  expect(JSON.stringify(observed.descriptor)).not.toContain("RAW_SESSION_SENTINEL");
  expect(JSON.stringify(observed.descriptor)).not.toContain("What decision was made?");
  expect(result).toMatchObject({
    answer: "verified supervised answer",
    relevantFiles: [{ path: "/repo/file.ts", reason: "evidence" }],
    routeAudit: {
      decisionSource: "supervisor-v2",
      selectedTarget: {
        executorId: "codex-mini",
        model: "openai-codex/gpt-5.4-mini",
        thinkingLevel: "medium",
      },
      fallbackCount: 0,
    },
  });
  expect(result?.debugSessionPath).toBeUndefined();
  const submitted = fixture.requests[0];
  expect(submitted?.job.descriptor).toMatchObject({
    contractVersion: 2,
    jobClass: "full-agent",
    priority: "interactive",
    isolation: "process",
    retention: { mode: "ephemeral" },
    owner: { kind: "session", policy: { mode: "bound" } },
  });
  expect(submitted?.job.signal).toBeInstanceOf(AbortSignal);
  expect(submitted?.job.descriptor.capabilityNames).toEqual([
    "read",
    "grep",
    "find",
    "ls",
    "session_search",
    "session_read",
    "provide_results",
  ]);
  expect(progress).toEqual(
    expect.arrayContaining([
      "Discovering the configured Agent Router Service V2…",
      "Selecting a configured Agent route…",
      expect.stringContaining("gpt-5.4-mini@medium"),
    ]),
  );
});

it("creates fresh structured capture for every job", async () => {
  const params = request();
  const navigationData = loadSessionNavigationData(params.target.sessionPath);
  const first = createSessionAskAttempt({
    navigationData,
    target: params.target,
    question: params.question,
    indexPath: params.indexPath,
  });
  const second = createSessionAskAttempt({
    navigationData,
    target: params.target,
    question: params.question,
    indexPath: params.indexPath,
  });

  await capability(first.capabilities, "provide_results").invoke(
    { answer: "first", relevantFiles: [] },
    new AbortController().signal,
  );
  expect(first.captureResult()).toMatchObject({ answer: "first" });
  expect(second.captureResult()).toBeUndefined();
});

it("propagates caller cancellation to the supervised job", async () => {
  const params = request();
  const controller = new AbortController();
  params.signal = controller.signal;
  let supervisedSignal: AbortSignal | undefined;
  const fixture = createAgentRouterV2ServiceFixture(async (serviceRequest) => {
    supervisedSignal = serviceRequest.job.signal;
    if (!supervisedSignal?.aborted) {
      await new Promise<void>((resolve) =>
        supervisedSignal?.addEventListener("abort", () => resolve(), { once: true }),
      );
    }
    return { status: "cancelled" };
  });
  const runner = createRoutedSessionAskRunner({ service: fixture.service });

  const running = runner(params);
  controller.abort("cancelled by test");

  await expect(running).rejects.toThrow("ended with 'cancelled'");
  expect(supervisedSignal?.aborted).toBe(true);
});

it("rejects a successful Worker turn that omits provide_results", async () => {
  const fixture = createAgentRouterV2ServiceFixture(async () => ({ output: "assistant prose" }));
  const runner = createRoutedSessionAskRunner({ service: fixture.service });

  await expect(runner(request())).rejects.toThrow("did not call provide_results");
});

it("fails closed before job submission when Service V2 is missing", async () => {
  const runner = createRoutedSessionAskRunner();

  await expect(runner(request())).rejects.toThrow("Agent Router Service V2 is unavailable");
});
