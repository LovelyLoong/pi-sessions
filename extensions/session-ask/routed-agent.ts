import type {
  AgentJobEventV2,
  AgentRouterServiceEventBus,
  AgentRouterServiceV2,
  AgentWorkerExecution,
  TaskContract,
} from "pi-agent-router";
import { renderRouteAudit } from "pi-agent-router";
import {
  createAgentRouterServiceV2Resolver,
  createBoundedJobSignal,
  createSessionOwnerId,
  createSupervisedJobDescriptor,
  runSupervisedJob,
  toCompatibleRouteAudit,
} from "../shared/agent-router-v2.ts";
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
const SESSION_ASK_FEATURE = "session-ask";

export type SessionAskRouterService = AgentRouterServiceV2;

export interface RoutedSessionAskDependencies {
  events?: AgentRouterServiceEventBus | undefined;
  service?: SessionAskRouterService | undefined;
  discoverService?:
    | ((
        events: AgentRouterServiceEventBus,
        signal?: AbortSignal | undefined,
      ) => Promise<SessionAskRouterService>)
    | undefined;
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
    taskId: createSessionOwnerId("session-ask-task", params.target.sessionId),
    taskKind: "session-analysis",
    goalSummary: "Analyze private prior-session evidence and return a focused structured answer.",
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

function progressMessage(event: AgentJobEventV2): string | undefined {
  if (event.type !== "job.state") return undefined;
  switch (event.state) {
    case "queued":
    case "routing":
      return "Selecting a configured Agent route…";
    case "starting":
    case "running":
      return "Supervised Agent is reading session evidence…";
    case "cancelling":
      return "Cancelling supervised session analysis…";
    case "disposing":
    case "deleting":
      return "Cleaning up supervised session analysis…";
    default:
      return undefined;
  }
}

export function createRoutedSessionAskRunner(
  dependencies: RoutedSessionAskDependencies = {},
): SessionAskRunner {
  const resolveService = createAgentRouterServiceV2Resolver(dependencies);
  return async (params) => {
    const navigationData = loadSessionNavigationData(params.target.sessionPath);
    const task = buildSessionAskTaskContract(params, navigationData);
    const attempt = createSessionAskAttempt({
      navigationData,
      target: params.target,
      question: params.question,
      indexPath: params.indexPath,
    });
    const bounded = createBoundedJobSignal(task.budget.overallTimeoutMs, params.signal);
    try {
      params.onProgress?.("Discovering the configured Agent Router Service V2…");
      const service = await resolveService(bounded.signal);
      const descriptor = createSupervisedJobDescriptor({
        feature: SESSION_ASK_FEATURE,
        jobClass: "full-agent",
        priority: "interactive",
        sessionId: params.target.sessionId,
        task,
        capabilityNames: attempt.capabilities.map((capability) => capability.toolName),
        timeoutMs: task.budget.overallTimeoutMs,
      });
      const announced = new Set<string>();
      const supervised = await runSupervisedJob<string, AgentWorkerExecution>({
        service,
        request: {
          modelRegistry: params.ctx.modelRegistry,
          cwd: attempt.cwd,
          job: {
            descriptor,
            execution: {
              payload: {
                kind: "agent",
                prompt: attempt.prompt,
                appendSystemPrompt: attempt.systemPrompt,
              },
              capabilities: attempt.capabilities,
            },
            signal: bounded.signal,
          },
        },
        onEvent: (event) => {
          const message = progressMessage(event);
          if (!message || announced.has(message)) return;
          announced.add(message);
          params.onProgress?.(message);
        },
      });
      const captured = attempt.captureResult();
      if (!captured?.answer.trim()) {
        throw new Error(
          "session_ask supervised execution did not call provide_results with a valid answer.",
        );
      }
      const routeAudit = toCompatibleRouteAudit(task, supervised.result, supervised.audit);
      params.onProgress?.(renderRouteAudit(routeAudit));
      return { ...captured, routeAudit } satisfies SessionAskAgentResult;
    } finally {
      bounded.dispose();
    }
  };
}
