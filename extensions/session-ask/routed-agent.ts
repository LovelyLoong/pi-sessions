import {
  type AgentRouterServiceEventBus,
  type AgentRouterServiceV1,
  OutputContractRegistry,
  type PiSdkExecutionPayload,
  redactText,
  renderRouteAudit,
  requireConfiguredAgentRouterService,
  type TaskContract,
} from "pi-agent-router";
import { getDefaultSessionAskRunsDir } from "../shared/settings.ts";
import {
  buildNavigationPrompt,
  createSessionAskAttempt,
  SESSION_ASK_AGENT_TOOLS,
  type SessionAskAgentResult,
} from "./agent.ts";
import {
  buildSessionMetadata,
  loadSessionNavigationData,
  type SessionNavigationData,
} from "./navigate.ts";
import type { SessionAskRunner, SessionAskRunRequest } from "./runner.ts";

const SESSION_ASK_OUTPUT_CONTRACT = "session-ask-result.v1";

export type SessionAskRouterService = Pick<AgentRouterServiceV1, "execute">;

export interface RoutedSessionAskDependencies {
  events?: AgentRouterServiceEventBus;
  service?: SessionAskRouterService;
  discoverService?: (
    events: AgentRouterServiceEventBus,
    signal?: AbortSignal | undefined,
  ) => Promise<SessionAskRouterService>;
}

function isRelevantFile(value: unknown): value is { path: string; reason: string } {
  if (!value || typeof value !== "object") return false;
  const candidate = value as { path?: unknown; reason?: unknown };
  return typeof candidate.path === "string" && typeof candidate.reason === "string";
}

function validateSessionAskResult(value: unknown) {
  if (!value || typeof value !== "object") {
    return { ok: false, message: "Session ask result must be an object." };
  }
  const candidate = value as {
    answer?: unknown;
    relevantFiles?: unknown;
    debugSessionPath?: unknown;
  };
  if (typeof candidate.answer !== "string" || !candidate.answer.trim()) {
    return { ok: false, message: "Session ask result requires a non-empty answer." };
  }
  if (!Array.isArray(candidate.relevantFiles) || !candidate.relevantFiles.every(isRelevantFile)) {
    return {
      ok: false,
      message: "Session ask relevantFiles must be an array of path/reason rows.",
    };
  }
  if (candidate.debugSessionPath !== undefined && typeof candidate.debugSessionPath !== "string") {
    return { ok: false, message: "Session ask debugSessionPath must be a string when present." };
  }
  return { ok: true, value: value as SessionAskAgentResult };
}

function sessionAskOutputContracts(): OutputContractRegistry {
  const contracts = new OutputContractRegistry();
  contracts.register<SessionAskAgentResult>({
    name: SESSION_ASK_OUTPUT_CONTRACT,
    validate: validateSessionAskResult,
  });
  return contracts;
}

export function buildSessionAskTaskContract(
  params: SessionAskRunRequest,
  navigationData: SessionNavigationData,
): TaskContract {
  const metadata = buildSessionMetadata(navigationData);
  const promptBytes = Buffer.byteLength(
    buildNavigationPrompt(navigationData, params.question),
    "utf8",
  );
  const estimatedTokens = Math.ceil(promptBytes / 4);
  const sessionBytes = [...navigationData.entrySizes.values()].reduce(
    (total, size) => total + size,
    0,
  );
  return {
    contractVersion: 1,
    taskId: `session-ask:${params.target.sessionId}`,
    taskKind: "session-analysis",
    goalSummary: `Answer a focused question about prior session evidence: ${redactText(params.question, 1_000)}`,
    requirements: {
      requiredCapabilities: ["analysis", "retrieval", "structured-output"],
      preferredCapabilities: ["long-context"],
      allowedTools: [...SESSION_ASK_AGENT_TOOLS],
      inputModalities: ["text"],
      minimumContextWindow: Math.max(128_000, estimatedTokens + 32_000),
      requiresReasoning: true,
      sideEffectClass: "read",
      dataSensitivity: "sensitive",
      output: { kind: "tool", contractName: SESSION_ASK_OUTPUT_CONTRACT },
    },
    context: {
      estimatedTokens,
      bytes: sessionBytes,
      itemCount: metadata.entryCount,
    },
    budget: {
      routeTimeoutMs: 60_000,
      attemptTimeoutMs: 180_000,
      overallTimeoutMs: 420_000,
      maxAttempts: 3,
    },
    preferences: { quality: 75, cost: 60, latency: 70 },
  };
}

function createExecutionPayload(
  params: SessionAskRunRequest,
  navigationData: SessionNavigationData,
): PiSdkExecutionPayload<SessionAskAgentResult> {
  const attempt = createSessionAskAttempt({
    navigationData,
    target: params.target,
    question: params.question,
    indexPath: params.indexPath,
  });
  let debugSessionPath: string | undefined;
  const persistRuns = params.askSettings?.persistRuns ?? false;
  return {
    cwd: attempt.cwd,
    prompt: attempt.prompt,
    tools: attempt.tools,
    customTools: attempt.customTools,
    appendSystemPrompt: attempt.systemPrompt,
    ...(persistRuns
      ? {
          persistSessionDirectory: getDefaultSessionAskRunsDir(),
          onSessionCreated: (path: string | undefined) => {
            debugSessionPath = path;
          },
        }
      : {}),
    captureResult: () => attempt.captureResult(debugSessionPath),
  };
}

export function createRoutedSessionAskRunner(
  dependencies: RoutedSessionAskDependencies = {},
): SessionAskRunner {
  let discoveredService: SessionAskRouterService | undefined = dependencies.service;
  const resolveService = async (signal: AbortSignal | undefined) => {
    if (discoveredService) return discoveredService;
    if (!dependencies.events) {
      throw new Error(
        "Agent Router service is not available. Install/enable pi-agent-router and restart Pi.",
      );
    }
    const discover =
      dependencies.discoverService ??
      ((events: AgentRouterServiceEventBus, discoverySignal?: AbortSignal) =>
        requireConfiguredAgentRouterService(events, {
          ...(discoverySignal ? { signal: discoverySignal } : {}),
        }));
    const service = await discover(dependencies.events, signal);
    discoveredService = service;
    return service;
  };
  return async (params) => {
    const navigationData = loadSessionNavigationData(params.target.sessionPath);
    const task = buildSessionAskTaskContract(params, navigationData);
    params.onProgress?.("Discovering the configured Agent Router service…");
    const service = await resolveService(params.signal);
    params.onProgress?.("Selecting a configured Agent route…");
    let announcedExecution = false;
    const result = await service.execute<
      SessionAskAgentResult,
      PiSdkExecutionPayload<SessionAskAgentResult>
    >({
      modelRegistry: params.ctx.modelRegistry,
      cwd: navigationData.header.cwd,
      execution: {
        task,
        outputContracts: sessionAskOutputContracts(),
        createPayload: () => createExecutionPayload(params, navigationData),
        ...(params.signal ? { signal: params.signal } : {}),
        onProgress: () => {
          if (announcedExecution) return;
          announcedExecution = true;
          params.onProgress?.("Routed Agent is reading session evidence…");
        },
      },
    });
    if (!result.outcome.success || !result.outcome.result) {
      throw new Error(
        `session_ask routed execution failed (${result.outcome.terminalFailure ?? "unknown"}). Run /agent-router doctor for configured target diagnostics.`,
      );
    }
    params.onProgress?.(renderRouteAudit(result.audit));
    return { ...result.outcome.result, routeAudit: result.audit };
  };
}
